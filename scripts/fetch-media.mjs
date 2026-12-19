/**
 * fetch-media.mjs — 把 Our Notes Wiki 的立绘 / 头像 / LOGO / 封面 / 卡面 / 留影本地化
 *
 * 用法：
 *   node scripts/fetch-media.mjs             增量（HEAD 校验 ETag，只补缺失与变化的）
 *   node scripts/fetch-media.mjs --force     全部重下
 *   node scripts/fetch-media.mjs --only=characters-full  只下某一类（调试用）
 *
 * 输入：data/raw/ournotes.json（先运行 scrape-ournotes.mjs）
 *       https://ournotes-wiki.xyz/img/...（立绘 / 头像 / 合照 / 封面 / 卡面 / 留影）
 *       https://ournotes.stonebg.cn/content/...（bandVisuals 的圆形徽标 PNG 与透明 LOGO webp）
 * 输出：assets/img/on/<类别>/<id>.{webp,png}、data/raw/media-manifest.json（ETag / 大小 / 时间）
 * 合规：遵守 robots.txt（/img/ 允许），限速 ≥70ms/请求；图片版权归游戏官方 / 原权利人所有，
 *      本站仅做非商业识别性引用并在「资料来源」页署名。
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, RAW, IMG, politeFetch, fetchBuffer, readJSON, writeJSON, log } from './common.mjs';

const WIKI = 'https://ournotes-wiki.xyz';
const OTO = 'https://ournotes.stonebg.cn';
const MF = path.join(RAW, 'media-manifest.json');
const force = process.argv.includes('--force');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1] || '';
const data = readJSON(path.join(RAW, 'ournotes.json'), null);
if (!data) { console.error('缺少 data/raw/ournotes.json，请先运行 node scripts/scrape-ournotes.mjs'); process.exit(1); }
const mf = force ? {} : readJSON(MF, {});

const jobs = [];
const push = (cat, id, url, ext = 'webp') => {
  if (only && cat !== only) return;
  const base = url.startsWith('http') ? '' : (url.startsWith('/content/') ? OTO : WIKI);
  jobs.push({ cat, id: String(id), url: base + url, rel: `assets/img/on/${cat}/${id}.${ext}` });
};
for (const c of data.characters) {
  push('characters-full', c.id, c.fullImg || `/img/characters-full/${c.id}.webp`);
  push('characters', c.id, c.img || `/img/characters/${c.id}.webp`);
}
for (const b of data.bands) {
  push('bands', b.id, b.img || `/img/bands/${b.id}.webp`);
  push('bands-sm', b.id, `/img/bands-sm/${b.id}.webp`);
}
for (const s of data.songs) push('songs', s.id, s.jacket || `/img/songs/${s.id}.webp`);
for (const m of data.members) push('members', m.id, m.img || `/img/members/${m.id}.webp`);
for (const s of data.snaps) push('snaps', s.id, s.img || `/img/snaps/${s.id}.webp`);
for (const v of (data.bandVisuals || [])) {
  if (v.circleIcon) push('band-icons', v.id, v.circleIcon, 'png');
  if (v.icon) push('band-logos', v.id, v.icon, 'webp');
}

let added = 0, refreshed = 0, same = 0, missing = 0, failed = 0;
for (const j of jobs) {
  const dest = path.join(ROOT, j.rel);
  let head;
  try {
    const r = await politeFetch(j.url, { method: 'HEAD', gap: 70 });
    head = { etag: r.headers.get('etag') || '', type: r.headers.get('content-type') || '', len: r.headers.get('content-length') || '' };
  } catch { failed++; continue; }
  if (!head.type.startsWith('image/')) { missing++; mf[j.rel] = { status: 'not-on-upstream', checkedAt: new Date().toISOString() }; continue; }
  const exists = fs.existsSync(dest);
  if (!force && exists && mf[j.rel]?.etag === head.etag && mf[j.rel]?.status !== 'not-on-upstream') { same++; continue; }
  try {
    const { buf, etag } = await fetchBuffer(j.url);
    if (buf.length < 64 || !head.type.startsWith('image/')) throw new Error('非图片响应');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    mf[j.rel] = { etag, type: head.type, size: buf.length, url: j.url, at: new Date().toISOString() };
    if (exists) refreshed++; else added++;
    if ((added + refreshed) % 25 === 0) log(`  ${added} 新增 / ${refreshed} 更新 / ${same} 未变 / ${missing} 上游无`);
  } catch (e) { failed++; log('  下载失败', j.url, e.message); }
}
writeJSON(MF, mf);
const ok = Object.values(mf).filter(x => x.status !== 'not-on-upstream').length;
log(`完成：新增 ${added} / 刷新 ${refreshed} / 未变 ${same} / 上游无 ${missing} / 失败 ${failed}，本地有效 ${ok} 张，共 ${jobs.length} 项`);
