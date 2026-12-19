/**
 * 增量下载图片资源（立绘 KV、角色图标、乐队图标与 LOGO）
 *   node scripts/fetch-assets.mjs            只补缺失 / ETag 变化的资源
 *   node scripts/fetch-assets.mjs --force    重新下载全部
 *
 * 上游对不存在的资源会返回 200 + text/html（软 404），因此必须校验 Content-Type。
 * 资源版权归原作者 / Bushiroad Inc. 所有，本站仅作非商业识别性引用并在页面署名。
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  IMG, RES, CHARS_DIR, endpointFile, ensure, readJSON, writeJSON,
  politeFetch, fetchBuffer, manifest, saveManifest, log,
} from './common.mjs';

const force = process.argv.includes('--force');
const m = manifest();
m.assets ||= {};
const charIds = fs.readdirSync(CHARS_DIR).filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
const mainBands = Object.keys(readJSON(endpointFile('bands/main.1.json'), {}));

const jobs = [];
for (const id of charIds) {
  jobs.push({ url: `${RES}/assets/jp/ui/character_kv_image/${id.padStart(3, '0')}_rip/image.png`, file: `portraits/${id}.png`, type: 'image/png' });
  jobs.push({ url: `${RES}/res/icon/chara_icon_${id}.png`, file: `icons/${id}.png`, type: 'image/png' });
}
for (const bid of mainBands) {
  const b = bid.padStart(3, '0');
  jobs.push({ url: `${RES}/res/icon/band_${bid}.svg`, file: `band-icons/${bid}.svg`, type: 'image/svg+xml' });
  jobs.push({ url: `${RES}/assets/jp/band/logo/${b}_rip/logoL.png`, file: `band-logos/${bid}_L.png`, type: 'image/png' });
  jobs.push({ url: `${RES}/assets/jp/band/logo/${b}_rip/logoS.png`, file: `band-logos/${bid}_S.png`, type: 'image/png' });
}

let added = 0, refreshed = 0, same = 0, missing = 0;
for (const j of jobs) {
  const dest = path.join(IMG, j.file);
  const rel = 'assets/img/' + j.file;
  let head;
  try {
    const r = await politeFetch(j.url, { method: 'HEAD', gap: 90 });
    head = { etag: r.headers.get('etag') || '', type: r.headers.get('content-type') || '', len: r.headers.get('content-length') || '' };
  } catch { continue; }
  if (!head.type.startsWith(j.type.split('/')[0] + '/')) { missing++; m.assets[rel] = { status: 'not-on-upstream', checkedAt: new Date().toISOString() }; continue; }
  const exists = fs.existsSync(dest);
  if (!force && exists && m.assets[rel]?.etag === head.etag) { same++; continue; }
  try {
    const { buf, etag } = await fetchBuffer(j.url);
    ensure(path.dirname(dest));
    fs.writeFileSync(dest, buf);
    m.assets[rel] = { etag, type: head.type, size: buf.length, url: j.url, at: new Date().toISOString() };
    if (exists) refreshed++; else added++;
    if ((added + refreshed) % 10 === 0) log(`  ${added} 新增 / ${refreshed} 更新 / ${same} 未变 / ${missing} 上游无此资源`);
  } catch (e) { log('  下载失败', j.url, e.message); }
}
saveManifest(m);
log(`资源完成：新增 ${added}，刷新 ${refreshed}，未变 ${same}，上游无 ${missing}，合计 ${jobs.length} 项`);
