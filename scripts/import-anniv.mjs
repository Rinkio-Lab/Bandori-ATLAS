/**
 * 导入 BanG Dream! 11 周年官网立绘包（离线、零依赖）
 *   node scripts/import-anniv.mjs [zip路径]
 *   npm run import:anniv
 *
 * 输入：官网素材 zip（默认 E:\Home\Syncthing\...\邦邦11周年官网立绘.zip）
 *   立绘/<乐队>/img_full_<罗马字>_01.webp —— 60 张 1100×1400 RGBA
 *   网页无损LOGO/logo_<乐队>.webp       —— 12 张官方无损 LOGO
 * 输出：
 *   assets/img/anniv/<罗马字>.webp          60 张立绘（第二套立绘）
 *   assets/img/logos-official/<slug>.webp   12 张官方 LOGO（项目 slug 命名）
 *   data/raw/anniv.json                     官网素材 → 项目角色 ID / 乐队 slug 映射
 * 之后必须 `npm run build` 生成 assets/data/anniv.js。
 *
 * 映射规则：官网文件名是「姓-名」罗马字，项目里 BD 角色有英文名 / 艺名、
 * Our Notes 角色有 altName，统一折叠成 slug 后自动匹配；少数艺名 / 别名走 ALIASES。
 * 只导入 WebP 版（与 PNG 近无损、体积约 1/3）；PNG 原件不入库。
 * 素材版权归 © BanG Dream! Project / © Bushiroad Inc. 所有，详见 NOTICE.md。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, IMG, RAW, ensure, log, writeJSON } from './common.mjs';

const DEFAULT_ZIP = 'E:/Home/Syncthing/Lenovo/03_图片媒体/动漫/梦想协奏曲/邦邦11周年官网立绘.zip';
const zipPath = process.argv[2] || DEFAULT_ZIP;
const PORTRAIT_DIR = path.join(IMG, 'anniv');
const LOGO_DIR = path.join(IMG, 'logos-official');
const OUT = path.join(RAW, 'anniv.json');

/** 官网素材里的少量艺名 / 别名 → 项目角色 ID（BD 数字 ID / ON 的 n<id>） */
const ALIASES = {
  // BD 上游把「椎名立希」拼作 Taki Shina，官网是 shiina-taki
  'shiina-taki': '40',
  chu2: '35', layer: '31', lock: '32', masking: '33', pareo: '34', michelle: '15',
};
/** 官网 LOGO 文件名 → 项目乐队 slug */
const LOGO_SLUG = {
  poppinparty: 'poppin-party', avemujica: 'ave-mujica',
  'hello-happy-world': 'hello-happy-world', 'raise-a-suilen': 'raise-a-suilen',
  'pastel-palettes': 'pastel-palettes', 'ikka-dumb-rock': 'ikka-dumb-rock',
  afterglow: 'afterglow', roselia: 'roselia', morfonica: 'morfonica',
  mygo: 'mygo', yumemita: 'yumemita', millsage: 'millsage',
};
/** MyGO 五人在 Our Notes 与 Bestdori 重复，项目以 Bestdori 档案为准 */
const ON_SKIP = new Set([1, 2, 3, 4, 5]);

/** 折叠成 a-z0-9- 的 slug（去变音符、去 ² 等装饰符） */
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** 由「名 姓」/「艺名 名 姓」生成可能的官网 slug */
function nameKeys(en) {
  const parts = fold(en).split('-').filter(Boolean);
  const keys = new Set();
  if (parts.length >= 2) {
    keys.add([parts[parts.length - 1], parts[parts.length - 2]].join('-')); // 姓-名
    keys.add(parts.slice(-2).join('-'));
    keys.add([...parts].reverse().join('-'));
  }
  if (parts.length) keys.add(parts[0]);
  return [...keys];
}

/** 零依赖 ZIP 读取：只支持 store(0) / deflate(8)，与本素材包一致 */
function readZip(file) {
  const buf = fs.readFileSync(file);
  // 该包由 Windows 打包工具生成：中文目录名是 GBK 且未置 UTF-8 flag；GBK 对 ASCII 兼容
  const dec = new TextDecoder('gbk');
  const entries = new Map();
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('不是有效的 ZIP（找不到 EOCD）');
  const count = buf.readUInt16LE(eocd + 10);
  let off = 0; // 从第一个本地文件头顺序读取，避开 EOCD/中央目录偏移差异
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x04034b50) throw new Error('ZIP 本地头损坏 @' + off);
    const method = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = dec.decode(buf.subarray(off + 30, off + 30 + nameLen));
    const data = buf.subarray(off + 30 + nameLen + extraLen, off + 30 + nameLen + extraLen + compSize);
    if (!name.endsWith('/')) entries.set(name, { method, data });
    off += 30 + nameLen + extraLen + compSize;
  }
  return {
    names: [...entries.keys()],
    read(name) {
      const e = entries.get(name); if (!e) throw new Error('ZIP 中无此文件：' + name);
      return e.method === 0 ? e.data : e.method === 8 ? zlib.inflateRawSync(e.data) : (() => { throw new Error('不支持的压缩方式 ' + e.method); })();
    },
  };
}

