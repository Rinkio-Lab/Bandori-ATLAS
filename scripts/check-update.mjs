/**
 * 增量更新探测（轻量）
 *   node scripts/check-update.mjs          核心端点 + 角色汇总差异
 *   node scripts/check-update.mjs --full   连扩展端点一起做完整哈希比对
 *
 * 退出码：0 = 无更新；2 = 有更新（便于计划任务判断）；1 = 出错
 * 不写任何数据，只报告差异。真正落地由 update.mjs 完成。
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, CORE_ENDPOINTS, EXTRA_ENDPOINTS, ALL_ENDPOINTS, API, endpointFile, charFile,
  fetchJSON, politeFetch, sha, short, readJSON, manifest, log,
} from './common.mjs';

const full = process.argv.includes('--full');
const m = manifest();
const report = { checkedAt: new Date().toISOString(), endpoints: {}, newCharacters: [], changedCharacters: [], removedCharacters: [], missingDetails: [], notes: [] };

function diffSummary(prev, next) {
  const p = prev || {}, n = next || {};
  const added = Object.keys(n).filter(k => !(k in p));
  const removed = Object.keys(p).filter(k => !(k in n));
  const changed = Object.keys(n).filter(k => k in p && short(p[k]) !== short(n[k]));
  return { added, removed, changed };
}

try {
  const targets = full ? ALL_ENDPOINTS : CORE_ENDPOINTS;
  for (const [url, key] of Object.entries(targets)) {
    const { data, etag, lastModified } = await fetchJSON(`${API}/${url}`);
    const h = short(data);
    const disk = fs.existsSync(endpointFile(url)) ? readJSON(endpointFile(url)) : null;
    const old = m.endpoints[key];
    const base = disk ? short(disk) : old?.hash || null;
    report.endpoints[key] = { url, hash: h, previous: base, changed: base !== h, size: JSON.stringify(data).length, etag, lastModified };
    log(`${key.padEnd(16)} ${base === h ? 'same    ' : (base ? 'CHANGED ' : 'NEW     ')} ${h} (${JSON.stringify(data).length} bytes)`);

    if (key === 'charactersAll') {
      const prevFile = endpointFile('characters/all.5.json');
      const prev = fs.existsSync(prevFile) ? readJSON(prevFile) : m.characterSummaries || {};
      const d = diffSummary(prev, data);
      // 只关心「有 bandId 的角色」（可浏览的主线人物）与已缓存详情的角色
      const focus = k => (data[k]?.bandId || prev[k]?.bandId || fs.existsSync(charFile(k)));
      report.newCharacters = d.added.filter(focus);
      report.changedCharacters = d.changed.filter(focus);
      report.removedCharacters = d.removed.filter(focus);
      // 汇总里有 bandId、但本地还没有详情的角色（首次融合或上游新增角色）
      report.missingDetails = Object.keys(data).filter(k => data[k]?.bandId && !fs.existsSync(charFile(k)));
      for (const id of report.missingDetails) if (!report.newCharacters.includes(id)) report.newCharacters.push(id);
      report.notes.push(`角色汇总：新增 ${d.added.length} / 变化 ${d.changed.length} / 移除 ${d.removed.length}（其中主线相关 新增 ${report.newCharacters.length} 变化 ${report.changedCharacters.length}）`);
      if (report.missingDetails.length) report.notes.push(`缺详情的主线角色：[${report.missingDetails.join(',')}]`);
    }
    if (key === 'bandsAll') {
      const prevFile = endpointFile('bands/all.1.json');
      const prev = fs.existsSync(prevFile) ? readJSON(prevFile) : null;
      if (prev) {
        const d = diffSummary(prev, data);
        report.notes.push(`乐队全集：新增 ${d.added.length} [${d.added.join(',')}] / 名称变化 ${d.changed.length} [${d.changed.join(',')}]`);
      }
    }
  }

  if (!full) {
    for (const [url, key] of Object.entries(EXTRA_ENDPOINTS)) {
      const r = await politeFetch(`${API}/${url}`, { method: 'HEAD' });
      report.endpoints[key] = { url, headOnly: true, contentLength: r.headers.get('content-length'), etag: r.headers.get('etag'), lastModified: r.headers.get('last-modified') };
      log(`${key.padEnd(16)} HEAD     ${r.headers.get('content-length')} bytes`);
    }
  }

  report.notes.forEach(n => log('·', n));
  const any = Object.values(report.endpoints).some(e => e.changed) || report.newCharacters.length || report.changedCharacters.length || report.removedCharacters.length || report.missingDetails.length;
  log(any ? '=> 检测到更新，可运行 npm run update 增量同步' : '=> 数据无变化，无需重新下载');
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = any ? 2 : 0;
} catch (e) {
  console.error('[atlas] 探测失败:', e.message);
  process.exitCode = 1;
}
