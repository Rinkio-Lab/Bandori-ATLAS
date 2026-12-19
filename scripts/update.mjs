/**
 * 增量更新（可定时运行）
 *   node scripts/update.mjs            只下载变化的数据与缺失的图片，然后重建前端数据
 *   node scripts/update.mjs --force    强制重新取回所有端点（仍复用未变化的图片）
 *   node scripts/update.mjs --no-assets  只更新数据
 *
 * 逻辑：SHA-256 内容哈希对比（上游 ETag 每天重算，不能当作内容是否变化的依据）。
 * 请求间隔 ≥140ms，失败重试 2 次；任何一步失败不破坏已有缓存。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  ROOT, API, ALL_ENDPOINTS, endpointFile, charFile, CHARS_DIR, ENDPOINTS_DIR,
  fetchJSON, short, readJSON, writeJSON, ensure, manifest, saveManifest, log, sleep,
} from './common.mjs';

const force = process.argv.includes('--force');
const noAssets = process.argv.includes('--no-assets');
const stamp = new Date().toISOString();
const changes = [];
ensure(ENDPOINTS_DIR); ensure(CHARS_DIR);
const m = manifest();

async function retry(fn, n = 3) {
  for (let i = 1; i <= n; i++) {
    try { return await fn(); }
    catch (e) { if (i === n) throw e; log(`  重试 ${i}/${n - 1}: ${e.message}`); await sleep(600 * i); }
  }
}

// ---------- 1. 端点 ----------
log('① 检查端点');
const fresh = {};
for (const [url, key] of Object.entries(ALL_ENDPOINTS)) {
  const { data, etag, lastModified } = await retry(() => fetchJSON(`${API}/${url}`));
  const h = short(data);
  const file = endpointFile(url);
  const disk = fs.existsSync(file) ? readJSON(file) : null;
  const diskHash = disk ? short(disk) : null;
  const changed = force || diskHash !== h;
  if (changed) {
    writeJSON(file, data);
    changes.push({ type: 'endpoint', key, url, from: diskHash, to: h, bytes: JSON.stringify(data).length });
    log('  CHANGED', key, h);
  } else log('  same   ', key, h);
  m.endpoints[key] = { hash: h, etag, lastModified, url, updatedAt: diskHash === h ? m.endpoints[key]?.updatedAt || stamp : stamp };
  fresh[key] = data;
}

// ---------- 2. 角色详情（只取新增/变化/缺失的） ----------
log('② 检查角色详情');
const all = fresh.charactersAll;
const prevAllFile = endpointFile('characters/all.5.json');
// 说明：上面已把最新 all.5 覆盖进缓存，差异清单用 manifest.characterSummaries 还原
const prevSum = m.characterSummaries || {};
const ids = Object.keys(all).filter(k => all[k]?.bandId);          // 有乐队的「可浏览角色」
const todo = ids.filter(id => force || !prevSum[id] || prevSum[id] !== short(all[id]) || !fs.existsSync(charFile(id)));
log(`  主线角色 ${ids.length} 位，需要取详情 ${todo.length} 位`);
for (const id of todo) {
  try {
    const { data } = await retry(() => fetchJSON(`${API}/characters/${id}.json`));
    const h = short(data);
    const old = fs.existsSync(charFile(id)) ? short(readJSON(charFile(id))) : null;
    if (old !== h) { writeJSON(charFile(id), data); changes.push({ type: 'character', id, from: old, to: h }); }
    m.characters[id] = { sha: h, bandId: data.bandId, name: data.characterName?.[0] || '', updatedAt: stamp };
  } catch (e) { log('  失败', id, e.message); }
}
m.characterSummaries = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, short(v)]));

// ---------- 3. 图片资源 ----------
if (!noAssets) {
  log('③ 增量同步图片资源');
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'fetch-assets.mjs')], { encoding: 'utf8', stdio: 'pipe' });
    out.trim().split('\n').forEach(l => console.log('  ' + l));
  } catch (e) { log('  图片同步有问题:', e.stdout?.slice(-500) || e.message); }
}

// ---------- 4. 重建前端数据 ----------
log('④ 重建前端数据');
const build = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-data.mjs')], { encoding: 'utf8' });
build.trim().split('\n').forEach(l => console.log('  ' + l));

// ---------- 5. 清单 + 日志 ----------
// fetch-assets.mjs 会自行写 manifest，这里重新读取后合并，避免用旧对象覆盖掉资源条目
const latest = manifest();
latest.generated = stamp;
latest.endpoints = m.endpoints;
latest.characters = m.characters;
latest.characterSummaries = m.characterSummaries;
latest.lastUpdate = { at: stamp, changeCount: changes.length, changes: changes.slice(0, 200) };
saveManifest(latest);
const logFile = path.join(ROOT, 'data', 'UPDATE-LOG.md');
const lines = [`\n## ${stamp}`, '',
  `- 变更端点/角色：${changes.length} 项`,
  ...changes.slice(0, 60).map(c => `  - ${c.type}: ${c.key || c.id}${c.url ? ' (' + c.url + ')' : ''} ${c.from || '∅'} → ${c.to}`),
  `- 主线角色 ${ids.length} 位，乐队全集 ${Object.keys(fresh.bandsAll).length} 支，歌曲 ${Object.keys(fresh.songs).length} 首，活动 ${Object.keys(fresh.events).length} 个。`, ''];
fs.appendFileSync(logFile, lines.join('\n'));
log(`完成，${changes.length} 项变更 → data/UPDATE-LOG.md`);