// ---- 建立项目侧候选（读原始缓存，不依赖生成物） ----
const bdAll = JSON.parse(fs.readFileSync(path.join(RAW, 'endpoints/characters__all.5.json'), 'utf8'));
const bdIds = fs.readdirSync(path.join(RAW, 'characters')).filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
const onRaw = JSON.parse(fs.readFileSync(path.join(RAW, 'ournotes.json'), 'utf8'));
const bySlug = new Map();
const add = (slug, id) => { if (!bySlug.has(slug)) bySlug.set(slug, id); };
for (const id of bdIds) {
  const name = bdAll[id]?.characterName || [];
  for (const k of nameKeys(name[1])) add(k, id);
  if (name[2]) add(fold(name[2]), id);
  if (name[1]) add(fold(name[1]).split('-')[0], id); // 名（单 slug 艺名场景）
}
for (const c of onRaw.characters || []) {
  if (ON_SKIP.has(c.id)) continue;
  for (const k of nameKeys(c.altName || c.name)) add(k, 'n' + c.id);
}
for (const [slug, id] of Object.entries(ALIASES)) bySlug.set(slug, id);

// ---- 解包 ----
if (!fs.existsSync(zipPath)) throw new Error('找不到素材 zip：' + zipPath);
const zip = readZip(zipPath);
// 按文件名特征筛选，不依赖中文目录名的编码，换打包工具也能复用
const portraits = zip.names.filter(n => n.split('/').length === 3 && /img_full_.+_01\.webp$/.test(n));
const logos = zip.names.filter(n => /logo_.+\.webp$/.test(n));
if (portraits.length !== 60 || logos.length !== 12) throw new Error(`素材数量异常：立绘 ${portraits.length}（期望 60）、LOGO ${logos.length}（期望 12）`);
ensure(PORTRAIT_DIR); ensure(LOGO_DIR);

const charMap = {}, slugMap = {}, unmatched = [];
for (const n of portraits) {
  const slug = n.match(/img_full_(.+)_01\.webp$/)[1];
  const id = bySlug.get(slug);
  if (!id) { unmatched.push(slug); continue; }
  const rel = `assets/img/anniv/${slug}.webp`;
  fs.writeFileSync(path.join(PORTRAIT_DIR, slug + '.webp'), zip.read(n));
  charMap[id] = rel; slugMap[slug] = id;
}
const logoMap = {};
for (const n of logos) {
  const raw = n.match(/logo_(.+)\.webp$/)[1];
  const slug = LOGO_SLUG[raw]; if (!slug) throw new Error('未登记的 LOGO 乐队：' + raw);
  fs.writeFileSync(path.join(LOGO_DIR, slug + '.webp'), zip.read(n));
  logoMap[slug] = `assets/img/logos-official/${slug}.webp`;
}

writeJSON(OUT, {
  importedAt: new Date().toISOString(),
  source: 'bang-dream.com 官方成员页 / 官方乐队 LOGO（BanG Dream! 11 周年视觉）',
  archive: path.basename(zipPath),
  holder: '© BanG Dream! Project / © Bushiroad Inc.',
  license: '未明示许可 → 图片版权归原作者所有；本站仅作非商业识别性引用并署名',
  dimensions: '1100×1400 RGBA（立绘 WebP）；LOGO 为官网无损 WebP，带透明通道',
  setId: 'anniv', setLabel: '11周年',
  characters: charMap, logos: logoMap, slugs: slugMap,
});
log(`立绘 ${Object.keys(charMap).length}/60 → assets/img/anniv/，LOGO ${Object.keys(logoMap).length}/12 → assets/img/logos-official/`);
if (unmatched.length) { log('未匹配 slug：' + unmatched.join(', ')); process.exitCode = 1; }
else log('映射全部命中；请运行 npm run build 生成 assets/data/anniv.js');
