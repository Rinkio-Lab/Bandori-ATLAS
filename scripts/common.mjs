/**
 * 公共工具：路径、限速请求、哈希、缓存读写、清单
 * 所有网络请求都带可识别 UA，并在请求之间留出间隔，避免给上游造成负担。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
export const RAW = path.join(ROOT, 'data', 'raw');
export const ENDPOINTS_DIR = path.join(RAW, 'endpoints');
export const CHARS_DIR = path.join(RAW, 'characters');
export const PUBLIC_DATA = path.join(ROOT, 'assets', 'data');
export const IMG = path.join(ROOT, 'assets', 'img');
export const MANIFEST = path.join(ROOT, 'data', 'manifest.json');
export const LEGACY = path.join(ROOT, 'legacy', 'BestDORI');
export const API = 'https://bestdori.com/api';
export const RES = 'https://bestdori.com';
export const UA = 'Mozilla/5.0 (compatible; BandoriAtlas/1.0; noncommercial fan archive; incremental)';

/** 核心端点：每次 check 都取（总量约 1.2 MB） */
export const CORE_ENDPOINTS = {
  'bands/main.1.json': 'bandsMain',
  'bands/all.1.json': 'bandsAll',
  'characters/all.5.json': 'charactersAll',
};
/** 扩展端点：check 只做轻量 HEAD，update 才完整取回 */
export const EXTRA_ENDPOINTS = {
  'songs/all.7.json': 'songs',
  'events/all.5.json': 'events',
  'cards/all.5.json': 'cards',
  'costumes/all.5.json': 'costumes',
  'gacha/all.5.json': 'gacha',
};
export const ALL_ENDPOINTS = { ...CORE_ENDPOINTS, ...EXTRA_ENDPOINTS };

export const ensure = d => fs.mkdirSync(d, { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const sha = s => crypto.createHash('sha256').update(typeof s === 'string' ? s : JSON.stringify(s)).digest('hex');
export const short = s => sha(s).slice(0, 16);
export const readJSON = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
export const writeJSON = (p, o) => { ensure(path.dirname(p)); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
export const endpointFile = key => path.join(ENDPOINTS_DIR, key.replaceAll('/', '__'));
export const charFile = id => path.join(CHARS_DIR, `${id}.json`);
export const manifest = () => readJSON(MANIFEST, { endpoints: {}, characterSummaries: {}, characters: {}, assets: {}, generated: null });
export const saveManifest = m => writeJSON(MANIFEST, m);

let lastRequest = 0;
/** 限速 GET，默认间隔 140ms */
export async function politeFetch(url, { gap = 140, ...opts } = {}) {
  const wait = gap - (Date.now() - lastRequest);
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept': 'application/json, image/*, */*', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' },
    ...opts,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r;
}
export async function fetchJSON(url) {
  const r = await politeFetch(url);
  return { data: await r.json(), etag: r.headers.get('etag') || '', lastModified: r.headers.get('last-modified') || '' };
}
export async function fetchBuffer(url) {
  const r = await politeFetch(url);
  const buf = Buffer.from(await r.arrayBuffer());
  return { buf, etag: r.headers.get('etag') || '', lastModified: r.headers.get('last-modified') || '', type: r.headers.get('content-type') || '' };
}

/** 角色详情里去掉本地生成的 _ 前缀字段，和上游响应保持一致 */
export function stripLocal(o) {
  const c = JSON.parse(JSON.stringify(o));
  for (const k of Object.keys(c)) if (k.startsWith('_')) delete c[k];
  return c;
}

/** 终端输出，统一前缀 */
export const log = (...a) => console.log('[atlas]', ...a);
