/**
 * BanG Dream! ATLAS
 * 以 Bestdori Character Browser v2.0 的 UI / 交互为基准重构，
 * 融合 CiRCLE 年譜（考据双线编年史）作为附属分区。
 *
 * 数据：
 *   ATLAS.bd       Bestdori API 角色/乐队 + 本地立绘/LOGO（脚本增量生成）
 *   ATLAS.catalog  歌曲/活动/卡面/服装/卡池（脚本增量生成）
 *   ATLAS.ui       旧项目 5 语语言包 + lang/extra.json
 *   ATLAS.extra    追加来源、抓取日志、来源分类
 *   ATLAS.on       Our Notes 新团资料（Our Notes Wiki + OtoNote，脚本生成）
 *   ATLAS.songMeta Bestdori 逐曲详情：试听音频 / 封面 / 制作人员（脚本生成）
 *   ATLAS.anniv   官网 11 周年第二套立绘 + 无损 LOGO（import-anniv.mjs / build-data.mjs 生成）
 *   BC_DATA        CiRCLE 年譜：12 团 / 61 人 / 20 条来源 / 附属团体
 *   BC_DATA.worldEvents / realEvents / lives / songs / releases / news / setlists / featuredLive
 *   BC_I18N        年譜五语字典
 */
'use strict';

// ============================================================
// 基础
// ============================================================
const BD = globalThis.ATLAS.bd, CAT = globalThis.ATLAS.catalog, UI = globalThis.ATLAS.ui, EX = globalThis.ATLAS.extra;
const ON = globalThis.ATLAS.on || { bands: [], characters: [], songs: [], members: [], snaps: [], events: [], gachas: [], calendar: [], otoAudio: {}, media: {}, meta: {} };
const SM = globalThis.ATLAS.songMeta || { songs: {} };
const ANNIV = globalThis.ATLAS.anniv || { meta: {}, characters: {}, logos: {} };
const C = globalThis.BC_DATA, I = globalThis.BC_I18N;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const LANGS = ['zh-CN', 'zh-TW', 'ja', 'en', 'ko'];
const LANG_NAMES = { 'zh-CN': '简中', 'zh-TW': '繁中', 'ja': '日本語', 'en': 'English', 'ko': '한국어' };
const LIDX = { 'ja': 0, 'en': 1, 'zh-TW': 2, 'zh-CN': 3, 'ko': 4 };       // Bestdori 5 语数组索引
const CHRON = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', 'ja': 'ja', 'en': 'en', 'ko': 'ko' };
const CKEY = { 'zh-CN': 'zh', 'zh-TW': 'zht', 'ja': 'ja', 'en': 'en', 'ko': 'ko' };
const LOCALE = { 'ja': 'ja', 'en': 'en', 'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', 'ko': 'ko' };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const hi = (s, q) => { const t = esc(s); if (!q) return t; const i = t.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return t; return t.slice(0, i) + '<mark>' + t.slice(i, i + q.length) + '</mark>' + t.slice(i + q.length); };
const u = k => (UI[state.lang] && UI[state.lang][k]) || (UI['zh-CN'] && UI['zh-CN'][k]) || k;
// 顶层 const 不会挂到 window，显式给 player.js 等独立脚本提供字典桥
globalThis.ATLAS.u = u;
const t = k => { const d = I.strings[CHRON[state.lang]] || I.strings['zh-Hans']; return (k in d) ? d[k] : (I.strings['zh-Hans'][k] || k); };
const L = (a, lang) => { if (!Array.isArray(a)) return a || ''; const i = LIDX[lang || state.lang]; return a[i] || a[0] || ''; };
const loc = o => { if (!o) return ''; if (typeof o === 'string') return o; return o[CKEY[state.lang]] || o.zh || o.zht || o.en || ''; };
const fmtTs = ts => { if (!ts) return ''; const d = new Date(Number(ts)); return isNaN(d) ? '' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const mdOf = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + mdOf(d);
const norm = s => String(s || '').toLowerCase().replace(/[\s·・.'’＊*!！,，、\-_（）()]/g, '');

const state = {
  lang: 'zh-CN', theme: 'dark', route: '#/characters',
  activeBand: 'all', sortField: 'id', sortOrder: 'asc', searchQuery: '', constellation: 'all', filterMode: 'or', positions: new Set(),
  tlMode: 'world', tlKind: 'all', tlBand: 'all', tlQuery: '', tlAll: false,
  tlViz: false, vizSel: null, vizScale: 1, vizOffset: 0,
  birthCursor: null, liveQuery: '', liveFilter: 'all',
  catTab: 'songs', catQuery: '', catBand: 'all', catLimit: 60, // 启动时由 SETTINGS.pageSize 覆盖
  srcCat: 'all', srcQuery: '', srcOpen: new Set(),
  bandTab: 'members', bandSlug: '', libCat: 'all',
};
/** 所有可调项集中在设置页，持久化到 atlas-settings；默认值即首次启动的样子 */
const SETTINGS = {
  theme: 'dark', lang: 'zh-CN', accent: '#e94560', density: 'comfortable', motion: true,
  collapsed: false, fontScale: 100, serifTitles: true,
  home: 'characters', pageSize: 60, rowDetail: true, autoNext: true, visualBars: true,
  volume: 80, loop: 'off', showGroupArt: true, showHints: true,
  portraitSet: 'auto', autoInterval: 12, logoAdapt: true,
};
const ACCENTS = ['#e94560', '#4ecdc4', '#7c83c4', '#d09a45', '#3aa76d', '#a17bd0'];
try {
  const saved = JSON.parse(localStorage.getItem('atlas-settings') || '{}');
  Object.keys(SETTINGS).forEach(k => { if (saved[k] !== undefined) SETTINGS[k] = saved[k]; });
  // 旧版默认固定「原立绘」，轮播要自己开；一次性迁移到新的默认「自动轮播」（用户后来主动改过的值不再动）
  if (saved.portraitSet === 'classic' && !localStorage.getItem('atlas-art-v2')) {
    SETTINGS.portraitSet = 'auto';
    localStorage.setItem('atlas-art-v2', '1');
    saveSettings();
  }
  const sl = localStorage.getItem('atlas-lang'); if (sl && LANGS.includes(sl)) SETTINGS.lang = sl;
  const st = localStorage.getItem('atlas-theme'); if (st === 'light' || st === 'dark') SETTINGS.theme = st;
  state.lang = SETTINGS.lang; state.theme = SETTINGS.theme;
} catch (e) { /* file:// 下可能不可用 */ }
function saveSettings() { try { localStorage.setItem('atlas-settings', JSON.stringify(SETTINGS)); } catch (e) {} }
const sysDark = () => window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
function applySettings() {
  const s = SETTINGS;
  state.lang = s.lang; state.theme = s.theme === 'system' ? (sysDark() ? 'dark' : 'light') : s.theme;
  const h = document.documentElement;
  h.setAttribute('data-theme', state.theme); h.setAttribute('data-density', s.density);
  h.setAttribute('data-motion', s.motion ? 'on' : 'off');
  h.setAttribute('data-logo-adapt', s.logoAdapt ? 'on' : 'off');
  h.setAttribute('data-hints', s.showHints ? 'on' : 'off'); h.lang = state.lang;
  h.style.setProperty('--accent', s.accent);
  h.style.fontSize = (s.fontScale / 100 * 16) + 'px';
  h.classList.toggle('no-serif', !s.serifTitles);
  $('#appShell').dataset.collapsed = String(s.collapsed);
  $('#sbToggle').setAttribute('data-tip', s.collapsed ? u('set.expand') : u('set.collapse'));
  window.AtlasPlayer?.configure({ autoNext: s.autoNext, visualBars: s.visualBars, defaultVolume: s.volume, loop: s.loop });
  if (window.AtlasPlayer) window.AtlasPlayer.state.mode = s.loop;
}
function setSetting(k, v) {
  SETTINGS[k] = v; if (k === 'pageSize') state.catLimit = Number(v);
  if (k === 'lang') localStorage.setItem('atlas-lang', v);
  if (k === 'theme') localStorage.setItem('atlas-theme', v);
  if (k === 'portraitSet' || k === 'autoInterval') configureArtTimer();
  saveSettings(); applySettings();
}
window.ATLAS_SETTINGS = SETTINGS;

// ============================================================
// 两套立绘：classic（既有 Bestdori / Our Notes）/ anniv（官网 11 周年）
// 关键约定：全站同一时刻只展示同一套装，切换时只改 <img src>，不重渲染，
// 因此滚动位置、详情弹层、播放器与搜索框都不受影响；单条目手动切换是临时覆盖。
// ============================================================
const ANNIV_CHARS = ANNIV.characters || {}, ANNIV_LOGOS = ANNIV.logos || {};
/**
 * 黑色 / 深色字官方 LOGO：在深色背景上几乎看不见。
 * 逐张统计不透明像素的亮度占比（lum<70 的像素 ≥45%，见 research/logos-contact.png）：
 *   afterglow 100% / ave-mujica 99.9% / millsage 87.1% / raise-a-suilen 80.8% / roselia 48.3%
 * 仅在深色模式下用 CSS filter: invert(1) hue-rotate(180deg) 做显示层反相提亮，
 * 既保留品牌色相，也不改动任何图片文件（版权声明仍是「未修改素材」）。
 * 新增 / 更换官方 LOGO 时，重新量一下暗像素占比再更新此表即可。
 */
const DARK_INK_LOGOS = new Set(['afterglow', 'ave-mujica', 'millsage', 'raise-a-suilen', 'roselia']);
const ART_SETS = ['classic', 'anniv', 'auto'];
let activePortraitSet = SETTINGS.portraitSet === 'anniv' ? 'anniv' : 'classic';
const ART_OVERRIDES = new Map();   // 角色 id -> 手动指定的套装（本次浏览有效，不持久化）
let artTimer = null, artClock = null, artDeadline = 0, artFlashTimer = null;
const artIntervalMs = () => Math.max(4, Number(SETTINGS.autoInterval) || 12) * 1000;
/** [原立绘, 11周年立绘]；缺套装则用另一套兜底，保证不出现破图 */
function portraitPair(c) {
  const a = c?.portrait || '', b = ANNIV_CHARS[String(c?.id)] || '';
  return [a || b, b || a];
}
function portraitSrc(c, set) { const [a, b] = portraitPair(c); return set === 'anniv' ? b : a; }
const artSetOf = key => ART_OVERRIDES.get(key) || activePortraitSet;
/** 给立绘 <img> 打上成对 data 属性，供 applyPortraitSet() 全站同步换源 */
function pAttrs(c, cls) {
  const [a, b] = portraitPair(c);
  return 'class="' + (cls ? cls + ' ' : '') + (a !== b ? 'portrait-swap' : 'local-art') + '"'
    + ' data-pa="' + esc(a) + '" data-pb="' + esc(b) + '" data-pkey="' + esc(String(c.id)) + '"';
}
function portraitTag(c, cls, extra) {
  if (!c) return '';
  const [a] = portraitPair(c);
  return a ? '<img ' + pAttrs(c, cls) + ' src="' + esc(portraitSrc(c, artSetOf(String(c.id)))) + '" alt="" ' + (extra || '') + '>' : '';
}
/** 「放大 / 下载」链接跟随当前套装 */
function artHrefAttrs(c, cls) {
  const [a, b] = portraitPair(c);
  return 'class="' + cls + ' art-href" data-pa="' + esc(a) + '" data-pb="' + esc(b) + '" data-pkey="' + esc(String(c.id)) + '"';
}
/** 单条目手动切换按钮：仅在确实存在第二套立绘时出现 */
function artSwapBtn(c) {
  const [a, b] = portraitPair(c);
  return a !== b ? '<button class="art-swap" data-act="art-swap" data-id="' + esc(String(c.id)) + '" data-tip="' + esc(u('art.swap')) + '" aria-label="' + esc(u('art.swap')) + '">⇄</button>' : '';
}
/** 这张 <img> 当前应显示的立绘地址（按全局套装 / 单条目覆盖实时计算，用于丢弃过期解码任务） */
function portraitSrcForImg(img) {
  const set = img.dataset.pkey === undefined ? activePortraitSet : artSetOf(img.dataset.pkey);
  return (set === 'anniv' ? img.dataset.pb : img.dataset.pa) || img.dataset.pa;
}
/* ---- 换套不闪：先让浏览器把目标图 decode 完，旧图继续显示，解码完成后再原子替换 src ----
 * 直接改 src 会立刻清空旧像素，新图下载 / 解码期间卡片会闪白或闪灰；这里提前解码再替换。
 * 并发限制 6，屏幕外的 lazy 图不预解码（交给原浏览器懒加载）；切换途中若又切回，过期任务自动丢弃。 */
const swapPending = new WeakMap();
const swapQueue = [];
let swapActive = 0;
const SWAP_CONCURRENCY = 12;   // 首屏可见卡片通常 6–10 张，一次并行解码完，冷切换不用分两批
function queuePortraitSwap(img, src) {
  if (!src || img.getAttribute('src') === src || swapPending.get(img) === src) return;
  const loaded = img.complete && img.naturalWidth > 0;
  const r = img.getBoundingClientRect();
  const near = r.width > 0 && r.bottom > -innerHeight * 0.4 && r.top < innerHeight * 1.4 && r.right > -200 && r.left < innerWidth + 200;
  if (img.loading === 'lazy' && !loaded && !near) { img.setAttribute('src', src); return; }
  swapPending.set(img, src);
  swapQueue.push({ img, src });
  pumpSwapQueue();
}
function pumpSwapQueue() {
  while (swapActive < SWAP_CONCURRENCY && swapQueue.length) {
    const job = swapQueue.shift();
    if (!job.img.isConnected || portraitSrcForImg(job.img) !== job.src || job.img.getAttribute('src') === job.src) {
      if (swapPending.get(job.img) === job.src) swapPending.delete(job.img);
      continue;
    }
    swapActive++;
    const pre = new Image();
    let done = false;
    const finish = () => {
      if (done) return; done = true; swapActive--;
      if (job.img.isConnected && portraitSrcForImg(job.img) === job.src && job.img.getAttribute('src') !== job.src) {
        job.img.setAttribute('src', job.src);
      }
      if (swapPending.get(job.img) === job.src) swapPending.delete(job.img);
      pumpSwapQueue();
    };
    pre.decoding = 'async';
    pre.src = job.src;
    if (pre.decode) pre.decode().then(finish, finish);
    else { pre.onload = finish; pre.onerror = finish; }
  }
}
/** 自动轮播时，空闲 600ms 后预热「屏幕上可见立绘」的另一套图：拉字节 + 提前解码并短暂保留引用，
 *  下一次自动 / 手动切换时直接命中解码缓存，几乎瞬时；屏幕外不预热，避免白耗流量与内存。 */
let artWarmTimer = null, artWarmRefs = [];
function warmNextArtSet() {
  clearTimeout(artWarmTimer);
  if (SETTINGS.portraitSet !== 'auto') return;
  artWarmTimer = setTimeout(() => {
    if (SETTINGS.portraitSet !== 'auto') return;
    artWarmRefs = [];
    $$('.portrait-swap').forEach(img => {
      const r = img.getBoundingClientRect();
      if (!r.width || r.bottom < -100 || r.top > innerHeight + 200) return;
      const other = (artSetOf(img.dataset.pkey) === 'anniv' ? img.dataset.pa : img.dataset.pb);
      if (!other || other === portraitSrcForImg(img)) return;
      const pre = new Image(); pre.decoding = 'async';
      pre.src = other; artWarmRefs.push(pre);
      if (pre.decode) pre.decode().catch(() => {});
    });
    setTimeout(() => { artWarmRefs = []; }, 20000);   // 覆盖至少一次自动轮播；之后交给浏览器缓存
  }, 600);
}
function applyPortraitSet() {
  $$('.portrait-swap').forEach(img => {
    const key = img.dataset.pkey, set = artSetOf(key), ov = ART_OVERRIDES.has(key);
    const src = (set === 'anniv' ? img.dataset.pb : img.dataset.pa) || img.dataset.pa;
    if (src && img.getAttribute('src') !== src) queuePortraitSwap(img, src);
    img.classList.toggle('is-anniv', set === 'anniv');
    // 全身立绘从顶端裁切：11 周年图与 Our Notes 新团立绘都需要
    if (img.classList.contains('kv-img')) img.classList.toggle('kv-on', set === 'anniv' || /\/on\/characters-full\//.test(img.dataset.pa));
    const box = img.closest('.img-wrap, .portrait-wrap, .detail-art, .birth-hero .pic, .band-card');
    if (box) { box.classList.toggle('anniv-art', set === 'anniv'); box.classList.toggle('art-overridden', ov); }
  });
  $$('.art-href').forEach(a => {
    const set = artSetOf(a.dataset.pkey);
    const src = (set === 'anniv' ? a.dataset.pb : a.dataset.pa) || a.dataset.pa;
    if (src && a.getAttribute('href') !== src) a.setAttribute('href', src);
  });
  $$('.art-swap').forEach(btn => {
    const set = artSetOf(btn.dataset.id);
    btn.classList.toggle('on', set === 'anniv');
    btn.textContent = set === 'anniv' ? '11th' : '⇄';
    btn.setAttribute('data-tip', u('art.swap'));
  });
  updateArtStatus();
  warmNextArtSet();
}
/** 顶栏套装状态 + 轮播倒计时 / 进度条；每 200ms 由 artClock 刷新 */
function updateArtProgress() {
  const chip = $('#artStatus'); if (!chip) return;
  const auto = SETTINGS.portraitSet === 'auto';
  const total = artIntervalMs(), left = auto ? Math.max(0, artDeadline - Date.now()) : 0;
  const secs = Math.ceil(left / 1000);
  const setName = u(activePortraitSet === 'anniv' ? 'art.anniv' : 'art.classic');
  chip.classList.toggle('auto', auto);
  const bar = $('#artProgress i');
  if (bar) bar.style.width = auto ? (100 * (1 - left / total)).toFixed(1) + '%' : '0%';
  const count = $('#artStatusCount');
  if (count) count.textContent = auto ? secs + 's' : '';
  chip.setAttribute('data-tip', auto ? u('art.autoTip').replace('{set}', setName).replace('{s}', String(secs)) : u('art.setHint'));
  const inSet = $('#setArtStatus');
  if (inSet) inSet.textContent = auto ? u('art.auto') + ' · ' + setName + ' · ' + secs + 's' : setName;
}
function updateArtStatus() {
  const el = $('#artStatusText'); if (!el) return;
  const s = SETTINGS.portraitSet;
  el.textContent = s === 'auto' ? u('art.auto') + ' · ' + u(activePortraitSet === 'anniv' ? 'art.anniv' : 'art.classic')
    : u(s === 'anniv' ? 'art.anniv' : 'art.classic');
  $('#artStatus')?.classList.toggle('on', s !== 'classic');
  updateArtProgress();
}
/** 轮播跳到下一套时，顶栏轻微高亮一下，让「刚刚变了」这件事可见 */
function flashArtChip() {
  const chip = $('#artStatus'); if (!chip || !SETTINGS.motion) return;
  chip.classList.remove('switched'); void chip.offsetWidth; chip.classList.add('switched');
  clearTimeout(artFlashTimer); artFlashTimer = setTimeout(() => chip.classList.remove('switched'), 900);
}
/** classic / anniv 固定；auto 每 N 秒全站同步换一套，并清掉手动覆盖以恢复统一 */
function configureArtTimer() {
  clearInterval(artTimer); clearInterval(artClock); artTimer = artClock = null;
  ART_OVERRIDES.clear();
  if (SETTINGS.portraitSet === 'auto') {
    activePortraitSet = 'classic';
    artDeadline = Date.now() + artIntervalMs();
    artTimer = setInterval(rotateArtTick, artIntervalMs());
    artClock = setInterval(updateArtProgress, 200);
  } else { activePortraitSet = SETTINGS.portraitSet; artDeadline = 0; }
  applyPortraitSet();
}
/** 不等倒计时、立即换一套（命令面板 / 设置页 / 顶栏 Shift 点击共用） */
function rotateArtNow() {
  if (SETTINGS.portraitSet !== 'auto') { setSetting('portraitSet', 'auto'); applyChrome(); }
  activePortraitSet = activePortraitSet === 'anniv' ? 'classic' : 'anniv';
  artDeadline = Date.now() + artIntervalMs();
  ART_OVERRIDES.clear();
  clearInterval(artTimer); clearInterval(artClock);
  artTimer = setInterval(rotateArtTick, artIntervalMs());
  artClock = setInterval(updateArtProgress, 200);
  applyPortraitSet(); flashArtChip();
  toast(u('art.set') + ': ' + u(activePortraitSet === 'anniv' ? 'art.anniv' : 'art.classic'));
}
function rotateArtTick() {
  activePortraitSet = activePortraitSet === 'anniv' ? 'classic' : 'anniv';
  artDeadline = Date.now() + artIntervalMs();
  ART_OVERRIDES.clear();
  applyPortraitSet(); flashArtChip();
}

// ============================================================
// 索引与映射
// ============================================================
const C_BAND = {}; C.bands.forEach(b => C_BAND[b.slug] = b);
const C_MEMBER = {}; C.members.forEach(m => C_MEMBER[m.id] = m);
const BD_CHAR = BD.characters, BD_BAND = BD.bands;
const BD_BY_BAND = {}; Object.values(BD_CHAR).forEach(c => (BD_BY_BAND[c.bandId] = BD_BY_BAND[c.bandId] || []).push(c));
const SLUG_OF_BD = {}; for (const [slug, id] of Object.entries(BD.bandLink)) if (id) SLUG_OF_BD[id] = slug;
const MEMBER_OF_BD = {}; for (const [mid, id] of Object.entries(BD.memberToBd)) MEMBER_OF_BD[id] = mid;
const PEOPLE = C.members.filter(m => m.bd);
const PERSON_OF = {}; PEOPLE.forEach(p => PERSON_OF[p.id] = p);
const SOURCES = C.sources.concat(EX.sources);
const SOURCE_BY_ID = {}; SOURCES.forEach(s => SOURCE_BY_ID[s.id] = s);
/** 旧 20 条来源按性质归类 */
const LEGACY_CAT = {
  Z1: 'research', M1: 'research', M2: 'research', W1: 'research', W2: 'research', F1: 'research', F2: 'research', BAIKE: 'research',
  B1: 'fan', B2: 'fan', B3: 'fan', B4: 'image', B5: 'fan', B6: 'fan',
  N1: 'news', N2: 'news', N3: 'news', N4: 'news',
  O1: 'official', P1: 'project',
};
SOURCES.forEach(s => { if (!s.cat) s.cat = LEGACY_CAT[s.id] || 'project'; });

const PART_MAP = {
  guitar_vocal: ['ギター＆ボーカル', 'Guitar & Vocal', '吉他＆主唱', '吉他＆主唱', '기타 & 보컬'],
  guitar: ['ギター', 'Guitar', '吉他', '吉他', '기타'],
  vocal: ['ボーカル', 'Vocal', '主唱', '主唱', '보컬'],
  base: ['ベース', 'Bass', '貝斯', '贝斯', '베이스'],
  base_vocal: ['ベース＆ボーカル', 'Bass & Vocal', '貝斯＆主唱', '贝斯＆主唱', '베이스 & 보컬'],
  drum: ['ドラム', 'Drum', '鼓手', '鼓手', '드럼'],
  keyboard: ['キーボード', 'Keyboard', '鍵盤', '键盘', '키보드'],
  dj: ['DJ', 'DJ', 'DJ', 'DJ', 'DJ'], violin: ['ヴァイオリン', 'Violin', '小提琴', '小提琴', '바이올린'],
};
const CONSTELLATION = {
  aquarius: ['水瓶座', 'Aquarius', '水瓶座', '水瓶座', '물병자리'], pisces: ['魚座', 'Pisces', '雙魚座', '双鱼座', '물고기자리'],
  aries: ['牡羊座', 'Aries', '牡羊座', '白羊座', '양자리'], taurus: ['牡牛座', 'Taurus', '金牛座', '金牛座', '황소자리'],
  gemini: ['双子座', 'Gemini', '雙子座', '双子座', '쌍둥이자리'], cancer: ['蟹座', 'Cancer', '巨蟹座', '巨蟹座', '게자리'],
  leo: ['獅子座', 'Leo', '獅子座', '狮子座', '사자자리'], virgo: ['乙女座', 'Virgo', '處女座', '处女座', '처녀자리'],
  libra: ['天秤座', 'Libra', '天秤座', '天秤座', '천칭자리'], scorpio: ['蠍座', 'Scorpio', '天蠍座', '天蝎座', '전갈자리'],
  sagittarius: ['射手座', 'Sagittarius', '射手座', '射手座', '사수자리'], capricorn: ['山羊座', 'Capricorn', '摩羯座', '摩羯座', '염소자리'],
};
// ---- Our Notes 新团：把 wiki 数据映射进年谱既有的 12 团体系 ----
const ON_BAND_SLUG = { 1: 'mygo', 2: 'ave-mujica', 3: 'yumemita', 4: 'millsage', 5: 'ikka-dumb-rock' };
const ON_SLUG_BAND = Object.fromEntries(Object.entries(ON_BAND_SLUG).map(([k, v]) => [v, Number(k)]));
const ON_BAND = {}, ON_CHAR = {}, ON_SONG = {}, ON_MEMBER = {}, ON_SNAP = {};
(ON.bands || []).forEach(b => ON_BAND[b.id] = b);
(ON.characters || []).forEach(c => ON_CHAR[c.id] = c);
(ON.songs || []).forEach(s => ON_SONG[s.id] = s);
(ON.members || []).forEach(m => ON_MEMBER[m.id] = m);
(ON.snaps || []).forEach(s => ON_SNAP[s.id] = s);
Object.entries(ON_BAND_SLUG).forEach(([id, slug]) => SLUG_OF_BD['on' + id] = slug);
const ON_PART = { 'Vo.': 'vocal', 'Gt.': 'guitar', 'Ba.': 'base', 'Dr.': 'drum', 'Key.': 'keyboard', 'DJ&Mp.': 'dj', 'DJ＆Mp.': 'dj', 'Gt.&Vo.': 'guitar_vocal', 'Gt.＆Vo.': 'guitar_vocal' };
/** Our Notes band-1(MyGO!!!!!) 与 Bestdori band 45 是同一批人，合并避免角色 / 乐队筛选重复 */
const ON_CHAR_TO_BD = { 1: 36, 2: 37, 3: 38, 4: 39, 5: 40 };
const canonicalOnBand = id => BD.bandLink[ON_BAND_SLUG[id]] || ('on' + id);
const CONS_ZH = Object.fromEntries(Object.entries(CONSTELLATION).map(([k, a]) => [a[3], k]));
const onBirthTs = s => { const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})$/); return m ? new Date(2000, Number(m[1]) - 1, Number(m[2])).getTime() : null; };
/** 把 Our Notes 角色包装成与 Bestdori 角色同形的对象，直接复用图鉴的排序 / 筛选 / 卡片渲染 */
const ON_CHARS = (ON.characters || []).filter(c => !ON_CHAR_TO_BD[c.id]).map(c => {
  const n = c.name, alt = c.altName || c.name;
  const name = [n, alt, n, n, n];                       // [ja, en, zht, zh, ko]
  const one = v => [v, v, v, v, v];
  const slug = ON_BAND_SLUG[c.bandId];
  return {
    id: 'n' + c.id, onId: c.id, _on: true, name, first: name, last: name.slice(),
    ruby: null, bandId: canonicalOnBand(c.bandId), onSlug: slug, color: c.color || '#e94560',
    defaultCostumeId: null,
    profile: {
      cv: one(c.cv || ''), fav: one(c.food || ''), hate: null, hobby: one(c.hobby || ''),
      intro: one(c.intro || ''), school: one(c.school || ''), year: null, cls: null,
      part: ON_PART[c.part] || c.part || null, birthday: onBirthTs(c.birthday),
      constellation: CONS_ZH[c.constellation] || null, height: c.height ? Number(String(c.height).replace(/[^\d.]/g, '')) : null,
    },
    portrait: ON.media?.charactersFull?.[c.id] || null,
    icon: ON.media?.characters?.[c.id] || null,
    portraitRemote: `https://ournotes-wiki.xyz/img/characters-full/${c.id}.webp`,
    iconRemote: `https://ournotes-wiki.xyz/img/characters/${c.id}.webp`,
    live2d: [],
  };
});
// MyGO!!!!! 以 Bestdori 档案为准，Our Notes 的台词 / 成员卡 / 留影作为补充挂在 BD 角色上
Object.entries(ON_CHAR_TO_BD).forEach(([onId, bdId]) => {
  const c = BD_CHAR[String(bdId)]; if (c) c.onRef = ON_CHAR[onId] || null;
});
const ALL_CHARS = Object.values(BD_CHAR).concat(ON_CHARS);
const ALL_CHAR_BY_ID = Object.fromEntries(ALL_CHARS.map(c => [String(c.id), c]));

const expandPart = p => p === 'guitar_vocal' ? ['guitar', 'vocal'] : p === 'base_vocal' ? ['base', 'vocal'] : [p];
const partName = p => (PART_MAP[p] || [p, p, p, p, p])[LIDX[state.lang]] || p;
const consName = k => (CONSTELLATION[(k || '').toLowerCase()] || [k, k, k, k, k])[LIDX[state.lang]] || k;
const bandZh = slug => BD.bandNames[slug] ? BD.bandNames[slug][CKEY[state.lang]] || BD.bandNames[slug].zh : (C_BAND[slug]?.name || slug);

/** 乐队名签：小图标 + LOGO 图像代替名字文字 */
function bl(slug, size, link) {
  const b = C_BAND[slug]; if (!b) return '<span class="muted">' + esc(slug) + '</span>';
  const d = BD.bandNames[slug] || {};
  const bd = d.bdId ? BD_BAND[String(d.bdId)] : null;
  // 新团徽标 / LOGO 来自 OtoNote 的 data-filter-visuals（圆形徽标 PNG + 透明官方 LOGO），
  // Our Notes Wiki 的 /img/bands/ 是成员合照，只用于乐队头图，不做图标。
  const onId = ON_SLUG_BAND[slug];
  const onMark = onId ? ON.media?.bandIcons?.[onId] : null;
  const onLogo = onId ? ON.media?.bandLogos?.[onId] : null;
  const mark = onMark || (bd && bd.icon) || b.mark;
  // 12 团统一使用官网无损 LOGO（assets/img/logos-official/），其余仅作缺图兜底
  const logo = ANNIV_LOGOS[slug] || (size === 'sm' ? (onLogo || (bd && bd.logoS) || b.logo) : (onLogo || (bd && bd.logoL) || b.logo));
  const cls = 'bl' + (size ? ' ' + size : '') + (link ? ' bl-link' : '');
  const ink = logo === ANNIV_LOGOS[slug] && DARK_INK_LOGOS.has(slug) ? ' ink-dark' : '';
  const inner = '<img class="mark" src="' + mark + '" alt="" loading="lazy"><img class="logo' + ink + '" src="' + logo + '" alt="' + esc(bandZh(slug)) + '" title="' + esc(bandZh(slug)) + '" loading="lazy">';
  return link ? '<a class="' + cls + '" href="#/band/' + slug + '" aria-label="' + esc(bandZh(slug)) + '">' + inner + '</a>'
              : '<span class="' + cls + '" aria-label="' + esc(bandZh(slug)) + '">' + inner + '</span>';
}
const ALIASES = {
  'poppin-party': ["Poppin'Party", 'Poppin’Party', 'POPPIN’PARTY', 'ポッピンパーティ'],
  afterglow: ['Afterglow', 'AFTERGLOW', 'アフターグロウ'],
  'pastel-palettes': ['Pastel*Palettes', 'Pastel＊Palettes', 'PASTEL＊PALETTES', 'パステル＊パレット'],
  roselia: ['Roselia', 'ROSELIA', 'ロゼリア'],
  'hello-happy-world': ['Hello, Happy World!', 'ハロー、ハッピーワールド！', 'HELLO,HAPPY WORLD!'],
  'raise-a-suilen': ['RAISE A SUILEN', 'Raise A Suilen', 'レイズアスイレン'],
  morfonica: ['Morfonica', 'MORFONICA', 'モルフォニカ'],
  mygo: ['MyGO!!!!!', 'MYGO!!!!!'],
  'ave-mujica': ['Ave Mujica', 'AVE MUJICA', 'アベムジカ', '颂乐人偶'],
  yumemita: ['夢限大みゅーたいぷ', '梦限大MewType', 'MUGENDAI MYU-TYPE', '무한대 뮤타입'],
  millsage: ['millsage', 'MILLSAGE', 'ミルサージュ', '밀리지'],
  'ikka-dumb-rock': ['一家Dumb Rock!', 'Ikka Dumb Rock!', 'IKKA DUMB ROCK!', '잇카 덤브 록!'],
};
const ALIAS_RE = [];
Object.entries(ALIASES).forEach(([slug, arr]) => arr.forEach(a => ALIAS_RE.push({ slug, re: new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') })));
ALIAS_RE.sort((a, b) => b.re.source.length - a.re.source.length);
/** 把文字里出现的乐队名替换为 小图标+LOGO */
function injectBands(text) {
  let s = esc(text), tokens = [], n = 0;
  ALIAS_RE.forEach(({ slug, re }) => {
    re.lastIndex = 0;
    s = s.replace(re, m => {
      if (n >= 5) return m;
      const key = '\u0001' + tokens.length + '\u0001';
      tokens.push('<span class="mini-bl">' + bl(slug).replace(/^<span class="bl"[^>]*>/, '').replace(/<\/span>$/, '') + '</span>');
      n++; return key;
    });
  });
  tokens.forEach((h, i) => { s = s.replace('\u0001' + i + '\u0001', h); });
  return s;
}
const KINDS = ['birth', 'band', 'era', 'story', 'anchor', 'live', 'anime', 'game', 'release', 'announce', 'other'];
const kindColor = k => 'var(--kc-' + (KINDS.includes(k) ? k : 'other') + ')';
const srcTag = ids => String(ids || '').split('+').filter(Boolean).map(id => '<span class="src-tag" data-act="src-jump" data-id="' + esc(id) + '" title="' + esc((SOURCE_BY_ID[id] || {}).title || id) + '">[' + esc(id) + ']</span>').join(' ');
const entryTitle = e => loc(e.title) || e.title?.zh || '';
const entryText = e => { const v = loc(e.title); return typeof v === 'string' ? v : v.text; };

function getContrast(hex) {
  const c = String(hex || '#e94560').replace('#', ''); const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return ((r * 299 + g * 587 + b * 114) / 1000) >= 128 ? '#1a1a1e' : '#ffffff';
}
function copyText(s) { try { navigator.clipboard.writeText(s); toast(t('ctl.copied') || '已复制'); } catch (e) { toast(s); } }
let toastTimer;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1800); }
function pageHead(kicker, title, lead, stamp) {
  return '<div class="page-head"><div class="kicker">' + esc(kicker) + '</div><h1>' + esc(title) + '</h1>' + (lead ? '<p>' + esc(lead) + '</p>' : '') + (stamp ? '<span class="stamp">' + esc(stamp) + '</span>' : '') + '</div>';
}
function secTitle(n, title, aside) { return '<div class="sec-title"><span class="num">' + esc(n) + '</span><h2>' + esc(title) + '</h2>' + (aside ? '<span class="aside">' + esc(aside) + '</span>' : '') + '</div>'; }

// ============================================================
// Chrome：顶栏 / 导航 / 主题 / 语言
// ============================================================
const ICON = {
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  band: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cake: '<path d="M4 20h16v-7H4zM6 13c0-3 3-4 6-4s6 1 6 4M12 6v3"/>',
  live: '<path d="M4 18V6l8-3 8 3v12M9 18v-6M15 18v-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  book: '<path d="M4 5a2 2 0 012-2h14v18H6a2 2 0 01-2-2zM4 19a2 2 0 012-2h14"/>',
  folder: '<path d="M3 6h7l2 3h9v10H3z"/>',
  quote: '<path d="M5 5h14v14H5zM8 9h8M8 13h8M8 17h5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  music: '<path d="M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z"/>',
};
const svg = k => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICON[k] || ICON.grid) + '</svg>';
const SB_GROUPS = [
  { label: 'sb.archive', items: [
    ['characters', '#/characters', 'nav.characters', 'grid'], ['bands', '#/bands', 'nav.bands', 'band'],
    ['timeline', '#/timeline/world', 'nav.timeline', 'clock'], ['birthday', '#/birthday', 'nav.birthday', 'cake'], ['lives', '#/lives', 'nav.lives', 'live'],
  ] },
  { label: 'sb.reference', items: [
    ['library', '#/library', 'nav.library', 'folder'], ['catalog', '#/catalog', 'nav.catalog', 'list'],
    ['favorites', '#/favorites', 'nav.favorites', 'star'], ['sources', '#/sources', 'nav.sources', 'quote'],
  ] },
  { label: 'sb.system', items: [['settings', '#/settings', 'nav.settings', 'gear'], ['about', '#/about', 'nav.about', 'info']] },
];
const NAV = SB_GROUPS.flatMap(g => g.items.map(([id, href]) => [id, href]));
function applyChrome() {
  applySettings();
  $('#sbNav').innerHTML = SB_GROUPS.map(g => '<div class="sb-group"><div class="sb-group-label">' + esc(u(g.label)) + '</div>'
    + g.items.map(([id, href, key, ic], i) => '<a class="sb-link' + (isActiveNav(id) ? ' active' : '') + '" href="' + href + '" data-tip="' + esc(u(key)) + '">'
      + svg(ic) + '<span>' + esc(u(key)) + '</span><span class="n">' + (id === 'favorites' ? favs().length : String(i + 1).padStart(2, '0')) + '</span></a>').join('') + '</div>').join('');
  $('#sbFoot').innerHTML = '<span class="dot"></span><span class="sb-foot-text">' + esc(ALL_CHARS.length + ' chars · ' + (CAT.songs.length + (ON.songs || []).length) + ' songs · ' + C.bands.length + ' bands') + '</span>';
  const head = (state.route.replace(/^#\//, '').split('/')[0] || 'characters');
  const cur = NAV.find(([id]) => id === head);
  $('#crumb').innerHTML = '<span>ATLAS</span><span class="sep">/</span><b>' + esc(cur ? u(SB_GROUPS.flatMap(g => g.items).find(x => x[0] === head)[2]) : head) + '</b>'
    + (state.bandSlug && head === 'band' ? '<span class="sep">/</span>' + esc(bandZh(state.bandSlug)) : '');
  buildPopmenus();
  $$('[data-u]').forEach(el => { const k = el.dataset.u; if (UI[state.lang][k]) el.textContent = UI[state.lang][k] + ':'; });
  $$('[data-x]').forEach(el => { const k = el.dataset.x; if (UI[state.lang][k]) el.textContent = UI[state.lang][k]; });
  $$('[data-tip-key]').forEach(el => { const s = u(el.dataset.tipKey); if (s !== el.dataset.tipKey) { el.setAttribute('data-tip', s); if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', s); } });
  $$('[data-text-key]').forEach(el => { const s = u(el.dataset.textKey); if (s !== el.dataset.textKey) el.textContent = s; });
  $('#searchInput').placeholder = u('search') + '…';
  $('#resetBtn').textContent = u('reset');
  $('#mainFooter').innerHTML = '<p>BanG Dream! ATLAS · Bestdori Character Browser v2.0 × CiRCLE 年譜 · ' + esc(u('x.generatedAt')) + ' ' + esc(BD.meta.generated.slice(0, 10)) + '</p>'
    + '<p>' + esc(u('footerSiteLine2')) + ' · ' + esc(BD.meta.sources.copyright) + ' · ' + esc(u('x.rights')) + '</p>'
    + '<p>' + esc(t('footer.note')) + ' · <a href="#/sources">' + esc(u('nav.sources')) + '</a></p>';
  buildSortButtons(); buildPositionFilters(); buildConstellationOptions();
  applyPortraitSet();
}
function buildPopmenus() {
  $('#popLang').innerHTML = '<div class="pm-title">' + esc(u('set.lang')) + '</div>' + LANGS.map(l =>
    '<button data-act="lang" data-lang="' + l + '" class="' + (l === state.lang ? 'on' : '') + '">' + esc(LANG_NAMES[l]) + (l === state.lang ? '<span class="ck">✓</span>' : '') + '</button>').join('');
  const th = [['light', u('set.themeLight')], ['dark', u('set.themeDark')], ['system', u('set.themeSystem')]];
  $('#popTheme').innerHTML = '<div class="pm-title">' + esc(u('set.theme')) + '</div>' + th.map(([v, n]) =>
    '<button data-act="set-theme" data-v="' + v + '" class="' + (SETTINGS.theme === v ? 'on' : '') + '">' + esc(n) + (SETTINGS.theme === v ? '<span class="ck">✓</span>' : '') + '</button>').join('');
  $('#popMore').innerHTML = '<div class="pm-title">' + esc(u('set.quick')) + '</div>'
    + '<button data-act="global-search">' + esc(u('ctl.search')) + ' <span class="ck">Ctrl K</span></button>'
    + '<button data-act="shortcuts">' + esc(u('cmd.shortcuts')) + ' <span class="ck">?</span></button>'
    + '<button data-act="art-cycle">' + esc(u('art.cycle')) + ' <span class="ck">' + esc(u(SETTINGS.portraitSet === 'auto' ? 'art.auto' : SETTINGS.portraitSet === 'anniv' ? 'art.anniv' : 'art.classic')) + '</span></button>'
    + '<button data-act="sidebar-toggle">' + esc(SETTINGS.collapsed ? u('set.expand') : u('set.collapse')) + '</button>'
    + '<button data-act="player-queue">' + esc(u('pl.queue')) + '</button>'
    + '<button data-act="player-expand">' + esc(u('pl.expand')) + '</button><hr>'
    + '<button data-act="goto" data-h="#/settings">' + esc(u('nav.settings')) + '</button>'
    + '<button data-act="goto" data-h="#/library">' + esc(u('nav.library')) + '</button>';
}
function closePopmenus() { $$('.popmenu').forEach(x => { x.hidden = true; }); }
function openPopmenu(name, btn) {
  const el = $('#pop' + name[0].toUpperCase() + name.slice(1));
  const wasOpen = !el.hidden; closePopmenus(); if (wasOpen) return;
  el.hidden = false;
  const r = btn.getBoundingClientRect();
  el.style.top = (r.bottom + 7) + 'px';
  el.style.left = Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, r.right - el.offsetWidth)) + 'px';
}
function isActiveNav(id) {
  const h = state.route;
  if (id === 'characters') return h.startsWith('#/characters') || h === '' || h === '#/' || (SETTINGS.home !== 'library' && h === '#/home');
  if (id === 'library' && SETTINGS.home === 'library') return h.startsWith('#/library') || h === '' || h === '#/';
  if (id === 'bands') return h.startsWith('#/band');
  if (id === 'timeline') return h.startsWith('#/timeline');
  return h.startsWith('#/' + id);
}
function parseHash() {
  const home = SETTINGS.home === 'library' ? '#/library' : '#/characters';
  let h = location.hash || home;
  if (h === '#' || h === '') h = home;
  return h;
}
function route() {
  const h = parseHash(); state.route = h;
  const parts = h.replace(/^#\//, '').split('/');
  const head = parts[0] || 'characters';
  const chars = head === 'characters';
  closePopmenus();
  if (head !== 'band') state.bandSlug = '';
  $('#viewChars').classList.toggle('hidden', !chars);
  $('#view').classList.toggle('hidden', chars);
  rememberPage(h);
  if (chars) { renderChars(); return; }
  let html = '';
  switch (head) {
    case 'bands': html = viewBands(); break;
    case 'band': state.bandSlug = parts[1] || ''; html = viewBand(state.bandSlug); break;
    case 'timeline': state.tlMode = ['world', 'real', 'compare'].includes(parts[1]) ? parts[1] : 'world'; html = viewTimeline(); break;
    case 'birthday': html = viewBirthday(); break;
    case 'lives': html = viewLives(); break;
    case 'catalog': if (parts[1] && CAT_TABS[parts[1]]) state.catTab = parts[1]; html = viewCatalog(); break;
    case 'library': html = viewLibrary(); break;
    case 'favorites': html = viewFavorites(); break;
    case 'settings': html = viewSettings(); break;
    case 'sources': html = viewSources(); break;
    case 'about': html = viewAbout(); break;
    case 'home': goto(SETTINGS.home === 'library' ? '#/library' : '#/characters'); return;
    default: html = viewBands();
  }
  $('#view').innerHTML = html;
  applyChrome();
  if (head === 'birthday') tickCountdown();
}
function markNav() { $$('.sb-link').forEach((el, i) => el.classList.toggle('active', isActiveNav(NAV[i][0]))); }

// ============================================================
// 角色图鉴（旧项目 UI + 全文匹配）
// ============================================================
function fmtBirthday(ts) { if (!ts) return ''; const d = new Date(Number(ts)); return (d.getMonth() + 1) + '/' + d.getDate(); }
function daysUntil(ts) {
  if (!ts) return null; const now = today(), b = new Date(Number(ts));
  let x = new Date(now.getFullYear(), b.getMonth(), b.getDate());
  let d = Math.round((x - now) / 86400000);
  if (d < 0) d = Math.round((new Date(now.getFullYear() + 1, b.getMonth(), b.getDate()) - now) / 86400000);
  return d;
}
function todayString() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate();
  const wd = { ja: ['日', '月', '火', '水', '木', '金', '土'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 'zh-TW': ['日', '一', '二', '三', '四', '五', '六'], 'zh-CN': ['日', '一', '二', '三', '四', '五', '六'], ko: ['일', '월', '화', '수', '목', '금', '토'] }[state.lang];
  const w = wd[n.getDay()];
  if (state.lang === 'en') return `${w}, ${m}/${d}/${y}`;
  if (state.lang === 'ja') return `${y}年${m}月${d}日 (${w})`;
  if (state.lang === 'ko') return `${y}년 ${m}월 ${d}일 (${w}요일)`;
  return `${y}年${m}月${d}日 星期${w}`;
}
function buildSortButtons() {
  const keys = { id: 'sortById', name: 'sortByName', surname: 'sortBySurname', birthday: 'sortByBirthday', height: 'sortByHeight' };
  $('#sortGroup').innerHTML = '<span class="toolbar-label" data-u="sort">' + esc(u('sort')) + ':</span>' + Object.entries(keys).map(([f, k]) => {
    const on = state.sortField === f;
    return '<button class="sort-btn' + (on ? ' active' : '') + '" data-act="sort" data-sort="' + f + '">' + esc(u(k)) + (on ? (state.sortOrder === 'asc' ? ' ↑' : ' ↓') : '') + '</button>';
  }).join('');
}
function buildPositionFilters() {
  const set = new Set(); ALL_CHARS.forEach(c => { if (c.profile?.part) expandPart(c.profile.part).forEach(p => set.add(p)); });
  $('#positionFilters').innerHTML = [...set].sort().map(p => '<label class="pos-checkbox' + (state.positions.has(p) ? ' checked' : '') + '"><input type="checkbox" data-act="position" value="' + p + '"' + (state.positions.has(p) ? ' checked' : '') + '><span>' + esc(partName(p)) + '</span></label>').join('');
  $('#filterMode').innerHTML = '<label><input type="radio" name="filterMode" value="or" data-act="mode"' + (state.filterMode === 'or' ? ' checked' : '') + '><span> ' + esc(u('filterModeOr')) + '</span></label><label><input type="radio" name="filterMode" value="and" data-act="mode"' + (state.filterMode === 'and' ? ' checked' : '') + '><span> ' + esc(u('filterModeAnd')) + '</span></label>';
}
function buildConstellationOptions() {
  const set = new Set(); ALL_CHARS.forEach(c => { if (c.profile?.constellation) set.add(c.profile.constellation); });
  $('#filterConstellation').innerHTML = '<option value="all">' + esc(u('all')) + '</option>' + [...set].sort().map(k => '<option value="' + k + '"' + (state.constellation === k ? ' selected' : '') + '>' + esc(consName(k)) + '</option>').join('');
}
/** 全文匹配：五语姓名、CV、乐队名、自我介绍、喜好、学校、色值、ID */
function charHaystack(c) {
  if (c._h && c._hlang === state.lang) return c._h;
  const p = c.profile || {};
  const band = SLUG_OF_BD[c.bandId];
  c._h = [c.name, c.first, c.last, c.ruby, p.cv, p.fav, p.hate, p.hobby, p.intro, p.school, p.year, p.cls,
    c.color, '#' + c.id, band ? Object.values(C_BAND[band] ? BD.bandNames[band] : {}) : null,
    band ? C_BAND[band]?.name : null, MEMBER_OF_BD[c.id] ? C_MEMBER[MEMBER_OF_BD[c.id]]?.name : null]
    .flatMap(x => Array.isArray(x) ? x : (x && typeof x === 'object' ? Object.values(x) : [x]))
    .filter(Boolean).join(' ').toLowerCase();
  c._hlang = state.lang; return c._h;
}
function processedChars() {
  let rows = ALL_CHARS.slice();
  if (state.activeBand !== 'all') rows = rows.filter(c => String(c.bandId) === state.activeBand);
  if (state.positions.size) {
    const ps = [...state.positions];
    rows = rows.filter(c => { const parts = c.profile?.part ? expandPart(c.profile.part) : []; return state.filterMode === 'or' ? ps.some(p => parts.includes(p)) : ps.every(p => parts.includes(p)); });
  }
  if (state.constellation !== 'all') rows = rows.filter(c => c.profile?.constellation === state.constellation);
  const q = state.searchQuery.trim().toLowerCase();
  if (q) rows = rows.filter(c => charHaystack(c).includes(q));
  rows.sort((a, b) => {
    let cmp = 0; const lc = LOCALE[state.lang];
    switch (state.sortField) {
      case 'name': cmp = (L(a.first) || '').localeCompare(L(b.first) || '', lc); break;
      case 'surname': cmp = (L(a.last) || '').localeCompare(L(b.last) || '', lc); break;
      case 'birthday': cmp = (Number(a.profile?.birthday) || 0) - (Number(b.profile?.birthday) || 0); break;
      case 'height': cmp = (a.profile?.height || 0) - (b.profile?.height || 0); break;
      default: cmp = ((a._on ? 1e6 : 0) + (Number(String(a.id).replace('n', '')) || 0)) - ((b._on ? 1e6 : 0) + (Number(String(b.id).replace('n', '')) || 0));
    }
    return state.sortOrder === 'asc' ? cmp : -cmp;
  });
  return rows;
}
function renderDateBar() {
  $('#todayDate').textContent = todayString();
  const list = ALL_CHARS.map(c => ({ c, d: daysUntil(c.profile?.birthday) })).filter(x => x.d !== null).sort((a, b) => a.d - b.d);
  if (!list.length) { $('#upcomingBirthdays').innerHTML = ''; return; }
  const near = list[0].d, same = list.filter(x => x.d === near);
  const show = same.length >= 2 ? same : list.slice(0, 2);
  $('#upcomingBirthdays').innerHTML = show.map(({ c, d }) => {
    const name = L(c.name), icon = c.icon || '', color = c.color || '#e94560';
    return '<div class="birthday-item' + (d === 0 ? ' today' : '') + '" style="border-left-color:' + color + '" data-act="char" data-id="' + c.id + '">'
      + (icon ? '<img src="' + icon + '" alt="" loading="lazy">' : '')
      + '<span class="bday-name">' + esc(name) + '</span>'
      + (d === 0 ? '<span class="bday-badge" style="background:' + color + ';color:' + getContrast(color) + '">🎂 ' + esc(u('happyBirthday')) + '</span>'
        : '<span class="bday-days">' + esc(u('daysUntil').replace('{days}', d)) + '</span>') + '</div>';
  }).join('');
}
function renderBandTabs() {
  const ids = [...new Set(ALL_CHARS.map(c => c.bandId))];
  let h = '<button class="band-tab' + (state.activeBand === 'all' ? ' active' : '') + '" data-act="band-tab" data-band="all">' + esc(u('all')) + '</button>';
  ids.forEach(id => {
    const slug = SLUG_OF_BD[id], b = BD_BAND[String(id)];
    const inner = slug ? bl(slug).replace(/^<span class="bl"[^>]*>/, '').replace(/<\/span>$/, '') : '<span class="txt">' + esc(L(b?.name)) + '</span>';
    h += '<button class="band-tab' + (state.activeBand === String(id) ? ' active' : '') + '" data-act="band-tab" data-band="' + id + '">' + inner + '</button>';
  });
  $('#bandTabs').innerHTML = h;
}
function renderGrid() {
  const rows = processedChars(), q = state.searchQuery.trim(), grid = $('#charGrid');
  $('#stats').innerHTML = '<div class="stat"><b>' + ALL_CHARS.length + '</b>' + esc(u('characters')) + '</div>'
    + '<div class="stat"><b>' + rows.length + '</b>' + esc(u('resultCount')) + '</div>'
    + '<div class="stat"><b>' + ALL_CHARS.filter(c => c.portrait).length + '</b>' + esc(u('bd.portrait')) + '</div>'
    + '<div class="stat"><b>' + BD.meta.counts.live2d + '</b>Live2D</div>'
    + '<div class="stat"><b>' + esc(LANG_NAMES[state.lang]) + '</b></div>'
    + (q ? '<div class="stat">' + esc(u('x.match')) + ' <b>' + esc(q) + '</b></div>' : '');
  if (!rows.length) { grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text2)">' + esc(u('x.empty')) + '</div>'; return; }
  grid.innerHTML = rows.map(c => {
    const name = L(c.name), en = L(c.name, 'en'), cv = L(c.profile?.cv), color = c.color || '#e94560';
    const slug = SLUG_OF_BD[c.bandId];
    const bandTag = slug ? '<span class="mini-bl">' + bl(slug, 'sm').replace(/^<span class="bl sm"[^>]*>/, '').replace(/<\/span>$/, '') + '</span>' : '<span class="tag">' + esc(L(BD_BAND[String(c.bandId)]?.name)) + '</span>';
    return '<div class="char-card" data-act="char" data-id="' + c.id + '">'
      + '<div class="color-bar" style="background:' + color + '"></div>'
      + '<div class="img-wrap">' + (portraitTag(c, 'kv-img', 'loading="lazy"') || '<div class="no-kv">' + esc(u('bd.noPortrait')) + '</div>')
      + '<div class="kv-overlay"></div>' + (c.icon ? '<img class="char-icon" src="' + c.icon + '" alt="" loading="lazy">' : '')
      + artSwapBtn(c) + favStar('char', c.id, name, '#/characters') + '</div>'
      + '<div class="card-body"><div class="name">' + hi(name, q) + '</div><div class="name-en">' + hi(en, q) + '</div>'
      + '<div class="tags">' + bandTag + (cv ? '<span class="tag cv">CV: ' + hi(cv, q) + '</span>' : '') + '</div></div></div>';
  }).join('');
  applyPortraitSet();
}
function renderChars() { applyChrome(); renderDateBar(); renderBandTabs(); renderGrid(); markNav(); }

// ============================================================
// 角色详情弹窗（旧项目版式 + 考据关联）
// ============================================================
function showChar(id) {
  if (String(id).startsWith('n')) return showOnChar(Number(String(id).slice(1)));
  const c = BD_CHAR[String(id)]; if (!c) return;
  const p = c.profile || {}, color = c.color || '#e94560', slug = SLUG_OF_BD[c.bandId];
  const mid = MEMBER_OF_BD[c.id], m = mid ? C_MEMBER[mid] : null;
  const name = L(c.name), nameJp = L(c.name, 'ja'), nameEn = L(c.name, 'en');
  const dleft = daysUntil(p.birthday);
  const bdayHint = dleft === 0 ? '🎂 ' + u('happyBirthday') : (dleft !== null && dleft <= 30 ? u('daysUntil').replace('{days}', dleft) : '');
  const part = p.part ? partName(p.part) : '', partJp = (PART_MAP[p.part] || [p.part])[0];
  const cons = p.constellation ? consName(p.constellation) : '', consJp = (CONSTELLATION[p.constellation] || [p.constellation])[0];
  const tr = (label, val, jp) => (!val && !jp) ? '' : '<tr><td>' + esc(label) + '</td><td>' + (state.lang === 'ja' ? esc(val || jp) : esc(val || '') + (jp && val !== jp ? '<span class="jp-sub">' + esc(jp) + '</span>' : '')) + '</td></tr>';
  const svgDl = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const svgZoom = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
  let l2d = '<p style="color:var(--text2);font-size:.8rem">' + esc(u('noData')) + '</p>';
  if (c.live2d.length) l2d = '<div class="l2d-list">' + c.live2d.slice(0, 60).map(l => '<div class="l2d-item"><div class="l2d-title">' + esc(l.name) + '</div><div class="l2d-meta">' + esc(l.costumeType) + ' | ' + esc(l.seasonType) + '</div><div class="l2d-actions"><a class="primary" style="background:' + color + ';color:' + getContrast(color) + '" href="' + esc(l.viewer) + '" target="_blank" rel="noopener">' + esc(u('preview')) + '</a><a href="' + esc(l.buildData) + '" target="_blank" rel="noopener">' + esc(u('download')) + '</a></div></div>').join('') + '</div>';
  const cards = CAT.cards.filter(x => x.characterId === c.id).slice(0, 12);
  const tl = C.realEvents.concat(C.worldEvents).filter(e => (e.chars || []).includes(mid)).slice(0, 12);

  $('#modalInner').innerHTML = '<button class="modal-close" data-act="close-modal">&times;</button>'
    + '<div class="modal-header"><div class="portrait-wrap">'
    + (portraitTag(c, '', '') || '<div style="padding:24px;color:var(--text3);font-size:.8rem">' + esc(u('bd.noPortrait')) + '</div>')
    + (c.icon ? '<img class="icon-overlay" src="' + c.icon + '" alt="">' : '')
    + artSwapBtn(c)
    + '<div class="portrait-actions"><a ' + artHrefAttrs(c, 'portrait-btn') + ' href="' + esc(portraitSrc(c, artSetOf(String(c.id)))) + '" target="_blank" rel="noopener" title="' + esc(u('preview')) + '">' + svgZoom + '</a>'
    + '<a ' + artHrefAttrs(c, 'portrait-btn') + ' href="' + esc(portraitSrc(c, artSetOf(String(c.id)))) + '" target="_blank" rel="noopener" download title="' + esc(u('download')) + '">' + svgDl + '</a></div></div>'
    + '<div class="info-wrap"><div class="title-row"><h2 style="color:' + color + '">' + esc(name) + '</h2>' + (c.icon ? '<img class="mini-icon" src="' + c.icon + '">' : '') + '</div>'
    + '<div class="sub">' + esc(nameEn) + ' · #' + c.id + (slug ? ' · ' + bl(slug, 'sm', true) : '') + '</div>'
    + '<table class="profile-table">'
    + tr(u('name'), name, nameJp) + tr(u('surname'), L(c.last), L(c.last, 'ja')) + tr(u('givenName'), L(c.first), L(c.first, 'ja'))
    + tr(u('voiceActor'), L(p.cv), L(p.cv, 'ja'))
    + '<tr><td>' + esc(u('color')) + '</td><td><span class="color-dot" style="background:' + color + '"></span>' + esc(color) + ' <span class="muted mono" style="font-size:.72rem">' + esc(hexToRgb(color)) + '</span> <button class="btn ghost" style="padding:1px 6px;font-size:.68rem" data-act="copy" data-text="' + esc(color) + '">' + esc(u('x.copy')) + '</button></td></tr>'
    + (slug ? '<tr><td>' + esc(u('band')) + '</td><td>' + bl(slug, 'sm', true) + ' <span class="muted">' + esc(bandZh(slug)) + '</span></td></tr>' : '')
    + tr(u('position'), part, partJp)
    + '<tr><td>' + esc(u('birthday')) + '</td><td>' + esc(fmtBirthday(p.birthday)) + (bdayHint ? '<span class="bday-hint">' + esc(bdayHint) + '</span>' : '') + '</td></tr>'
    + tr(u('constellation'), cons, consJp)
    + '<tr><td>' + esc(u('height')) + '</td><td>' + (p.height ? esc(p.height) + ' cm' : '—') + '</td></tr>'
    + tr(u('school'), L(p.school), L(p.school, 'ja'))
    + tr(u('grade'), [L(p.year), L(p.cls)].filter(Boolean).join(' - '), [L(p.year, 'ja'), L(p.cls, 'ja')].filter(Boolean).join(' - '))
    + tr(u('favoriteFood'), L(p.fav), L(p.fav, 'ja')) + tr(u('hatedFood'), L(p.hate), L(p.hate, 'ja')) + tr(u('hobby'), L(p.hobby), L(p.hobby, 'ja'))
    + (m ? '<tr><td>' + esc(u('bd.chronicle')) + '</td><td>' + esc(m.name[CKEY[state.lang]] || m.name.zh) + ' · ' + esc(m.bd) + (m.by ? ' · ' + esc(t('birth.worldYear')) + ' ' + m.by : '') + '</td></tr>' : '')
    + '</table></div></div>'
    + '<div class="intro-section"><h3 style="color:' + color + '">' + esc(u('selfIntroduction')) + '</h3><p>' + esc(L(p.intro) || u('noData')).replace(/\n/g, '<br>') + '</p>'
    + (state.lang !== 'ja' && L(p.intro, 'ja') && L(p.intro, 'ja') !== L(p.intro) ? '<span class="jp-sub">' + esc(L(p.intro, 'ja')).replace(/\n/g, '<br>') + '</span>' : '') + '</div>'
    + '<div class="l2d-section"><h3 style="color:' + color + '">' + esc(u('bd.l2d')) + ' (' + c.live2d.length + ')</h3>' + l2d + '<p class="muted" style="font-size:.72rem;margin-top:10px">' + esc(u('buildDataHint')) + '</p></div>'
    + (cards.length ? '<div class="modal-section"><h3>' + esc(u('bd.cards')) + ' (' + CAT.cards.filter(x => x.characterId === c.id).length + ')</h3><div class="l2d-list">' + cards.map(x => '<div class="l2d-item"><div class="l2d-title">' + esc(L(x.prefix)) + '</div><div class="l2d-meta">★' + x.rarity + ' · ' + esc(x.attribute) + ' · ' + esc(fmtTs(x.at)) + '</div><div class="l2d-actions"><a href="https://bestdori.com/assets/jp/characters/resourceset/' + esc(x.res) + '_rip/card_normal.png" target="_blank" rel="noopener">' + esc(u('preview')) + '</a></div></div>').join('') + '</div><p class="muted" style="font-size:.7rem;margin-top:8px">' + esc(u('x.rights')) + '</p></div>' : '')
    + (tl.length ? '<div class="modal-section"><h3>' + esc(u('nav.timeline')) + '</h3>' + tl.map(e => '<div style="font-size:.78rem;padding:4px 0;border-bottom:1px dotted var(--border)"><span class="mono muted" style="font-size:.7rem">' + esc(e.date) + '</span> · ' + injectBands(entryText(e)) + '</div>').join('') + '</div>' : '')
    + '<div class="modal-footer"><p>' + esc(u('footerSource')) + ' · API: bestdori.com/api/characters/' + c.id + '.json</p><p>' + esc(u('footerCopyright')) + ' · ' + esc(u('x.rights')) + '</p></div>';
  $('#modal').classList.add('active'); document.body.style.overflow = 'hidden';
  applyPortraitSet();
}
function hexToRgb(hex) { const c = String(hex || '').replace('#', ''); return 'RGB(' + parseInt(c.slice(0, 2), 16) + ', ' + parseInt(c.slice(2, 4), 16) + ', ' + parseInt(c.slice(4, 6), 16) + ')'; }
function closeModal() { $('#modal').classList.remove('active'); document.body.style.overflow = ''; }

// ============================================================
// 通用详情弹层 · 试听播放器 · Our Notes 卡片详情
// 目标：任何一行都能点开，哪怕只有来源字段也能看到完整出处。
// ============================================================
/** 试听按钮统一登记进播放器队列；meta 携带标题 / 封面 / 来源，供队列与大播放器显示 */
function audioBtn(url, src, meta) {
  if (!url) return '';
  const key = (meta && meta.key) || ('u:' + url);
  AtlasPlayer.register(key, { url, src: src || 'BD4', ...(meta || {}) });
  return '<button class="play-btn" data-act="play" data-key="' + esc(key) + '" title="' + esc(u('x.audioNote')) + '">▶ ' + esc(u('x.play')) + '</button>';
}
/** 统一的详情弹层：cfg = {kicker,title,sub,img,player,fields:[[label,html]],html,src,footer} */
let ACTIVE_DETAIL = null;   // showDetailFor 传入的 kind/id，供 openDetail 生成收藏星标
function openDetail(cfg) {
  const fields = (cfg.fields || []).filter(x => x[1]).map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + v + '</td></tr>').join('');
  const fav = ACTIVE_DETAIL ? { type: ACTIVE_DETAIL.kind, id: ACTIVE_DETAIL.id, title: cfg.title, hash: state.route } : null;
  ACTIVE_DETAIL = null;
  $('#modalInner').innerHTML = '<button class="modal-close" data-act="close-modal">&times;</button>'
    + (fav ? '<div class="detail-fav">' + favStar(fav.type, fav.id, fav.title, fav.hash) + '</div>' : '')
    + '<div class="detail-head">' + ((cfg.img || cfg.portraitFor) ? '<div class="detail-art">'
      + (cfg.portraitFor ? portraitTag(cfg.portraitFor, '', 'loading="lazy"') : '<img src="' + esc(cfg.img) + '" alt="" loading="lazy">')
      + artSwapBtn(cfg.portraitFor) + '</div>' : '')
    + '<div class="detail-titles"><div class="kicker">' + esc(cfg.kicker || u('x.detailTitle')) + '</div><h2>' + esc(cfg.title || '') + '</h2>'
    + (cfg.sub ? '<div class="sub">' + cfg.sub + '</div>' : '')
    + (cfg.player ? '<div class="detail-player">' + cfg.player + '<span class="muted" style="font-size:.68rem;line-height:1.6">' + esc(u('x.audioNote')) + '</span></div>' : '')
    + '</div></div>'
    + (fields ? '<table class="profile-table detail-fields">' + fields + '</table>' : '')
    + (cfg.html || '')
    + (cfg.src ? '<div class="detail-src">' + esc(u('x.source')) + '：' + srcTag(cfg.src) + '</div>' : '')
    + '<div class="modal-footer"><p>' + esc(cfg.footer || u('x.rights')) + '</p><p>' + esc(u('x.clickDetail')) + '</p></div>';
  $('#modal').classList.add('active'); document.body.style.overflow = 'hidden';
  applyPortraitSet();
}
const F = (k, v) => [k, esc(v || '')];
const thumb = (src, cls) => src ? '<img class="' + (cls || 'card-thumb') + '" src="' + esc(src) + '" alt="" loading="lazy">' : '<span class="card-thumb-empty">—</span>';
const bdCardUrl = res => res ? 'https://bestdori.com/assets/jp/characters/resourceset/' + esc(res) + '_rip/card_normal.png' : '';
const bdTrimUrl = res => res ? 'https://bestdori.com/assets/jp/characters/resourceset/' + esc(res) + '_rip/trim_normal.png' : '';

/** 新团角色详情：真实立绘 + 完整档案 + 可直接预览的成员卡 / 留影 */
function showOnChar(onId) {
  const c = ON_CHAR[onId]; if (!c) return;
  const b = ON_BAND[c.bandId], slug = ON_BAND_SLUG[c.bandId];
  const cards = (c.memberCards || []).map(id => ON_MEMBER[id]).filter(Boolean);
  const snaps = (c.snapCards || []).map(id => ON_SNAP[id]).filter(Boolean);
  const grid = (arr, kind) => arr.length ? '<div class="thumb-grid">' + arr.map(x =>
    '<div class="thumb-item" data-act="detail" data-kind="' + kind + '" data-id="' + x.id + '">'
    + thumb(ON.media?.[kind === 'oncard' ? 'members' : 'snaps']?.[x.id]) + '<span>' + esc(x.title) + '</span></div>').join('') + '</div>' : '<p class="muted">' + esc(u('x.noData')) + '</p>';
  openDetail({
    kicker: 'Our Notes · ' + u('nav.characters') + ' #' + onId,
    title: c.name, sub: esc(c.altName || '') + (slug ? ' · ' + bl(slug, 'sm', true) : ''),
    portraitFor: ALL_CHAR_BY_ID['n' + onId],
    fields: [
      F(u('x.band'), b?.name || ''), [u('x.band'), slug ? bl(slug, 'sm', true) + ' <span class="muted">' + esc(bandZh(slug)) + '</span>' : ''],
      F(t('birth.role'), c.part), F(u('voiceActor'), c.cv), F(u('birthday'), c.birthday),
      F(u('height'), c.height), F(u('constellation'), c.constellation), F(u('x.type'), c.blood && c.blood !== '—' ? c.blood : ''),
      F(u('school'), c.school), F(u('hobby'), c.hobby && c.hobby !== '？？？' ? c.hobby : ''),
      F(u('favoriteFood'), c.food && c.food !== '？？？' ? c.food : ''),
      ['#' + u('color'), c.color ? '<span class="color-dot" style="background:' + esc(c.color) + '"></span>' + esc(c.color) : ''],
      F('ID', 'character-' + onId),
    ],
    html: (c.catch ? '<div class="detail-quote">「' + esc(c.catch.replace(/^[「」]/g, '').replace(/[」]$/, '')) + '」</div>' : '')
      + (c.intro ? '<div class="detail-text">' + esc(c.intro) + '</div>' : '')
      + '<h3 class="detail-h3">' + esc(u('on.memberCard')) + ' (' + cards.length + ')</h3>' + grid(cards, 'oncard')
      + '<h3 class="detail-h3">' + esc(u('on.snap')) + ' (' + snaps.length + ')</h3>' + grid(snaps, 'onsnap'),
    src: 'ON1',
    footer: 'Our Notes 中文 Wiki · /characters/' + onId + ' · ' + u('x.rights'),
  });
}
/** Our Notes 乐曲详情：本地封面 + 试听 + 谱面与制作人员 */
function showOnSong(id) {
  const s = ON_SONG[id]; if (!s) return;
  const audio = ON.otoAudio?.[id];
  const cover = ON.media?.songs?.[id] || '';
  const slug = ON_BAND_SLUG[s.bandId];
  const diff = (s.difficulty || []).map(d => esc(d.level) + ' ' + (d.playLevel ?? '—') + ' <span class="muted">(' + (d.notes ?? '—') + ')</span>').join(' · ');
  openDetail({
    kicker: 'Our Notes · ' + u('cat.songs') + ' #' + id, title: s.title,
    sub: esc(s.band) + ' · ' + esc(s.cat), img: cover,
    player: audioBtn(audio, 'ON2', { key: 'onsong:' + id, title: s.title, sub: s.band + ' · ' + s.cat, cover, src: 'ON2', group: u('cat.onSongs') }) || '<span class="muted" style="font-size:.74rem">' + esc(u('x.noData')) + '</span>',
    fields: [
      [u('x.band'), slug ? bl(slug, 'sm', true) : esc(s.band)], F(u('x.category'), s.cat),
      F(u('x.length'), s.duration), F(u('x.published'), s.releaseDate || s.date),
      F(u('x.levels'), (s.difficulty || []).map(d => d.level + ' ' + d.playLevel).join(' / ')),
      F('Notes', s.notes), ['EASY / NORMAL / HARD / EXPERT', [s.levels.easy, s.levels.normal, s.levels.hard, s.levels.expert].join(' / ')],
      F(u('voiceActor'), s.staff?.vocal), F('Lyricist', s.staff?.lyricist), F('Composer', s.staff?.composer), F('Arranger', s.staff?.arranger),
      F('ID', String(id)),
    ],
    html: diff ? '<div class="detail-text">' + diff + '</div>' : '',
    src: 'ON1+ON2',
    footer: 'Our Notes Wiki · /songs/' + id + ' · OtoNote /global/zh-CN/music/music-' + id + '/',
  });
}
/** 成员卡 / 留影详情：卡面图直接展示（无需先点开列表再点图） */
function showOnArt(kind, id) {
  const isCard = kind === 'oncard';
  const x = (isCard ? ON_MEMBER : ON_SNAP)[id]; if (!x) return;
  const img = ON.media?.[isCard ? 'members' : 'snaps']?.[id] || '';
  const chars = String(x.characters || '').split(' / ').map(s => s.trim()).filter(Boolean);
  const related = Object.values(ON_CHAR).filter(c => chars.includes(c.name) || chars.includes(c.altName));
  openDetail({
    kicker: 'Our Notes · ' + (isCard ? u('on.memberCard') : u('on.snap')) + ' #' + id, title: x.title,
    sub: esc(x.characters), img,
    fields: [
      F(u('x.rarity'), x.rarity), F(u('x.attribute'), x.attr), F(u('on.power'), x.power ? Number(x.power).toLocaleString() : ''),
      F('ID', String(id)), F('Color', x.color),
    ],
    html: related.length ? '<h3 class="detail-h3">' + esc(u('nav.characters')) + '</h3><div class="thumb-grid">'
      + related.map(c => '<div class="thumb-item" data-act="detail" data-kind="onchar" data-id="' + c.id + '">'
        + thumb(ON.media?.characters?.[c.id]) + '<span>' + esc(c.name) + '</span></div>').join('') + '</div>' : '',
    src: 'ON1', footer: 'Our Notes Wiki · /' + (isCard ? 'members' : 'snaps') + '/' + id + ' · ' + u('x.rights'),
  });
}
/** Bestdori 歌曲详情：封面 + 试听（站内预览）+ 制作人员 + 五语名 */
function showSongDetail(id) {
  const s = (CAT.songs || []).find(x => x.id === Number(id)); if (!s) return;
  const m = SM.songs?.[id] || {};
  const slug = SLUG_OF_BD[s.bandId];
  const name = LANGS.map(l => L(s.title, l)).filter(Boolean);
  const uniqNames = [...new Set(name)];
  const diff = Object.entries(m.difficulty || {}).map(([k, v]) => ['EASY', 'NORMAL', 'HARD', 'EXPERT', 'SPECIAL'][Number(k)] + ' ' + (v.playLevel ?? '—') + ' <span class="muted">(' + (v.notes ?? '—') + ' notes)</span>').join(' · ');
  openDetail({
    kicker: 'Bestdori · ' + u('cat.songs') + ' #' + id, title: L(s.title),
    sub: esc(uniqNames.slice(1).join(' / ')), img: m.jacket || '',
    player: audioBtn(m.sound, 'BD4', { key: 'song:' + id, title: L(s.title), sub: slug ? bandZh(slug) : '', cover: m.jacket || '', src: 'BD4', group: u('cat.songs') }) || '<span class="muted" style="font-size:.74rem">' + esc(u('x.noData')) + '</span>',
    fields: [
      [u('x.band'), slug ? bl(slug, 'sm', true) : ''], F('Tag', s.tag),
      F(u('x.published'), fmtTs(s.at)), F(u('x.length'), s.length ? s.length.toFixed(1) + ' s' : ''), F('BPM', s.bpm),
      F(u('x.levels'), (s.levels || []).join(' / ')), F('Jacket', s.jacket), F('bgmId', m.bgmId), F('bgmFile', m.bgmFile),
      F(u('on.staff') + ' · Lyricist', L(m.lyricist)), F(u('on.staff') + ' · Composer', L(m.composer)), F(u('on.staff') + ' · Arranger', L(m.arranger)),
      F('How to get', L(m.howToGet)), F('Achievements', m.achievements), F('ID', '#' + id),
    ],
    html: (diff ? '<h3 class="detail-h3">' + esc(u('x.levels')) + '</h3><div class="detail-text">' + diff + '</div>' : '')
      + '<p class="muted" style="font-size:.7rem;margin-top:10px">' + esc(u('x.remote')) + ' · ' + esc(m.sound || '') + '</p>',
    src: 'BD2+BD4', footer: 'bestdori.com/api/songs/' + id + '.json · ' + u('x.rights'),
  });
}
/** 资料目录任意一行的详情（歌曲 / 活动 / 卡面 / 服装 / 卡池） */
function showCatDetail(tab, id) {
  const r = (CAT[tab] || []).find(x => x.id === Number(id)); if (!r) return;
  const title = L(r.title || r.name || r.prefix || r.description) || '#' + id;
  const slug = r.bandId ? SLUG_OF_BD[r.bandId] : (r.characterId ? SLUG_OF_BD[BD_CHAR[String(r.characterId)]?.bandId] : null);
  const character = r.characterId ? L(BD_CHAR[String(r.characterId)]?.name) : '';
  let img = '', player = '', html = '';
  if (tab === 'cards') img = bdCardUrl(r.res);
  if (tab === 'songs') { const m = SM.songs?.[id] || {}; img = m.jacket || ''; player = audioBtn(m.sound, 'BD4', { key: 'song:' + id, title, cover: img, src: 'BD4', group: u('cat.songs') }); }
  if (tab === 'events' || tab === 'gacha') {
    const list = (r.cards || []).slice(0, 8).map(cid => (CAT.cards || []).find(c => c.id === cid)).filter(Boolean);
    if (list.length) html = '<h3 class="detail-h3">' + esc(u('bd.cards')) + '</h3><div class="thumb-grid">'
      + list.map(c => '<div class="thumb-item" data-act="detail" data-kind="cat-cards" data-id="' + c.id + '">' + thumb(bdCardUrl(c.res)) + '<span>' + esc(L(c.prefix)) + '</span></div>').join('') + '</div>';
  }
  if (tab === 'cards' && r.res) {
    html = '<h3 class="detail-h3">' + esc(u('x.trimArt')) + '</h3><div class="art-pair">'
      + '<figure><img src="' + esc(bdCardUrl(r.res)) + '" alt="" loading="lazy"><figcaption>' + esc(u('x.normalArt')) + '</figcaption></figure>'
      + '<figure><img src="' + esc(bdTrimUrl(r.res)) + '" alt="" loading="lazy"><figcaption>' + esc(u('x.trimArt')) + '</figcaption></figure>'
      + '</div><p class="muted" style="font-size:.7rem;margin:0 24px 14px">' + esc(u('x.remote')) + ' · ' + esc(u('x.rights')) + '</p>';
  }
  openDetail({
    kicker: u(CAT_TABS[tab] || 'x.detailTitle') + ' #' + id, title,
    sub: esc(LANGS.map(l => L(r.title || r.name || r.prefix || r.description, l)).filter((v, i, a) => v && a.indexOf(v) === i).join(' / ')),
    img, player,
    fields: [
      [u('x.band'), slug ? bl(slug, 'sm', true) : ''], F(u('x.character'), character),
      F('ID', '#' + id), F(u('x.type'), r.type || r.tag), F(u('x.rarity'), r.rarity ? '★' + r.rarity : ''), F(u('x.attribute'), r.attribute),
      F(u('x.date'), fmtTs(r.at)), F(u('x.published'), fmtTs(r.at)), F(u('x.length'), r.length ? r.length.toFixed(1) + ' s' : ''),
      F('BPM', r.bpm), F(u('x.levels'), (r.levels || []).join(' / ')), F(u('x.asset'), r.asset || r.res || r.jacket),
      F(u('bd.cards'), (r.cards || []).length ? (r.cards || []).length : ''), F(u('x.source'), 'Bestdori API'),
    ],
    html, src: 'BD2' + (tab === 'songs' || tab === 'cards' ? '+BD4' : ''),
    footer: 'bestdori.com/api/' + ({ songs: 'songs', events: 'events', cards: 'cards', costumes: 'costumes', gacha: 'gacha' }[tab] || '') + '/… · ' + u('x.rights'),
  });
}
/** 年谱条目 / Live / 附属团体 / 来源的详情 */
function showTlDetail(id) {
  const e = C.worldEvents.concat(C.realEvents).find(x => x.id === id); if (!e) return;
  openDetail({
    kicker: t('timeline.title') + ' · ' + e.date, title: entryText(e),
    sub: '<span class="kind-tag" style="--kc:' + kindColor(e.kind) + '">' + esc(t('kind.' + e.kind) || e.kind) + '</span> '
      + (e.bands || []).map(s => bl(s, 'sm', true)).join(' '),
    fields: [F(u('x.date'), e.date), F(u('x.type'), t('kind.' + e.kind) || e.kind), F('ID', e.id), F(u('x.source'), e.src)],
    html: e.body ? '<div class="detail-text">' + injectBands(loc(e.body)) + '</div>' : '<div class="detail-text">' + injectBands(entryText(e)) + '</div>',
    src: e.src, footer: t('timeline.note'),
  });
}
function showLiveDetail(i) {
  const l = C.lives[i]; if (!l) return;
  openDetail({
    kicker: t('live.title') + ' · ' + l.date, title: l.title,
    sub: (l.band ? bl(l.band, 'sm', true) : '') + ' <span class="muted">' + esc(l.venue || '') + '</span>',
    img: l.thumb || '',
    fields: [F(u('x.date'), l.date), F(t('live.venue'), l.venue), F(u('x.band'), l.band ? bandZh(l.band) : ''),
      F('ID', l.id), F('Detail', l.detail || ''), F(u('x.source'), l.src)],
    html: '<p style="display:flex;gap:8px;flex-wrap:wrap">' + (l.href ? '<a class="btn" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(t('live.detail')) + ' ↗</a>' : '')
      + (l.official ? '<a class="btn ghost" href="' + esc(l.official) + '" target="_blank" rel="noopener">' + esc(u('x.link')) + ' ↗</a>' : '') + '</p>',
    src: l.src, footer: t('live.stats') + ' ' + C.lives.length + ' ' + t('live.records'),
  });
}
function showAffiliateDetail(i) {
  const a = C.affiliates[i]; if (!a) return;
  openDetail({ kicker: u('bd.affiliates'), title: a.name, fields: [F(u('x.note'), a.note), F(u('x.source'), a.src)], src: a.src, footer: u('x.rights') });
}
/** 乐队聚焦里「bandori.fans 来源行」与「其它分页表格行」的详情 */
function showBfSong(key) {
  const [slug, i] = String(key).split(':');
  const s = (C.songs || []).filter(x => x.band === slug)[Number(i)]; if (!s) return;
  openDetail({ kicker: 'bandori.fans · ' + u('cat.songs'), title: s.title,
    sub: slug ? bl(slug, 'sm', true) : '', fields: [F(u('x.date'), s.date), F(u('x.band'), slug ? bandZh(slug) : ''), F(u('x.source'), 'B1')],
    html: s.href ? '<p><a class="btn" href="' + esc(s.href) + '" target="_blank" rel="noopener">' + esc(u('x.link')) + ' ↗</a></p>' : '',
    src: 'B1', footer: 'bandori.fans · CC BY-NC-SA 4.0 · ' + u('x.rights') });
}
function showBandRow(key) {
  const [slug, tab, i] = String(key).split(':');
  const map = { lives: 'lives', releases: 'releases', news: 'news', setlists: 'setlists' };
  const r = (C[map[tab]] || []).filter(x => x.band === slug)[Number(i)]; if (!r) return;
  openDetail({ kicker: bandTabLabel(tab) + ' · ' + slug, title: r.title,
    sub: slug ? bl(slug, 'sm', true) : '',
    fields: [F(u('x.date'), r.date), F(u('x.band'), slug ? bandZh(slug) : ''), F(u('x.category'), tab), F(u('x.source'), 'B1')],
    html: r.href ? '<p><a class="btn" href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(u('x.link')) + ' ↗</a></p>' : '',
    src: 'B1', footer: 'bandori.fans · CC BY-NC-SA 4.0 · ' + u('x.rights') });
}
/** 统一分派：所有 data-act="detail" 的行都走这里 */
function showDetailFor(kind, id) {
  ACTIVE_DETAIL = { kind: String(kind), id: String(id) };
  switch (kind) {
    case 'song': return showSongDetail(id);
    case 'onchar': return showOnChar(Number(id));
    case 'onsong': return showOnSong(Number(id));
    case 'oncard': return showOnArt('oncard', Number(id));
    case 'onsnap': return showOnArt('onsnap', Number(id));
    case 'live': return showLiveDetail(Number(id));
    case 'tl': return showTlDetail(id);
    case 'affiliate': return showAffiliateDetail(Number(id));
    case 'bfsong': return showBfSong(id);
    case 'bandrow': return showBandRow(id);
    case 'band': return goto('#/band/' + id);
    default: if (String(kind).startsWith('cat-')) return showCatDetail(String(kind).slice(4), id);
  }
}

// ============================================================
// 乐队 / 乐队聚焦
// ============================================================
function viewBands() {
  let h = pageHead('02 / ' + u('x.band'), u('sec.bands'), u('lead.characters'), '12 BANDS');
  h += '<div class="subbar"><span class="mono muted" style="font-size:.7rem">' + esc(u('bd.bandNames')) + '</span><span class="count">' + C.bands.length + ' + ' + C.affiliates.length + ' ' + u('x.count') + '</span></div>';
  h += '<div class="grid3">' + C.bands.map(b => {
    const d = BD.bandNames[b.slug] || {};
    return '<div class="band-card" data-act="band" data-slug="' + b.slug + '"><div class="bar" style="background:' + b.color + '"></div>'
      + '<div class="logo-wrap">' + bl(b.slug).replace(/^<span class="bl"[^>]*>/, '').replace(/<\/span>$/, '') + '</div>'
      + '<div class="zh">' + esc(d[CKEY[state.lang]] || d.zh || b.name) + '</div>'
      + '<div class="ja">' + esc(d.ja || b.name) + '</div>'
      + '<div class="meta"><span class="pill">' + esc(b.game) + '</span><span class="pill">' + b.year + '</span><span class="pill">' + b.members.length + ' ' + t('band.members') + '</span></div>'
      + (d.note ? '<div class="muted" style="font-size:.68rem;margin-top:8px;line-height:1.5">' + esc(d.note) + '</div>' : '') + '</div>';
  }).join('') + '</div>';
  h += secTitle('02a', u('bd.bandNames'), u('x.note'));
  h += '<div class="table-wrap"><table class="data"><thead><tr><th>ID</th><th>' + u('x.band') + '</th><th>日本語</th><th>English</th><th>简体</th><th>繁體</th><th>한국어</th><th>' + u('x.note') + '</th></tr></thead><tbody>'
    + C.bands.map(b => { const d = BD.bandNames[b.slug] || {}; return '<tr class="clickable" data-act="detail" data-kind="band" data-id="' + esc(b.slug) + '" title="' + esc(u('x.detail')) + '"><td class="d">' + (d.bdId || '—') + '</td><td>' + bl(b.slug, 'sm', true) + '</td><td>' + esc(d.ja || '') + '</td><td>' + esc(d.en || '') + '</td><td>' + esc(d.zh || '') + '</td><td>' + esc(d.zht || '') + '</td><td>' + esc(d.ko || '') + '</td><td class="muted">' + esc(d.note || d.zhAlias || '') + '</td></tr>'; }).join('')
    + '</tbody></table></div>';
  h += secTitle('02b', u('bd.affiliates'), C.affiliates.length + ' ' + u('x.count'));
  h += '<div class="grid2">' + C.affiliates.map((a, i) => '<div class="card clickable" data-act="detail" data-kind="affiliate" data-id="' + i + '" title="' + esc(u('x.detail')) + '"><div style="font-weight:700">' + esc(a.name) + '</div><div class="muted" style="font-size:.78rem;margin-top:6px;line-height:1.7">' + esc(a.note) + '</div><div style="margin-top:8px">' + srcTag(a.src) + '</div></div>').join('') + '</div>';
  h += '<div class="note-strip">' + esc(t('band.note')) + ' · ' + esc(u('x.rights')) + '</div>';
  return h;
}
const BAND_TABS = ['members', 'songs', 'cards', 'lives', 'releases', 'news', 'setlists'];
/** 乐队分页文案：来自年譜字典 t()；新增的 cards 页来自附加字典 u() */
const bandTabLabel = k => k === 'cards' ? u('band.cards') : (t('band.' + k) || k);
function viewBand(slug) {
  const b = C_BAND[slug]; if (!b) return pageHead('404', u('x.noData'));
  const d = BD.bandNames[slug] || {}, bd = d.bdId ? BD_BAND[String(d.bdId)] : null;
  const members = b.members.map(id => C_MEMBER[id]).filter(Boolean);
  const bdMembers = bd ? (BD_BY_BAND[bd.id] || []) : [];
  const songs = CAT.songs.filter(s => s.bandId === bd?.id);
  const tl = C.realEvents.filter(e => (e.bands || []).includes(slug));
  const onBandId = ON_SLUG_BAND[slug], onB = onBandId ? ON_BAND[onBandId] : null;
  const onMembers = onBandId ? (ON.characters || []).filter(c => c.bandId === onBandId) : [];
  const onSongs = onBandId ? (ON.songs || []).filter(s => s.bandId === onBandId) : [];
  const onCards = onBandId ? (ON.members || []).filter(m => (onMembers.some(c => String(m.characters || '').includes(c.name)))) : [];
  const onSnaps = onBandId ? (ON.snaps || []).filter(s => onMembers.some(c => String(s.characters || '').includes(c.name))) : [];
  const groupArt = (SETTINGS.showGroupArt && onBandId) ? ON.media?.bands?.[onBandId] : '';
  let h = '<div class="band-hero">' + (groupArt ? '<div class="band-hero-art"><img src="' + esc(groupArt) + '" alt="' + esc(bandZh(slug)) + '" loading="lazy"></div>' : '')
    + '<div class="left"><div class="kicker mono" style="color:var(--accent);font-size:.68rem">03 / ' + esc(t('band.focus')) + '</div>'
    + '<div class="logo-big">' + bl(slug, 'xl').replace(/^<span class="bl xl"[^>]*>/, '').replace(/<\/span>$/, '') + '</div>'
    + '<h1>' + esc(d[CKEY[state.lang]] || d.zh || b.name) + '</h1>'
    + '<div class="tagline">' + esc(loc(b.tag)) + '</div>'
    + (onB?.desc ? '<div class="band-on-desc">' + esc(onB.desc) + '</div>' : '')
    + (d.note ? '<div class="muted" style="font-size:.74rem;margin-top:10px">' + esc(d.note) + '</div>' : '')
    + '<div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap"><span class="pill">' + esc(b.game) + '</span><span class="pill">' + esc(t('band.formed')) + ' ' + b.debut + '</span><span class="pill">' + esc(t('band.type')) + ': ' + esc(t('band.' + b.kind)) + '</span><span class="pill">API #' + (bd ? bd.id : '—') + '</span></div></div>'
    + '<div class="right"><dl class="kv"><dt>' + u('x.band') + '</dt><dd>' + bl(slug, 'sm') + '</dd>'
    + '<dt>日本語</dt><dd>' + esc(d.ja || '') + '</dd><dt>English</dt><dd>' + esc(d.en || '') + '</dd>'
    + '<dt>简体</dt><dd>' + esc(d.zh || '') + '</dd><dt>繁體</dt><dd>' + esc(d.zht || '') + '</dd><dt>한국어</dt><dd>' + esc(d.ko || '') + '</dd>'
    + '<dt>' + u('bd.stats') + '</dt><dd>' + (onB ? onMembers.length + ' ' + t('band.members') + ' · ' + onSongs.length + ' ' + u('cat.songs') + ' · ' + onCards.length + ' ' + u('on.memberCard') + ' · ' + onSnaps.length + ' ' + u('on.snap')
      : members.length + ' ' + t('band.members') + ' · ' + bdMembers.length + ' API / ' + songs.length + ' ' + u('cat.songs') + ' · ' + CAT.cards.filter(x => bdMembers.some(m => m.id === x.characterId)).length + ' ' + u('cat.cards')) + '</dd>'
    + (onB ? '<dt>' + esc(u('on.ourNotes')) + '</dt><dd>Our Notes Wiki /bands/' + onBandId + ' · ' + esc(onB.counts ? Object.entries(onB.counts).map(([k, v]) => k + ' ' + v).join(' / ') : '') + '</dd>' : '')
    + '<dt>' + u('x.rights') + '</dt><dd>' + esc(u('footerCopyright')) + '</dd></dl></div></div>';
  h += '<a class="btn ghost" href="#/bands">← ' + esc(t('band.back')) + '</a>';
  h += '<div class="subbar" style="margin-top:14px">' + BAND_TABS.map(k => '<button class="chip' + (state.bandTab === k ? ' active' : '') + '" data-act="band-tab2" data-tab="' + k + '">' + esc(bandTabLabel(k)) + '</button>').join('') + '</div>';
  const tab = state.bandTab;
  if (tab === 'members') {
    if (onB && onMembers.length) {
      h += '<div class="grid3">' + onMembers.map(c => {
        const art = ON.media?.charactersFull?.[c.id] || ON.media?.characters?.[c.id] || '';
        return '<div class="band-card clickable" data-act="char" data-id="n' + c.id + '"><div class="bar" style="background:' + esc(c.color || '#e94560') + '"></div>'
          + (art ? '<div class="band-art"><img src="' + esc(art) + '" alt="" loading="lazy"></div>' : '')
          + '<div class="zh" style="font-weight:700;font-size:.9rem">' + esc(c.name) + '</div>'
          + '<div class="ja">' + esc(c.altName || '') + '</div>'
          + '<div class="meta"><span class="pill">' + esc(c.part || '') + '</span><span class="pill">' + esc(c.birthday || '') + '</span>'
          + (c.cv ? '<span class="pill">CV ' + esc(c.cv) + '</span>' : '') + '</div></div>';
      }).join('') + '</div>' + '<div class="note-strip">' + esc(u('on.ourNotes')) + ' · ' + srcTag('ON1') + '</div>';
    } else {
    h += '<div class="grid3">' + members.map(m => {
      const cid = BD.memberToBd[m.id], c = cid ? BD_CHAR[String(cid)] : null;
      return '<div class="band-card" data-act="char" data-id="' + (cid || '') + '" data-member="' + m.id + '"><div class="bar" style="background:' + m.color + '"></div>'
        + (c?.portrait ? '<div style="height:150px;overflow:hidden;margin:-14px -14px 10px">' + portraitTag(c, '', 'style="width:100%;height:100%;object-fit:cover;object-position:top"') + '</div>' : '')
        + '<div style="font-weight:700;font-size:.9rem">' + esc(m.name[CKEY[state.lang]] || m.name.zh) + '</div>'
        + '<div class="ja">' + esc(m.name.en || '') + '</div>'
        + '<div class="meta"><span class="pill">' + esc(m.role) + '</span><span class="pill">' + esc(m.bd) + '</span>' + (m.cv ? '<span class="pill">CV ' + esc(m.cv) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>' + '<div class="note-strip">' + esc(t('band.note')) + '</div>';
    }
  } else if (tab === 'songs') {
    if (onB && onSongs.length) {
      h += '<div class="subbar"><span class="count">' + onSongs.length + ' ' + u('cat.onSongs') + '</span></div>';
      h += '<div class="table-wrap scroll"><table class="data"><thead><tr><th>' + u('bd.jacket') + '</th><th>' + u('cat.songs') + '</th><th>' + u('x.category') + '</th><th>EXPERT</th><th>' + u('x.length') + '</th><th>' + u('x.play') + '</th><th>' + u('x.source') + '</th></tr></thead><tbody>'
        + onSongs.map(s => '<tr class="clickable" data-act="detail" data-kind="onsong" data-id="' + s.id + '"><td>' + thumb(ON.media?.songs?.[s.id]) + '</td><td>' + esc(s.title) + '</td><td>' + esc(s.cat) + '</td><td class="d">' + esc(s.levels?.expert) + '</td><td class="d">' + esc(s.duration) + '</td><td>' + audioBtn(ON.otoAudio?.[s.id], 'ON2', { key: 'onsong:' + s.id, title: s.title, sub: s.band, cover: ON.media?.songs?.[s.id] || '', src: 'ON2', group: u('cat.onSongs') }) + '</td><td>' + srcTag('ON1+ON2') + '</td></tr>').join('')
        + '</tbody></table></div>';
    } else {
    const src = (C.songs || []).filter(x => x.band === slug);
    h += '<div class="subbar"><span class="count">' + songs.length + ' API · ' + src.length + ' bandori.fans</span></div>';
    h += '<div class="table-wrap scroll"><table class="data"><thead><tr><th>' + u('x.date') + '</th><th>' + u('cat.songs') + '</th><th>' + u('x.length') + '</th><th>BPM</th><th>' + u('x.levels') + '</th><th>' + u('x.source') + '</th></tr></thead><tbody>'
      + songs.slice().sort((a, b2) => (b2.at || 0) - (a.at || 0)).map(s => '<tr class="clickable" data-act="detail" data-kind="song" data-id="' + s.id + '" title="' + esc(u('x.detail')) + '"><td class="d">' + esc(fmtTs(s.at)) + '</td><td>' + esc(L(s.title)) + '<div class="muted" style="font-size:.7rem">' + esc(L(s.title, 'en')) + '</div></td><td class="d">' + (s.length ? s.length.toFixed(1) + 's' : '') + '</td><td class="d">' + (s.bpm || '') + '</td><td class="d">' + esc((s.levels || []).join('/')) + '</td><td>' + srcTag('BD2') + '</td></tr>').join('')
      + src.map((s, i) => '<tr class="clickable" data-act="detail" data-kind="bfsong" data-id="' + slug + ':' + i + '" title="' + esc(u('x.detail')) + '"><td class="d">' + esc(s.date) + '</td><td>' + esc(s.title) + '</td><td class="d">—</td><td class="d">—</td><td class="d">—</td><td>' + srcTag('B1') + '</td></tr>').join('')
      + '</tbody></table></div>';
    }
  } else if (tab === 'cards') {
    const list = [
      { key: 'members', label: u('on.memberCard'), arr: onCards, kind: 'oncard' },
      { key: 'snaps', label: u('on.snap'), arr: onSnaps, kind: 'onsnap' },
    ];
    if (onB) {
      h += list.map(g => '<h3 class="detail-h3">' + esc(g.label) + ' (' + g.arr.length + ')</h3><div class="thumb-grid">'
        + (g.arr.length ? g.arr.map(x => '<div class="thumb-item" data-act="detail" data-kind="' + g.kind + '" data-id="' + x.id + '">'
          + thumb(ON.media?.[g.key === 'members' ? 'members' : 'snaps']?.[x.id]) + '<span>' + esc(x.title) + '</span></div>').join('') : '<p class="muted">' + esc(u('x.noData')) + '</p>')
        + '</div>').join('') + '<div class="note-strip">' + esc(u('x.clickDetail')) + ' · ' + srcTag('ON1') + '</div>';
    } else {
      const cs = CAT.cards.filter(x => bdMembers.some(m => m.id === x.characterId)).slice(0, 60);
      h += '<div class="thumb-grid">' + cs.map(x => '<div class="thumb-item" data-act="detail" data-kind="cat-cards" data-id="' + x.id + '">'
        + thumb(bdCardUrl(x.res)) + '<span>' + esc(L(x.prefix)) + '</span></div>').join('') + '</div>'
        + '<div class="note-strip">' + esc(u('x.remote')) + ' · ' + srcTag('BD4') + '</div>';
    }
  } else {
    const key = { lives: 'lives', releases: 'releases', news: 'news', setlists: 'setlists' }[tab];
    const rows = (C[key] || []).filter(x => x.band === slug);
    h += '<div class="subbar"><span class="count">' + rows.length + ' ' + u('x.count') + '</span></div>';
    h += '<div class="table-wrap"><table class="data"><thead><tr><th>' + u('x.date') + '</th><th>' + u('x.type') + '</th><th>' + u('x.link') + '</th><th>' + u('x.source') + '</th></tr></thead><tbody>'
      + rows.map((r, i) => '<tr class="clickable" data-act="detail" data-kind="bandrow" data-id="' + slug + ':' + tab + ':' + i + '" title="' + esc(u('x.detail')) + '"><td class="d">' + esc(r.date) + '</td><td>' + esc(r.title) + '</td><td><a href="' + esc(r.href) + '" target="_blank" rel="noopener">↗</a></td><td>' + srcTag('B1') + '</td></tr>').join('') + '</tbody></table></div>';
  }
  h += secTitle('03a', t('band.timeline'), tl.length + ' ' + u('x.count'));
  h += '<div class="tl-list">' + tl.slice(-30).map(e => tlItem(e)).join('') + '</div>';
  return h;
}

// ============================================================
// 年表（考据附属）
// ============================================================
function tlItem(e) {
  const kc = kindColor(e.kind);
  const text = entryText(e);
  return '<article id="e-' + e.id + '" class="tl-item clickable" data-act="detail" data-kind="tl" data-id="' + esc(e.id) + '" title="' + esc(u('x.detail')) + '" style="--kc:' + kc + '"><span class="tl-date">' + esc(e.date) + '</span><div class="tl-body">'
    + '<div class="tl-text">' + injectBands(text) + (e.body ? '<div class="muted" style="font-size:.76rem;margin-top:7px;line-height:1.7">' + injectBands(loc(e.body)) + '</div>' : '') + '</div>'
    + '<div class="tl-foot"><span class="kind-tag" style="--kc:' + kc + '">' + esc(t('kind.' + e.kind) || e.kind) + '</span>'
    + (e.bands || []).map(s => bl(s, 'sm', true)).join(' ') + srcTag(e.src) + '</div></div></article>';
}
function tlFiltered(list) {
  const q = state.tlQuery.trim().toLowerCase();
  return list.filter(e => (state.tlKind === 'all' || e.kind === state.tlKind)
    && (state.tlBand === 'all' || (e.bands || []).includes(state.tlBand))
    && (!q || (entryText(e) + ' ' + (e.body ? loc(e.body) : '') + ' ' + e.date).toLowerCase().includes(q)));
}
// ============================================================
// 双线年表可视化：纯 SVG 年份轴 + 世界观 / 现实双泳道（不改任何生成数据）
// ============================================================
const VIZ_W = 1200, VIZ_H = 260, VIZ_X0 = 76, VIZ_X1 = VIZ_W - 36;
const vizYearOf = e => { const m = String(e.date || '').match(/(\d{4})/); return m ? Number(m[1]) : null; };
function vizClusters(list) {
  const map = new Map(); let undated = 0;
  list.forEach(e => { const y = vizYearOf(e); if (y == null) { undated++; return; } if (!map.has(y)) map.set(y, []); map.get(y).push(e); });
  return { years: [...map.entries()].sort((a, b) => a[0] - b[0]), undated };
}
function applyVizViewBox() {
  const s = $('#vizSvg'); if (!s) return;
  const w = VIZ_W / state.vizScale;
  state.vizOffset = Math.max(0, Math.min(VIZ_W - w, state.vizOffset));
  s.setAttribute('viewBox', state.vizOffset + ' 0 ' + w + ' ' + VIZ_H);
}
function bindViz() {
  const s = $('#vizSvg'); if (!s) return;
  applyVizViewBox();
  let drag = null;
  s.addEventListener('pointerdown', ev => {
    if (ev.target.closest('[data-act]')) return;
    drag = { x: ev.clientX, o: state.vizOffset }; s.setPointerCapture(ev.pointerId); s.classList.add('dragging');
  });
  s.addEventListener('pointermove', ev => {
    if (!drag) return;
    const r = s.getBoundingClientRect(), px = r.width / (VIZ_W / state.vizScale);
    state.vizOffset = drag.o - (ev.clientX - drag.x) / px; applyVizViewBox();
  });
  const end = () => { drag = null; s.classList.remove('dragging'); };
  s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
}
function vizSection() {
  const w = vizClusters(tlFiltered(C.worldEvents)), r = vizClusters(tlFiltered(C.realEvents));
  const all = w.years.concat(r.years);
  if (!all.length) return '<div class="card muted">' + esc(u('viz.empty')) + '</div>';
  const minY = Math.min(...all.map(x => x[0])), maxY = Math.max(...all.map(x => x[0])), span = Math.max(1, maxY - minY);
  const X = y => VIZ_X0 + (y - minY) / span * (VIZ_X1 - VIZ_X0);
  const step = span > 24 ? 5 : span > 12 ? 2 : 1;
  let h = '<div class="viz-toolbar">'
    + '<span class="viz-hint">' + esc(u('viz.hint')) + '</span>'
    + '<button class="btn ghost" data-act="viz-zoom" data-v="in" title="' + esc(u('viz.zoomIn')) + '">＋</button>'
    + '<button class="btn ghost" data-act="viz-zoom" data-v="out" title="' + esc(u('viz.zoomOut')) + '">－</button>'
    + '<button class="btn ghost" data-act="viz-zoom" data-v="fit">' + esc(u('viz.fit')) + '</button>'
    + '<span class="count">' + (w.years.length + r.years.length) + ' ' + u('viz.year') + '</span></div>';
  let g = '';
  for (let y = minY - (minY % step); y <= maxY; y += step) {
    if (y < minY || y > maxY) continue;
    g += '<line class="viz-grid" x1="' + X(y) + '" y1="26" x2="' + X(y) + '" y2="232"/>'
      + '<text class="viz-tick" x="' + X(y) + '" y="248" text-anchor="middle">' + y + '</text>';
  }
  const lane = (data, y, label, name) => {
    let s = '<text class="viz-lane-label" x="10" y="' + (y - 18) + '">' + esc(label) + '</text>'
      + '<line class="viz-axis" x1="' + VIZ_X0 + '" y1="' + y + '" x2="' + VIZ_X1 + '" y2="' + y + '"/>';
    data.years.forEach(([yr, arr]) => {
      const hit = state.tlBand === 'all' || arr.some(e => (e.bands || []).includes(state.tlBand));
      const cls = 'viz-node' + (hit ? ' hit' : ' dim') + (state.tlMode !== 'compare' && state.tlMode !== name ? ' faded' : '');
      const act = arr.length === 1 ? 'viz-node' : 'viz-year';
      const attrs = arr.length === 1 ? 'data-id="' + esc(arr[0].id) + '"' : 'data-year="' + yr + '" data-lane="' + name + '"';
      const rad = 5 + Math.min(9, Math.sqrt(arr.length) * 2.4);
      s += '<g class="' + cls + '" data-act="' + act + '" ' + attrs + '>'
        + '<circle class="viz-dot" cx="' + X(yr) + '" cy="' + y + '" r="' + rad.toFixed(1) + '" style="fill:' + kindColor(arr[0].kind) + '"/>'
        + (arr.length > 1 ? '<text class="viz-n" x="' + X(yr) + '" y="' + (y + 3.5) + '" text-anchor="middle">' + arr.length + '</text>' : '')
        + '<title>' + yr + ' · ' + arr.length + ' ' + esc(u('viz.cluster')) + ' · ' + esc(entryText(arr[0]).slice(0, 60)) + '</title></g>';
    });
    if (data.undated) s += '<g class="viz-node dim" data-act="viz-year" data-year="none" data-lane="' + name + '">'
      + '<rect class="viz-undated" x="' + (VIZ_X1 - 54) + '" y="' + (y - 12) + '" width="52" height="24" rx="4"/>'
      + '<text class="viz-n" x="' + (VIZ_X1 - 28) + '" y="' + (y + 4) + '" text-anchor="middle">' + data.undated + '</text>'
      + '<title>' + esc(u('viz.undated')) + '</title></g>';
    return s;
  };
  g += lane(w, 92, u('viz.world'), 'world') + lane(r, 190, u('viz.real'), 'real');
  h += '<div class="viz-wrap"><svg id="vizSvg" class="viz-svg" viewBox="0 0 ' + VIZ_W + ' ' + VIZ_H + '" role="img" aria-label="' + esc(u('viz.hint')) + '">' + g + '</svg></div>';
  if (state.vizSel) {
    const src = state.vizSel.lane === 'world' ? w : r;
    const arr = state.vizSel.year === 'none'
      ? (state.vizSel.lane === 'world' ? C.worldEvents : C.realEvents).filter(e => vizYearOf(e) === null)
      : (src.years.find(x => String(x[0]) === String(state.vizSel.year)) || [[], []])[1];
    h += '<div class="viz-panel"><div class="viz-panel-head"><b>' + (state.vizSel.year === 'none' ? esc(u('viz.undated')) : esc(state.vizSel.year)) + ' · ' + esc(u('viz.pick')) + ' (' + arr.length + ')</b>'
      + '<button class="btn ghost" data-act="viz-close">' + esc(u('viz.close')) + '</button></div>'
      + '<div class="tl-list">' + arr.map(tlItem).join('') + '</div></div>';
  }
  h += '<div class="note-strip">' + esc(u('viz.note')) + '</div>';
  setTimeout(bindViz, 0);
  return h;
}
function viewTimeline() {
  const mode = state.tlMode;
  let h = pageHead('04 / ' + u('sec.timeline'), t('timeline.title') + ' · ' + t('switch.' + mode), t('switch.hint'), 'CiRCLE 年譜');
  h += '<div class="subbar">'
    + ['world', 'real', 'compare'].map(k => '<button class="chip' + (mode === k ? ' active' : '') + '" data-act="tl-mode" data-mode="' + k + '">' + esc(t('switch.' + k)) + '</button>').join('')
    + '<button class="chip viz-chip' + (state.tlViz ? ' active' : '') + '" data-act="tl-viz">◈ ' + esc(u('viz.toggle')) + '</button>'
    + '<input class="field" data-act="tl-query" placeholder="' + esc(t('timeline.search')) + '" value="' + esc(state.tlQuery) + '">'
    + '<select class="field" data-act="tl-kind"><option value="all">' + esc(t('ctl.all')) + '</option>' + KINDS.map(k => '<option value="' + k + '"' + (state.tlKind === k ? ' selected' : '') + '>' + esc(t('kind.' + k)) + '</option>').join('') + '</select>'
    + '<select class="field" data-act="tl-band"><option value="all">' + esc(t('ctl.all')) + '</option>' + C.bands.map(b => '<option value="' + b.slug + '"' + (state.tlBand === b.slug ? ' selected' : '') + '>' + esc(bandZh(b.slug)) + '</option>').join('') + '</select>'
    + '<button class="btn ghost" data-act="tl-clear">' + esc(t('ctl.clear')) + '</button>'
    + '<button class="btn ghost" data-act="random">' + esc(t('ctl.random')) + '</button>'
    + '<span class="count" id="tlCount"></span></div>';
  if (state.tlViz) {
    const n = tlFiltered(C.worldEvents).length + tlFiltered(C.realEvents).length;
    setTimeout(() => { const el = $('#tlCount'); if (el) el.textContent = n + ' ' + u('x.count'); }, 0);
    return h + vizSection() + '<div class="note-strip">' + esc(t('timeline.note')) + ' · ' + esc(u('x.source')) + ': ' + srcTag('Z1+M1') + '</div>';
  }
  if (mode === 'compare') {
    const w = tlFiltered(C.worldEvents), r = tlFiltered(C.realEvents);
    h += '<div class="compare-grid"><div class="compare-col"><h3>' + esc(t('switch.world')) + ' · ' + w.length + '</h3><div class="tl-list">' + w.slice(0, state.tlAll ? 999 : 60).map(tlItem).join('') + '</div></div>'
      + '<div class="compare-col"><h3>' + esc(t('switch.real')) + ' · ' + r.length + '</h3><div class="tl-list">' + r.slice(0, state.tlAll ? 999 : 60).map(tlItem).join('') + '</div></div></div>';
    setTimeout(() => { const el = $('#tlCount'); if (el) el.textContent = (w.length + r.length) + ' ' + u('x.count'); }, 0);
  } else {
    const list = tlFiltered(mode === 'world' ? C.worldEvents : C.realEvents);
    const shown = state.tlAll ? list : list.slice(0, 80);
    h += '<div class="tl-list">' + shown.map(tlItem).join('') + '</div>';
    if (!shown.length) h += '<div class="card muted">' + esc(t('timeline.empty')) + '</div>';
    if (list.length > shown.length) h += '<div style="margin:16px 0"><button class="btn" data-act="tl-more">' + esc(t('timeline.more')) + ' (' + list.length + ')</button></div>';
    setTimeout(() => { const el = $('#tlCount'); if (el) el.textContent = list.length + ' ' + u('x.count'); }, 0);
  }
  h += '<div class="note-strip">' + esc(t('timeline.note')) + ' · ' + esc(u('x.source')) + ': ' + srcTag('Z1+M1') + '</div>';
  return h;
}

// ============================================================
// 生日与倒计时
// ============================================================
function daysToBd(p, base) {
  const [m, d] = p.bd.split('-').map(Number), y = base.getFullYear();
  let x = new Date(y, m - 1, d); if (x < base) x = new Date(y + 1, m - 1, d);
  return Math.round((x - base) / 86400000);
}
function prevBd(p, base) {
  const [m, d] = p.bd.split('-').map(Number), y = base.getFullYear();
  let x = new Date(y, m - 1, d); if (x > base) x = new Date(y - 1, m - 1, d);
  return Math.round((base - x) / 86400000);
}
function birthOrder() { return PEOPLE.slice().sort((a, b) => a.bd.localeCompare(b.bd)); }
function birthData() {
  const order = birthOrder(), base = today(), md = mdOf(base);
  if (state.birthCursor === null) { let i = order.findIndex(p => p.bd >= md); if (i < 0) i = order.length; state.birthCursor = (i - 1 + order.length) % order.length; }
  const cur = order[Math.abs(state.birthCursor) % order.length];
  const next = order[(state.birthCursor + 1) % order.length];
  return { cur, next, order, passed: prevBd(cur, base), days: daysToBd(next, base) };
}
function personImgTag(p) { const id = BD.memberToBd[p.id]; return id ? portraitTag(BD_CHAR[String(id)], '') : ''; }
function viewBirthday() {
  const { cur, next, order, passed, days } = birthData();
  const pic = personImgTag(cur), bd = cur.band === 'sumimi' ? null : bl(cur.band, 'sm', true);
  let h = pageHead('05 / ' + u('sec.birthday'), t('birth.title'), t('birth.lead'), u('bd.updated'));
  const ph = '<div class="ph" style="flex-direction:column;gap:14px">' + (bd || '<span class="pill">sumimi</span>') + '<div style="font-family:var(--serif);font-size:2.4rem;color:' + cur.color + '">' + esc((cur.name[CKEY[state.lang]] || cur.name.zh || '?').slice(0, 1)) + '</div><span>' + esc(u('bd.noPortrait')) + '</span></div>';
  h += '<div class="birth-hero"><div class="pic">' + (pic || ph) + '</div>'
    + '<div class="body"><div class="kicker mono" style="color:var(--accent);font-size:.68rem">' + esc(t('birth.kicker')) + ' · ' + esc(iso(today())) + '</div>'
    + '<div class="name">' + esc(cur.name[CKEY[state.lang]] || cur.name.zh) + '</div>'
    + '<div class="sub">' + esc(cur.name.en) + ' · ' + esc(cur.bd) + (cur.by ? ' · ' + cur.by : '') + '</div>'
    + '<div style="margin-top:8px">' + (bd || '<span class="pill">sumimi</span>') + ' <span class="pill">' + esc(cur.role) + '</span>' + (cur.cv ? '<span class="pill">CV ' + esc(cur.cv) + '</span>' : '') + '</div>'
    + '<div class="cd" id="countdown"></div>'
    + '<div class="muted" style="font-size:.76rem">' + esc(t('birth.countdown')) + ' → ' + esc(next.name[CKEY[state.lang]] || next.name.zh) + ' (' + esc(next.bd) + ')</div>'
    + '<div class="birth-facts"><div><span>' + esc(t('birth.passed')) + '</span><b>' + passed + ' ' + esc(t('birth.days')) + '</b></div>'
    + '<div><span>' + esc(t('birth.worldYear')) + '</span><b>' + (cur.by ? esc(cur.by) : esc(t('birth.unknownYear'))) + '</b></div>'
    + '<div><span>' + esc(t('birth.role')) + '</span><b>' + esc(cur.role) + '</b></div>'
    + '<div><span>' + esc(t('birth.cv')) + '</span><b>' + esc(cur.cv || '—') + '</b></div>'
    + '<div><span>' + esc(u('x.source')) + '</span><b>' + esc(cur.src || '') + '</b></div></div>'
    + '<div style="margin-top:14px;display:flex;gap:8px"><button class="btn" data-act="bd-prev">← ' + esc(t('birth.previous')) + '</button><button class="btn" data-act="bd-next">' + esc(t('birth.next')) + ' →</button><button class="btn ghost" data-act="bd-today">' + esc(t('ctl.today')) + '</button></div>'
    + '</div></div>';
  h += secTitle('05a', t('birth.calendar'), order.length + ' ' + u('x.count'));
  const months = {};
  order.forEach(p => (months[p.bd.slice(0, 2)] = months[p.bd.slice(0, 2)] || []).push(p));
  h += '<div class="cal">' + Object.entries(months).sort().map(([m, ps]) => '<div class="cal-m"><h4>' + Number(m) + ' / ' + esc(m) + '</h4>'
    + ps.map(p => '<div class="bd-row' + (p.bd === mdOf(today()) ? ' today' : '') + '" data-act="person" data-id="' + p.id + '"><span class="dot" style="background:' + p.color + '"></span><span class="d">' + esc(p.bd.slice(3)) + '</span><span>' + esc(p.name[CKEY[state.lang]] || p.name.zh) + '</span></div>').join('') + '</div>').join('') + '</div>';
  h += '<div class="note-strip">' + esc(t('birth.lead')) + ' · ' + esc(u('x.source')) + ': ' + srcTag('Z1+F1+B1') + '</div>';
  return h;
}
function tickCountdown() {
  const el = $('#countdown'); if (!el) return;
  const { order } = birthData(), next = order[(state.birthCursor + 1) % order.length];
  const [m, d] = next.bd.split('-').map(Number), y = today().getFullYear();
  let target = new Date(y, m - 1, d); if (target < today()) target = new Date(y + 1, m - 1, d);
  let s = Math.max(0, Math.floor((target - new Date()) / 1000));
  const dd = Math.floor(s / 86400); s -= dd * 86400; const hh = Math.floor(s / 3600); s -= hh * 3600; const mm = Math.floor(s / 60); const ss = s - mm * 60;
  el.innerHTML = [[dd, t('birth.days')], [hh, t('birth.hours')], [mm, t('birth.minutes')], [ss, t('birth.seconds')]].map(([v, k]) => '<div><b>' + String(v).padStart(2, '0') + '</b><span>' + esc(k) + '</span></div>').join('');
  clearInterval(tickCountdown._t); tickCountdown._t = setTimeout(tickCountdown, 1000);
}
function showPerson(id) {
  const p = C_MEMBER[id]; if (!p) return;
  const bdId = BD.memberToBd[id];
  if (bdId) { showChar(bdId); return; }
  const pic = personImgTag(p);
  $('#modalInner').innerHTML = '<button class="modal-close" data-act="close-modal">&times;</button><div class="modal-header"><div class="portrait-wrap">' + pic + '</div><div class="info-wrap"><h2>' + esc(p.name[CKEY[state.lang]] || p.name.zh) + '</h2><div class="sub">' + esc(p.name.en) + '</div><table class="profile-table">'
    + '<tr><td>' + t('birth.age') + '</td><td>' + esc(p.bd) + '</td></tr><tr><td>' + t('birth.role') + '</td><td>' + esc(p.role) + '</td></tr><tr><td>' + t('birth.cv') + '</td><td>' + esc(p.cv || '—') + '</td></tr><tr><td>' + u('x.band') + '</td><td>' + (p.band === 'sumimi' ? 'sumimi' : bl(p.band, 'sm', true)) + '</td></tr></table></div></div>'
    + '<div class="modal-footer"><p>' + esc(u('x.source')) + ': ' + esc(p.src) + ' · ' + esc(u('x.rights')) + '</p></div>';
  $('#modal').classList.add('active'); document.body.style.overflow = 'hidden';
  applyPortraitSet();
}

// ============================================================
// Live 档案
// ============================================================
function viewLives() {
  const f = C.featuredLive, q = state.liveQuery.trim().toLowerCase();
  const rows = C.lives.filter(l => (state.liveFilter === 'all' || (state.liveFilter === 'detail' ? l.detail : !l.detail))
    && (!q || (l.title + ' ' + l.venue + ' ' + l.date + ' ' + (l.band || '')).toLowerCase().includes(q)));
  let h = pageHead('06 / ' + u('sec.lives'), t('live.title'), t('live.lead'), C.lives.length + ' LIVES');
  h += '<div class="band-hero"><div class="left"><div class="kicker mono" style="color:var(--accent);font-size:.68rem">' + esc(t('live.featured')) + '</div><h1 style="font-size:1.35rem;margin:8px 0">' + esc(f.title) + '</h1>'
    + '<dl class="kv"><dt>' + u('x.date') + '</dt><dd>' + esc(f.date) + '</dd><dt>' + t('live.open') + '</dt><dd>' + esc(f.open) + '</dd><dt>' + t('live.start') + '</dt><dd>' + esc(f.start) + '</dd>'
    + '<dt>' + t('live.venue') + '</dt><dd>' + esc(f.venue) + '</dd><dt>' + t('live.address') + '</dt><dd>' + esc(f.address) + '</dd>'
    + '<dt>' + t('live.setlist') + '</dt><dd>' + esc(f.setlist) + '</dd><dt>' + t('live.source') + '</dt><dd>' + srcTag(f.src) + '</dd></dl>'
    + '<div style="margin-top:12px"><a class="btn" href="' + esc(f.href) + '" target="_blank" rel="noopener">' + esc(t('live.detail')) + ' ↗</a></div></div>'
    + '<div class="right"><h3>' + esc(t('live.note')) + '</h3><p class="muted" style="font-size:.8rem;line-height:1.8;margin-top:8px">' + esc(f.note) + '</p>'
    + '<h3 style="margin-top:16px">' + esc(u('x.note')) + '</h3><p class="muted" style="font-size:.78rem;margin-top:6px">' + esc(f.news.join(' / ')) + '</p>'
    + '<p class="muted" style="font-size:.78rem">' + esc(f.ticket.join(' / ')) + '</p><div style="margin-top:12px">' + bl('ikka-dumb-rock', 'sm', true) + '</div></div></div>';
  h += '<div class="subbar"><input class="field" data-act="live-query" placeholder="' + esc(t('live.search')) + '" value="' + esc(state.liveQuery) + '">'
    + [['all', t('live.all')], ['detail', t('live.detail')], ['simple', u('x.more')]].map(([k, v]) => '<button class="chip' + (state.liveFilter === k ? ' active' : '') + '" data-act="live-filter" data-v="' + k + '">' + esc(v) + '</button>').join('')
    + '<span class="count">' + rows.length + ' / ' + C.lives.length + ' ' + u('x.count') + '</span></div>';
  h += '<div class="table-wrap scroll"><table class="data"><thead><tr><th>' + u('x.date') + '</th><th>' + u('x.type') + '</th><th>' + u('x.band') + '</th><th>' + t('live.venue') + '</th><th>' + u('x.source') + '</th></tr></thead><tbody>'
    + rows.map(l => '<tr class="clickable" data-act="detail" data-kind="live" data-id="' + C.lives.indexOf(l) + '" title="' + esc(u('x.detail')) + '"><td class="d">' + esc(l.date) + '</td><td>' + hi(l.title, q) + (l.href ? ' <a href="' + esc(l.href) + '" target="_blank" rel="noopener">↗</a>' : '') + '</td><td>' + (l.band ? bl(l.band, 'sm', true) : '') + '</td><td>' + hi(l.venue || '', q) + '</td><td>' + srcTag(l.src) + '</td></tr>').join('')
    + '</tbody></table></div>';
  h += '<div class="note-strip">' + esc(t('live.stats')) + ' ' + C.lives.length + ' ' + t('live.records') + ' · ' + esc(u('x.rights')) + '</div>';
  return h;
}

// ============================================================
// 资料目录（全文匹配）
// ============================================================
const CAT_TABS = { songs: 'cat.songs', events: 'cat.events', cards: 'cat.cards', costumes: 'cat.costumes', gacha: 'cat.gacha',
  onsongs: 'cat.onSongs', oncards: 'cat.onCards', onsnaps: 'cat.onSnaps' };
const ON_CAT = { onsongs: () => ON.songs || [], oncards: () => ON.members || [], onsnaps: () => ON.snaps || [] };
const catList = tab => ON_CAT[tab] ? ON_CAT[tab]() : (CAT[tab] || []);
function catRows(tab) {
  const q = state.catQuery.trim().toLowerCase();
  let rows = catList(tab);
  if (state.catBand !== 'all') {
    const slug = state.catBand;
    if (tab === 'songs') { const id = BD.bandNames[slug]?.bdId; if (id) rows = rows.filter(r => r.bandId === id); }
    else if (tab === 'onsongs') rows = rows.filter(r => ON_BAND_SLUG[r.bandId] === slug);
    else if (tab === 'oncards' || tab === 'onsnaps') {
      const names = (ON.characters || []).filter(c => ON_BAND_SLUG[c.bandId] === slug).map(c => c.name);
      rows = rows.filter(r => names.some(n => String(r.characters || '').includes(n)));
    }
  }
  if (q) rows = rows.filter(r => catHay(r, tab).includes(q));
  return rows;
}
function catHay(r, tab) {
  const parts = [r.title, r.name, r.prefix, r.description, r.tag, r.type, r.attribute, r.asset, r.res, r.id, fmtTs(r.at),
    r.band, r.bandId, r.cat, r.rarity, r.attr, r.characters, r.duration, r.date, r.releaseDate,
    r.staff ? Object.values(r.staff) : null,
    r.bandId ? (BD.bandNames[SLUG_OF_BD[r.bandId]]?.zh || (ON_BAND[r.bandId]?.name)) : '',
    r.characterId ? L(BD_CHAR[String(r.characterId)]?.name) : ''];
  return parts.flatMap(x => Array.isArray(x) ? x : (x && typeof x === 'object' ? Object.values(x) : [x])).filter(Boolean).join(' ').toLowerCase();
}
/** 目录行的缩略图 / 试听 / 备注 / 关联名签 */
function catExtras(r, tab) {
  let img = '', play = '', who = '', note = '', kind = 'cat-' + tab, date = fmtTs(r.at);
  if (tab === 'songs') {
    const m = SM.songs?.[r.id] || {};
    img = m.jacket || ''; play = audioBtn(m.sound, 'BD4', { key: 'song:' + r.id, title: L(r.title), sub: (r.length ? r.length.toFixed(1) + 's' : ''), cover: img, src: 'BD4', group: u('cat.songs') }); kind = 'song';
    note = (r.length ? r.length.toFixed(1) + 's' : '') + ' · BPM ' + (r.bpm || '—') + ' · ' + (r.levels || []).join('/');
    const slug = SLUG_OF_BD[r.bandId]; who = slug ? bl(slug, 'sm', true) : '';
  } else if (tab === 'events' || tab === 'cards' || tab === 'costumes' || tab === 'gacha') {
    if (tab === 'cards') img = bdCardUrl(r.res);
    const slug = r.bandId ? SLUG_OF_BD[r.bandId] : (r.characterId ? SLUG_OF_BD[BD_CHAR[String(r.characterId)]?.bandId] : null);
    who = slug ? bl(slug, 'sm', true) : (r.characterId ? esc(L(BD_CHAR[String(r.characterId)]?.name)) : '');
    if (tab === 'events') note = r.type + ' · ' + (r.cards || []).length + ' ' + u('cat.cards');
    else if (tab === 'cards') note = '★' + r.rarity + ' · ' + r.attribute + (r.res ? ' · ' + r.res : '');
    else if (tab === 'costumes') note = r.asset || '';
    else note = r.type + ' · ' + (r.cards || []).length + ' ' + u('cat.cards');
  } else {
    date = r.date || r.releaseDate || '';
    if (tab === 'onsongs') {
      img = ON.media?.songs?.[r.id] || ''; play = audioBtn(ON.otoAudio?.[r.id], 'ON2', { key: 'onsong:' + r.id, title: r.title, sub: r.band, cover: img, src: 'ON2', group: u('cat.onSongs') }); kind = 'onsong';
      note = [r.cat, r.duration, 'EX ' + r.levels?.expert].filter(Boolean).join(' · ');
      const slug = ON_BAND_SLUG[r.bandId]; who = slug ? bl(slug, 'sm', true) : esc(r.band);
    } else if (tab === 'oncards' || tab === 'onsnaps') {
      img = ON.media?.[tab === 'oncards' ? 'members' : 'snaps']?.[r.id] || '';
      kind = tab === 'oncards' ? 'oncard' : 'onsnap';
      note = [r.rarity, r.attr, r.power ? Number(r.power).toLocaleString() : ''].filter(Boolean).join(' · ');
      who = esc(String(r.characters || '').split(' / ')[0] || '');
    }
  }
  return { img, play, who, note, kind, date };
}
function viewCatalog() {
  const tab = state.catTab, rows = catRows(tab), lim = state.catLimit, q = state.catQuery.trim();
  const ON_TAB = !!ON_CAT[tab];
  let h = pageHead('07 / ' + u('sec.catalog'), u('sec.catalog'), u('lead.catalog'), 'FULL TEXT');
  h += '<div class="subbar">' + Object.entries(CAT_TABS).map(([k, v]) => '<button class="chip' + (tab === k ? ' active' : '') + '" data-act="cat-tab" data-tab="' + k + '">' + esc(u(v)) + '<span class="n">' + catList(k).length + '</span></button>').join('')
    + '<input class="field" data-act="cat-query" placeholder="' + esc(u('x.searchHere')) + '" value="' + esc(state.catQuery) + '">'
    + (['songs', 'onsongs', 'oncards', 'onsnaps'].includes(tab) ? '<select class="field" data-act="cat-band"><option value="all">' + esc(u('x.all')) + '</option>' + C.bands.map(b => '<option value="' + b.slug + '"' + (state.catBand === b.slug ? ' selected' : '') + '>' + esc(bandZh(b.slug)) + '</option>').join('') + '</select>' : '')
    + '<button class="btn ghost" data-act="cat-clear">' + esc(u('x.reset')) + '</button>'
    + '<span class="count">' + rows.length + ' ' + u('x.count') + '</span></div>';
  h += '<div class="hint-strip">' + esc(u('x.clickDetail')) + ' · ' + esc(u('x.audioNote')) + '</div>';
  if (!rows.length) { h += '<div class="card muted">' + esc(u('x.empty')) + '</div>'; return h; }
  const shown = rows.slice(0, lim);
  h += '<div class="table-wrap scroll"><table class="data cat-table"><thead><tr><th>ID</th><th>' + u('bd.jacket') + '</th><th>' + u('x.type') + '</th><th>' + u('x.band') + ' / ' + u('x.character') + '</th><th>' + u('x.date') + '</th><th>' + u('x.note') + '</th></tr></thead><tbody>';
  shown.forEach(r => {
    const x = catExtras(r, tab);
    const title = tab === 'songs' ? L(r.title) : tab === 'events' || tab === 'gacha' ? L(r.name)
      : tab === 'cards' ? L(r.prefix) : tab === 'costumes' ? L(r.description) : r.title;
    h += '<tr class="clickable" data-act="detail" data-kind="' + x.kind + '" data-id="' + esc(r.id) + '" title="' + esc(u('x.detail')) + '">'
      + '<td class="d">#' + r.id + '</td>'
      + '<td class="cat-img-cell">' + thumb(x.img) + '</td>'
      + '<td>' + hi(title, q) + (x.play ? '<div class="row-play">' + x.play + '</div>' : '') + '</td>'
      + '<td>' + x.who + '</td><td class="d">' + esc(x.date) + '</td><td class="muted" style="font-size:.72rem">' + esc(x.note) + '</td></tr>';
  });
  h += '</tbody></table></div>';
  if (rows.length > lim) h += '<div style="margin:14px 0"><button class="btn" data-act="cat-more">' + esc(u('x.showAll')) + ' (' + rows.length + ')</button></div>';
  h += '<div class="note-strip">' + esc(u('x.source')) + ': ' + srcTag(ON_TAB ? 'ON1+ON2' : 'BD2+BD4') + ' · ' + esc(BD.meta.sources.copyright) + ' · ' + esc(u('x.rights')) + '</div>';
  return h;
}

// ============================================================
// 资料来源（分类查看 + 搜索 + 折叠）
// ============================================================
function srcCatLabel(c) { const o = EX.sourceCategories.find(x => x.id === c); return o ? (o[CKEY[state.lang]] || o.zh || o.en) : c; }
function sourceCard(s, q) {
  const open = state.srcOpen.has(s.id);
  return '<div class="src-card' + (open ? ' open' : '') + '" id="src-' + esc(s.id) + '"><div class="src-hd" data-act="src-toggle" data-id="' + esc(s.id) + '">'
    + '<span class="id">' + esc(s.id) + '</span><span class="ttl">' + hi(s.title, q) + '</span>'
    + '<span class="kind">' + esc(s.kind || '') + '</span><span class="pill">' + esc(srcCatLabel(s.cat)) + '</span>'
    + '<span class="muted mono" style="font-size:.66rem">' + esc(s.date || '') + '</span><span class="arrow">' + (open ? '−' : '+') + '</span></div>'
    + '<div class="src-body"><dl class="kv">'
    + '<dt>' + u('x.category') + '</dt><dd>' + esc(srcCatLabel(s.cat)) + '</dd>'
    + '<dt>' + t('src.author') + '</dt><dd>' + esc(s.author || '—') + '</dd>'
    + '<dt>' + t('src.type') + '</dt><dd>' + esc(s.kind || '—') + '</dd>'
    + '<dt>' + t('src.date') + '</dt><dd>' + esc(s.date || '—') + '</dd>'
    + '<dt>' + u('x.license') + '</dt><dd>' + hi(s.license || u('x.rights'), q) + '</dd>'
    + '<dt>' + u('x.use') + '</dt><dd>' + hi(s.use || '', q) + '</dd>'
    + '<dt>' + u('x.method') + '</dt><dd>' + esc(s.method || '—') + '</dd>'
    + '<dt>' + u('x.note') + '</dt><dd>' + esc(s.note || '—') + '</dd>'
    + '<dt>' + u('x.link') + '</dt><dd><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + ' ↗</a></dd>'
    + '</dl></div></div>';
}
function viewSources() {
  const q = state.srcQuery.trim().toLowerCase();
  const list = SOURCES.filter(s => (state.srcCat === 'all' || s.cat === state.srcCat) && (!q || [s.id, s.title, s.author, s.kind, s.license, s.use, s.method, s.note, s.url].join(' ').toLowerCase().includes(q)));
  let h = pageHead('08 / ' + u('sec.sources'), t('src.title'), u('lead.sources'), SOURCES.length + ' SOURCES');
  h += '<div class="card" style="border-left:3px solid var(--accent)"><h3 style="font-size:.82rem;letter-spacing:.1em">' + esc(t('src.licenseTitle')) + '</h3><p class="muted" style="font-size:.78rem;line-height:1.8;margin-top:8px">' + esc(t('src.licenseText')) + '</p><p class="muted" style="font-size:.78rem;margin-top:8px">' + esc(BD.meta.sources.copyright) + '</p></div>';
  h += secTitle('08a', u('src.categories'), list.length + ' ' + u('x.count'));
  h += '<div class="src-cats">' + EX.sourceCategories.map(c => {
    const n = c.id === 'all' ? SOURCES.length : SOURCES.filter(s => s.cat === c.id).length;
    return '<button class="chip' + (state.srcCat === c.id ? ' active' : '') + '" data-act="src-cat" data-cat="' + c.id + '">' + esc(c[CKEY[state.lang]] || c.zh || c.en) + '<span class="n">' + n + '</span></button>';
  }).join('') + '</div>';
  h += '<div class="subbar"><input class="field" data-act="src-query" placeholder="' + esc(u('src.search')) + '" value="' + esc(state.srcQuery) + '"><button class="btn ghost" data-act="src-expand">' + esc(u('src.showDetail')) + '</button><button class="btn ghost" data-act="src-fold">' + esc(u('src.hideDetail')) + '</button><span class="count">' + list.length + ' ' + u('x.count') + '</span></div>';
  h += list.length ? list.map(s => sourceCard(s, q)).join('') : '<div class="card muted">' + esc(u('x.empty')) + '</div>';
  const logs = EX.logs.map(l => [l[0], l[1], l[2]]).concat(C.logRows || []).concat(parseLegacyLogs());
  h += secTitle('08b', u('src.logTitle'), logs.length + ' ' + u('x.count'));
  h += '<div class="card"><div class="log-rows">' + logs.map(l => '<div class="log-row"><span class="m">' + esc(l[1]) + '</span><span class="d"><span class="mono muted" style="font-size:.68rem">' + esc(l[0]) + '</span> — ' + esc(l[2]) + '</span></div>').join('') + '</div></div>';
  h += secTitle('08c', u('src.inspTitle'));
  h += '<div class="grid3">' + [['Bestdori', 'https://bestdori.com/'], ['Bandori Party', 'https://bandori.party/'], ['bangdream.org', 'https://bangdream.org/'], ['Bestdori Downloader', 'https://github.com/Electronicute/bestdori-Downloader'], ['bandori.fans', 'https://bandori.fans/zh-Hans']].map(([n, url]) => '<div class="card"><a href="' + url + '" target="_blank" rel="noopener">' + esc(n) + ' ↗</a><div class="muted" style="font-size:.7rem;margin-top:6px">' + esc(url) + '</div></div>').join('') + '</div>';
  h += '<div class="note-strip">' + esc(t('src.inspNote')) + ' · ' + esc(t('src.disclaimer')) + '</div>';
  return h;
}
function parseLegacyLogs() {
  // 年譜 v1 的抓取日志保存在 app.js 里，这里列出结构化摘要，避免重复大段文本
  return [
    ['2026-12-12', '萌娘百科', 'Playwright 有头 Chromium 通过安全验证取得《事件年表》全文（2014–2025，160 条）。'],
    ['2026-12-12', 'Fandom / Wikipedia', '网页 403，改走开放 api.php，2 次批量请求取回 60 位角色的五语名、生日、担当、声优、印象色。'],
    ['2026-12-12', 'bandori.fans', '限速 ≥1.2s/请求读取 17 个公开页 + 演出列表首屏 30 条 + 1 个详情页；未做整站批量抓取。'],
    ['2026-12-12', '许可核对', 'robots.txt 不封禁生成式 AI 抓取器；条款第六节禁止加重负担或商业目的的系统性抓取，本站非商业、逐条署名。'],
  ];
}

// ============================================================
// 关于
// ============================================================
// ============================================================
// 资料分类：把全站页面按主题分组，方便直接打开 / 置顶 / 回溯
// ============================================================
const LIB_CATS = [
  ['all', 'lib.all'], ['chars', 'lib.chars'], ['chronicle', 'lib.chronicle'],
  ['music', 'lib.music'], ['live', 'lib.live'], ['system', 'lib.system'],
];
const LIB_PAGES = [
  ['chars', '#/characters', 'nav.characters', 'lib.d.chars', () => ALL_CHARS.length, 'CHARS'],
  ['chars', '#/bands', 'nav.bands', 'lib.d.bands', () => C.bands.length, 'BANDS'],
  ['chars', '#/band/mygo', 'MyGO!!!!!', 'lib.d.focus', () => 5, 'FOCUS'],
  ['chars', '#/band/ave-mujica', 'Ave Mujica', 'lib.d.focus', () => 5, 'FOCUS'],
  ['chars', '#/band/yumemita', '梦限大MewType', 'lib.d.focus', () => 5, 'FOCUS'],
  ['chars', '#/band/millsage', 'millsage', 'lib.d.focus', () => 5, 'FOCUS'],
  ['chars', '#/band/ikka-dumb-rock', '一家Dumb Rock!', 'lib.d.focus', () => 5, 'FOCUS'],
  ['chronicle', '#/timeline/world', 'lib.p.world', 'lib.d.timeline', () => C.worldEvents.length, 'WORLD'],
  ['chronicle', '#/timeline/real', 'lib.p.real', 'lib.d.timeline', () => C.realEvents.length, 'REAL'],
  ['chronicle', '#/timeline/compare', 'lib.p.compare', 'lib.d.compare', () => C.worldEvents.length + C.realEvents.length, 'DUAL'],
  ['chronicle', '#/birthday', 'nav.birthday', 'lib.d.birthday', () => C.members.length, 'BIRTHDAY'],
  ['live', '#/lives', 'nav.lives', 'lib.d.lives', () => C.lives.length, 'LIVE'],
  ['live', '#/catalog/events', 'cat.events', 'lib.d.events', () => CAT.events.length, 'EVENTS'],
  ['live', '#/catalog/gacha', 'cat.gacha', 'lib.d.gacha', () => CAT.gacha.length, 'GACHA'],
  ['music', '#/catalog/songs', 'cat.songs', 'lib.d.songs', () => CAT.songs.length, 'SONGS'],
  ['music', '#/catalog/onsongs', 'cat.onSongs', 'lib.d.onsongs', () => (ON.songs || []).length, 'ON SONGS'],
  ['music', '#/catalog/cards', 'cat.cards', 'lib.d.cards', () => CAT.cards.length, 'CARDS'],
  ['music', '#/catalog/oncards', 'cat.onCards', 'lib.d.oncards', () => (ON.members || []).length, 'ON CARDS'],
  ['music', '#/catalog/onsnaps', 'cat.onSnaps', 'lib.d.onsnaps', () => (ON.snaps || []).length, 'SNAPS'],
  ['music', '#/catalog/costumes', 'cat.costumes', 'lib.d.costumes', () => CAT.costumes.length, 'COSTUMES'],
  ['system', '#/sources', 'nav.sources', 'lib.d.sources', () => SOURCES.length, 'SOURCES'],
  ['system', '#/favorites', 'nav.favorites', 'lib.d.favorites', () => favs().length, 'FAVORITES'],
  ['system', '#/settings', 'nav.settings', 'lib.d.settings', () => Object.keys(SETTINGS).length, 'CONFIG'],
  ['system', '#/about', 'nav.about', 'lib.d.about', () => 16, 'ABOUT'],
];
const libTitle = k => (u(k) !== k ? u(k) : (t(k) !== k ? t(k) : k));
function readList(k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } }
function writeList(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

// ============================================================
// 我的收藏：{ type, id, title, hash, at }，type 与 showDetailFor 的 kind 对齐
// ============================================================
const FAV_KEY = 'atlas-favs';
const favs = () => readList(FAV_KEY);
const isFav = (type, id) => favs().some(f => f.type === type && String(f.id) === String(id));
function favStar(type, id, title, hash) {
  const on = isFav(type, id), label = on ? u('fav.remove') : u('fav.add');
  return '<button class="fav-star' + (on ? ' on' : '') + '" data-act="fav-toggle" data-type="' + esc(type) + '" data-id="' + esc(id) + '"'
    + ' data-title="' + esc(title || '') + '" data-hash="' + esc(hash || state.route) + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">'
    + (on ? '★' : '☆') + '</button>';
}
function toggleFav(type, id, title, hash) {
  const list = favs(), key = String(id);
  const next = list.filter(f => !(f.type === type && String(f.id) === key));
  const added = next.length === list.length;
  if (added) next.unshift({ type: String(type), id: key, title: title || (type + ':' + key), hash: hash || state.route, at: Date.now() });
  writeList(FAV_KEY, next.slice(0, 500));
  toast(added ? u('fav.added') : u('fav.removed'));
  return added;
}
function openFav(f) {
  if (f.type === 'page') { goto(f.hash || '#/favorites'); return; }
  if (f.type === 'char') { if (state.route !== '#/characters') goto('#/characters'); setTimeout(() => showChar(f.id), 70); return; }
  const target = f.hash || state.route;
  if (target !== state.route) goto(target);
  setTimeout(() => showDetailFor(f.type, f.id), 90);
}
function viewFavorites() {
  const list = favs();
  let h = pageHead('11 / ' + u('nav.favorites'), u('sec.favorites'), u('lead.favorites'), list.length + ' SAVED');
  h += '<div class="subbar">'
    + '<button class="btn ghost" data-act="fav-export">' + esc(u('fav.export')) + '</button>'
    + '<button class="btn ghost" data-act="fav-import">' + esc(u('fav.import')) + '</button>'
    + '<button class="btn ghost" data-act="fav-clear">' + esc(u('fav.clear')) + '</button>'
    + '<input type="file" id="favImport" accept="application/json,.json" hidden>'
    + '<span class="count">' + list.length + ' ' + u('fav.count') + '</span></div>';
  if (!list.length) return h + '<div class="card muted">' + esc(u('fav.empty')) + '</div>';
  const groups = {};
  list.forEach(f => (groups[f.type] = groups[f.type] || []).push(f));
  Object.entries(groups).forEach(([type, arr]) => {
    h += '<div class="sec-title"><span class="num">★</span><h2>' + esc(type.toUpperCase()) + '</h2><span class="aside">' + arr.length + ' ' + esc(u('fav.count')) + '</span></div>';
    h += '<div class="fav-grid">' + arr.map(f =>
      '<div class="fav-tile"><button class="fav-open" data-act="fav-open" data-type="' + esc(f.type) + '" data-id="' + esc(f.id) + '" data-hash="' + esc(f.hash || '') + '">'
      + '<b>' + esc(f.title) + '</b><small>' + esc(f.hash || '') + ' · #' + esc(f.id) + '</small></button>'
      + '<button class="fav-x" data-act="fav-remove" data-type="' + esc(f.type) + '" data-id="' + esc(f.id) + '" title="' + esc(u('fav.remove')) + '">×</button></div>').join('') + '</div>';
  });
  h += '<div class="note-strip">' + esc(u('set.localOnly')) + '</div>';
  return h;
}
function rememberPage(h) {
  const r = readList('atlas-recent').filter(x => x !== h); r.unshift(h);
  writeList('atlas-recent', r.slice(0, 12));
}
function viewLibrary() {
  const cat = state.libCat || 'all', pins = readList('atlas-pins'), recent = readList('atlas-recent');
  const pages = LIB_PAGES.filter(p => cat === 'all' || (cat === 'pinned' ? pins.includes(p[1]) : p[0] === cat));
  let h = pageHead('00 / ' + u('nav.library'), u('sec.library'), u('lead.library'), LIB_PAGES.length + ' PAGES');
  h += '<div class="lib-nav">' + LIB_CATS.map(([id, key]) => '<button data-act="lib-cat" data-cat="' + id + '" class="' + (cat === id ? 'on' : '') + '">'
    + esc(u(key)) + '<span class="n">' + (id === 'all' ? LIB_PAGES.length : LIB_PAGES.filter(p => p[0] === id).length) + '</span></button>').join('')
    + '<button data-act="lib-cat" data-cat="pinned" class="' + (cat === 'pinned' ? 'on' : '') + '">★ ' + esc(u('lib.pinned')) + '<span class="n">' + pins.length + '</span></button>'
    + '<button data-act="goto" data-h="#/favorites" class="lib-fav-jump">★ ' + esc(u('nav.favorites')) + '<span class="n">' + favs().length + '</span></button></div>';
  if (cat === 'all' && recent.length) {
    h += '<div class="sec-title"><span class="num">R</span><h2>' + esc(u('lib.recent')) + '</h2></div><div class="lib-recent">'
      + recent.slice(0, 8).map(x => { const p = LIB_PAGES.find(y => y[1] === x); return '<a href="' + esc(x) + '">' + esc(p ? libTitle(p[2]) : x) + '</a>'; }).join('') + '</div>';
  }
  if (!pages.length) return h + '<div class="card muted">' + esc(u('x.empty')) + '</div>';
  h += '<div class="lib-grid">' + pages.map(([c, hash, key, dk, count, tag]) =>
    '<a class="lib-tile" href="' + hash + '"><span class="lt-k">' + esc(tag) + '</span><span class="lt-t">' + esc(libTitle(key)) + '</span>'
    + '<span class="lt-d">' + esc(u(dk)) + '</span><span class="lt-f"><span>' + esc(count()) + ' ' + esc(u('x.count')) + ' · ' + esc(hash) + '</span>'
    + '<span class="star" data-act="lib-pin" data-h="' + hash + '" title="' + esc(u('lib.pin')) + '">' + (pins.includes(hash) ? '★' : '☆') + '</span></span></a>').join('') + '</div>';
  h += '<div class="note-strip">' + esc(u('lib.note')) + '</div>';
  return h;
}

// ============================================================
// 设置页：所有外壳 / 行为 / 播放器选项都在这里调整并持久化
// ============================================================
function setRow(label, hint, control) {
  return '<div class="set-row"><span class="lab">' + esc(label) + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</span>' + control + '</div>';
}
function seg(k, opts) {
  return '<span class="set-seg">' + opts.map(([v, n]) => '<button data-act="set" data-k="' + k + '" data-v="' + esc(v) + '" class="' + (String(SETTINGS[k]) === String(v) ? 'on' : '') + '">' + esc(n) + '</button>').join('') + '</span>';
}
function sw(k) { return '<button class="set-switch' + (SETTINGS[k] ? ' on' : '') + '" data-act="set-toggle" data-k="' + k + '" aria-label="toggle"></button>'; }
function viewSettings() {
  const s = SETTINGS;
  let h = pageHead('10 / ' + u('nav.settings'), u('sec.settings'), u('lead.settings'), 'LOCAL ONLY');
  h += '<div class="set-grid">';
  h += '<div class="set-card"><h3><span class="num">01</span>' + esc(u('set.appearance')) + '</h3>'
    + setRow(u('set.theme'), '', seg('theme', [['light', u('set.themeLight')], ['dark', u('set.themeDark')], ['system', u('set.themeSystem')]]))
    + setRow(u('set.lang'), '', '<span class="set-seg">' + LANGS.map(l => '<button data-act="lang" data-lang="' + l + '" class="' + (l === state.lang ? 'on' : '') + '">' + esc(LANG_NAMES[l]) + '</button>').join('') + '</span>')
    + setRow(u('set.accent'), u('set.accentHint'), '<span class="set-swatches">' + ACCENTS.map(c => '<button data-act="set" data-k="accent" data-v="' + c + '" style="background:' + c + '" class="' + (s.accent === c ? 'on' : '') + '" aria-label="' + c + '"></button>').join('') + '</span>')
    + setRow(u('set.density'), '', seg('density', [['comfortable', u('set.comfortable')], ['compact', u('set.compact')]]))
    + setRow(u('set.motion'), u('set.motionHint'), sw('motion'))
    + setRow(u('set.fontScale'), '', '<input class="set-range" type="range" min="88" max="118" step="2" value="' + s.fontScale + '" data-act="set-range" data-k="fontScale">')
    + setRow(u('set.serifTitles'), u('set.serifHint'), sw('serifTitles'))
    + setRow(u('set.logoAdapt'), u('set.logoAdaptHint'), sw('logoAdapt')) + '</div>';

  h += '<div class="set-card"><h3><span class="num">02</span>' + esc(u('set.sidebar')) + '</h3>'
    + setRow(u('set.collapse'), u('set.collapseHint'), sw('collapsed'))
    + setRow(u('set.home'), u('set.homeHint'), seg('home', [['characters', u('nav.characters')], ['library', u('nav.library')]]))
    + setRow(u('set.showHints'), u('set.showHintsHint'), sw('showHints'))
    + setRow(u('set.showGroupArt'), u('set.showGroupArtHint'), sw('showGroupArt')) + '</div>';

  h += '<div class="set-card"><h3><span class="num">03</span>' + esc(u('set.behavior')) + '</h3>'
    + setRow(u('set.pageSize'), u('set.pageSizeHint'), seg('pageSize', [[30, '30'], [60, '60'], [120, '120']]))
    + setRow(u('set.rowDetail'), u('set.rowDetailHint'), sw('rowDetail'))
    + setRow(u('set.autoNext'), u('set.autoNextHint'), sw('autoNext'))
    + setRow(u('set.volume'), '', '<input class="set-range" type="range" min="0" max="100" step="5" value="' + s.volume + '" data-act="set-range" data-k="volume">')
    + setRow(u('set.loop'), '', seg('loop', [['off', u('set.loopOff')], ['all', u('set.loopAll')], ['one', u('set.loopOne')]]))
    + setRow(u('set.visualBars'), u('set.visualHint'), sw('visualBars')) + '</div>';

  h += '<div class="set-card"><h3><span class="num">04</span>' + esc(u('set.data')) + '</h3>'
    + '<div class="set-stat">' + [
      [ALL_CHARS.length + ' chars'], [(CAT.songs.length + (ON.songs || []).length) + ' songs'], [C.bands.length + ' bands'],
      [SOURCES.length + ' sources'], [favs().length + ' favorites'], [Object.keys(AtlasPlayer.state.map).length + ' queued'], [BD.meta.generated.slice(0, 10) + ' build'],
    ].map(x => '<span>' + esc(x[0]) + '</span>').join('') + '</div>'
    + setRow(u('set.reset'), u('set.resetHint'), '<button class="btn ghost" data-act="set-reset">' + esc(u('set.reset')) + '</button>')
    + setRow(u('set.clearFavs'), '', '<button class="btn ghost" data-act="fav-clear">' + esc(u('set.clear')) + '</button>')
    + setRow(u('set.clearRecent'), '', '<button class="btn ghost" data-act="set-clear-recent">' + esc(u('set.clear')) + '</button>')
    + setRow(u('set.clearQueue'), '', '<button class="btn ghost" data-act="set-clear-queue">' + esc(u('set.clear')) + '</button>')
    + '<p class="muted" style="font-size:.7rem;margin-top:10px;line-height:1.7">' + esc(u('set.localOnly')) + '</p></div>';

  h += '<div class="set-card"><h3><span class="num">05</span>' + esc(u('set.art')) + '</h3>'
    + '<div class="set-stat">' + [
      [Object.keys(ANNIV_CHARS).length + ' ' + u('art.anniv')], [Object.keys(ANNIV_LOGOS).length + ' ' + u('art.logos')],
      [ANNIV.meta?.dimensions || '1100×1400'],
    ].map(x => '<span>' + esc(x[0]) + '</span>').join('') + '</div>'
    + setRow(u('art.set'), u('art.setHint'), seg('portraitSet', [['classic', u('art.classic')], ['anniv', u('art.anniv')], ['auto', u('art.auto')]]))
    + setRow(u('art.interval'), u('art.intervalHint'), seg('autoInterval', [[6, '6s'], [12, '12s'], [24, '24s']]))
    + setRow(u('art.status'), u('art.autoHint'), '<span class="pill" id="setArtStatus">' + esc(u(s.portraitSet === 'auto' ? 'art.auto' : s.portraitSet === 'anniv' ? 'art.anniv' : 'art.classic')) + '</span>')
    + setRow(u('art.now'), u('art.nowHint'), '<button class="btn ghost" data-act="art-now">' + esc(u('art.now')) + '</button>')
    + setRow(u('art.manual'), u('art.manualHint'), '<span class="pill">' + esc(u('art.manualBtn')) + '</span>')
    + '<p class="muted" style="font-size:.7rem;margin-top:10px;line-height:1.7">' + esc(u('art.note')) + '</p></div>';
  h += '</div><div class="note-strip">' + esc(u('set.note')) + '</div>';
  return h;
}

function viewAbout() {
  let h = pageHead('09 / ' + u('sec.about'), t('about.title'), '', 'v1.0');
  h += '<div class="card"><p style="font-size:.88rem;line-height:1.9">' + esc(t('about.body')) + '</p><p style="font-size:.88rem;line-height:1.9;margin-top:10px">'
    + '本版以 2026-08-12 的 <b>Bestdori Character Browser v2.0</b> 为 UI 与主交互基准：原目录完整复制到 <code>legacy/BestDORI/</code>、原文件未改动；'
    + '把 2026-12-12 构建的 <b>CiRCLE 年譜</b> 作为附属分区融合进来（旧版文件保留在 <code>legacy/chronicle-v1/</code>）。'
    + '立绘、头像、乐队图标与 LOGO 已按资源 ETag 增量下载到本地，数据、字典与字体完全离线；曲目封面与部分卡面仍按需从 bestdori.com 加载，试听音频不下载到仓库。' + '</p><p style="font-size:.84rem;line-height:1.9;margin-top:10px">'
    + '<b>关于两套立绘</b>：「原立绘」来自 Bestdori 静态资源与 Our Notes 中文 Wiki，「11周年」立绘与 12 张官方无损 LOGO 来自 bang-dream.com 官方成员页（60 张 1100×1400 立绘，12 团 × 5 人）。'
    + '两套均为官方 / 上游图片，本站未做裁剪、重绘或二次编码，仅重命名归档；套装切换、自动轮播与单条目切换只是查看方式，不产生新图像或衍生作品。'
    + '版权归 © BanG Dream! Project / © Bushiroad Inc. 及各自原作者，本站仅作非商业识别性引用并署名，不主张权利、不授予再许可。'
    + '二次创作 / 视频 / 公开传播前请先确认并遵守 Bushiroad 官方二次创作规范。逐文件权属见仓库根目录 THIRD_PARTY_ASSETS.md / NOTICE.md 与「资料来源」页 OF2 条目。' + '</p></div>';
  h += secTitle('09a', u('bd.stats'));
  const c = BD.meta.counts;
  h += '<div class="grid3">' + Object.entries({
    'API 角色详情': c.characters, '本地立绘': c.portraits, 'Live2D 服装': c.live2d,
    '主要乐队': C.bands.length, '考据人物': C.members.length, '关联乐队全集': c.bandsAll,
    '世界观条目': C.worldEvents.length, '现实条目': C.realEvents.length, 'Live 记录': C.lives.length,
    '歌曲': CAT.songs.length, '活动': CAT.events.length, '卡面': CAT.cards.length,
    '服装': CAT.costumes.length, '卡池': CAT.gacha.length, '资料来源': SOURCES.length,
  }).map(([k, v]) => '<div class="card"><div class="mono" style="font-size:1.5rem;color:var(--accent)">' + v + '</div><div class="muted" style="font-size:.74rem">' + esc(k) + '</div></div>').join('') + '</div>';
  h += secTitle('09b', t('about.feature'));
  h += '<div class="card"><p style="font-size:.84rem;line-height:2">' + esc(t('about.feat')) + '</p><p style="font-size:.84rem;line-height:2;margin-top:8px">'
    + '新增：角色全文匹配（五语姓名 / CV / 自我介绍 / 喜好 / 学校 / 色值）、资料目录五语全文检索、全站统一搜索（Ctrl/⌘+K）、'
    + '来源按分类查看与折叠、12 团规范中文译名与备注、按 ETag/哈希增量更新的 Node 脚本、本地 serve 脚本。' + '</p></div>';
  h += secTitle('09c', u('bd.updated'));
  h += '<div class="card"><dl class="kv"><dt>serve</dt><dd><code>npm run serve</code> — 本地静态服务（默认 8931 端口）</dd>'
    + '<dt>check</dt><dd><code>npm run check</code> — 轻量探测上游是否更新，不写文件</dd>'
    + '<dt>update</dt><dd><code>npm run update</code> — 只下载变化项，重建前端数据，追加 data/UPDATE-LOG.md</dd>'
    + '<dt>build</dt><dd><code>npm run build</code> — 完全离线从 data/raw 重建 assets/data/*.js</dd>'
    + '<dt>assets</dt><dd><code>npm run assets</code> — 按 ETag 增量补齐立绘 / 图标 / LOGO</dd>'
    + '<dt>docs</dt><dd><a href="#/sources">' + esc(u('nav.sources')) + '</a> · docs/README.md · docs/数据更新.md</dd></dl></div>';
  h += '<div class="note-strip">' + esc(t('footer.note')) + ' · ' + esc(u('x.rights')) + ' · ' + esc(u('x.generatedAt')) + ' ' + esc(BD.meta.generated) + '</div>';
  return h;
}

// ============================================================
// 全站搜索
// ============================================================
let INDEX = null, srSel = 0, srList = [];
function buildIndex() {
  if (INDEX) return INDEX;
  const a = [];
  const push = (group, id, title, sub, hash, img, detail) => a.push({ group, id, title: String(title || ''), sub: String(sub || ''), hash, img: img || '', detail: detail || null, hay: (String(title) + ' ' + String(sub)).toLowerCase() });
  Object.values(BD_CHAR).forEach(c => push('chars', c.id, LANGS.map(l => L(c.name, l)).concat([L(c.profile?.cv), L(c.profile?.intro), c.color]).filter(Boolean).join(' '), L(c.name, 'en') + (c.profile?.birthday ? ' · ' + fmtBirthday(c.profile.birthday) : ''), '#/characters', c.icon));
  C.members.filter(m => !BD.memberToBd[m.id]).forEach(m => push('chars', m.id, Object.values(m.name).filter(Boolean).join(' ') + ' ' + m.role + ' ' + m.cv, m.bd + ' · ' + m.name.en, '#/birthday', ''));
  C.bands.forEach(b => { const d = BD.bandNames[b.slug] || {}; push('bands', b.slug, [d.zh, d.ja, d.en, d.zht, d.ko, b.name].filter(Boolean).join(' '), b.game + ' · ' + b.debut, '#/band/' + b.slug, b.mark); });
  C.worldEvents.concat(C.realEvents).forEach(e => push('timeline', e.id, entryText(e), e.date + ' · ' + e.src, '#/timeline/' + (/^w/.test(e.id) ? 'world' : 'real'), '', ['tl', e.id]));
  C.lives.forEach((l, i) => push('lives', l.id, l.title, l.date + ' · ' + (l.venue || ''), '#/lives', '', ['live', i]));
  CAT.songs.forEach(s => push('catalog', 's' + s.id, LANGS.map(l => L(s.title, l)).filter(Boolean).join(' '), u('cat.songs') + ' · ' + fmtTs(s.at), '#/catalog', SM.songs?.[s.id]?.jacket || '', ['song', s.id]));
  CAT.events.forEach(s => push('catalog', 'e' + s.id, LANGS.map(l => L(s.name, l)).filter(Boolean).join(' '), u('cat.events') + ' · ' + fmtTs(s.at), '#/catalog', '', ['cat-events', s.id]));
  CAT.cards.forEach(s => push('catalog', 'c' + s.id, LANGS.map(l => L(s.prefix, l)).filter(Boolean).join(' '), u('cat.cards') + ' · #' + s.characterId, '#/catalog', bdCardUrl(s.res), ['cat-cards', s.id]));
  CAT.costumes.forEach(s => push('catalog', 'o' + s.id, LANGS.map(l => L(s.description, l)).filter(Boolean).join(' '), u('cat.costumes') + ' · #' + s.characterId, '#/catalog', '', ['cat-costumes', s.id]));
  CAT.gacha.forEach(s => push('catalog', 'g' + s.id, LANGS.map(l => L(s.name, l)).filter(Boolean).join(' '), u('cat.gacha') + ' · ' + fmtTs(s.at), '#/catalog', '', ['cat-gacha', s.id]));
  SOURCES.forEach(s => push('sources', s.id, s.title, s.id + ' · ' + (s.author || '') + ' · ' + (s.license || ''), '#/sources', ''));
  // Our Notes 新团：角色 / 乐曲 / 成员卡 / 留影都进入全站索引，命中后直接打开详情
  ON_CHARS.forEach(c => push('ournotes', 'n' + c.id, [c.name, c.altName, c.cv, c.band, c.part].filter(Boolean).join(' '),
    u('nav.characters') + ' · ' + (c.band || '') + ' · ' + (c.birthday || ''), '#/characters', ON.media?.characters?.[c.id] || '', ['onchar', c.id]));
  (ON.songs || []).forEach(s => push('ournotes', 'ns' + s.id, [s.title, s.band, s.cat, s.staff?.vocal, s.staff?.composer].filter(Boolean).join(' '),
    u('cat.onSongs') + ' · EX ' + (s.levels?.expert ?? '—') + ' · ' + (ON.otoAudio?.[s.id] ? '♪' : ''), '#/catalog', ON.media?.songs?.[s.id] || '', ['onsong', s.id]));
  (ON.members || []).forEach(m => push('ournotes', 'nc' + m.id, [m.title, m.characters, m.rarity, m.attr].filter(Boolean).join(' '),
    u('on.memberCard') + ' · ' + (m.rarity || ''), '#/catalog', ON.media?.members?.[m.id] || '', ['oncard', m.id]));
  (ON.snaps || []).forEach(s => push('ournotes', 'np' + s.id, [s.title, s.characters, s.rarity, s.attr].filter(Boolean).join(' '),
    u('on.snap') + ' · ' + (s.rarity || ''), '#/catalog', ON.media?.snaps?.[s.id] || '', ['onsnap', s.id]));
  INDEX = a; return a;
}
// ============================================================
// 命令面板：> 前缀进入命令模式；命令是纯字符串，由 runCommand 集中分派
// ============================================================
const RECENT_Q = 'atlas-recent-queries';
function rememberQuery(q) {
  const v = String(q || '').trim(); if (!v || v.startsWith('>')) return;
  const list = readList(RECENT_Q).filter(x => x !== v); list.unshift(v);
  writeList(RECENT_Q, list.slice(0, 8));
}
function commandList() {
  const a = [];
  const add = (cmd, title, sub, keys = '') => a.push({ cmd, title, sub, keys });
  SB_GROUPS.forEach(g => g.items.forEach(([id, href, key]) => add('goto:' + href, u('cmd.goto') + ' · ' + u(key), href, id)));
  LANGS.forEach(l => add('lang:' + l, u('cmd.lang') + ' · ' + LANG_NAMES[l], l, 'language'));
  [['light', u('set.themeLight')], ['dark', u('set.themeDark')]].forEach(([v, n]) => add('theme:' + v, u('cmd.theme') + ' · ' + n, v, 'theme'));
  add('player:toggle', u('cmd.play'), 'Space');
  add('player:next', u('cmd.next'), '→'); add('player:prev', u('cmd.prev'), '←'); add('player:stop', u('cmd.stop'), '');
  add('player:queue', u('cmd.queue'), '☰'); add('player:expand', u('cmd.expand'), '⤢');
  add('art:cycle', u('cmd.art'), '⇄', 'portrait');
  add('art:anniv', u('cmd.artAnniv'), '11th', 'portrait');
  add('art:classic', u('cmd.artClassic'), '', 'portrait');
  add('art:auto', u('cmd.artAuto'), '', 'portrait');
  add('art:now', u('cmd.artNext'), '', 'portrait');
  add('random', u('cmd.random'), ''); add('shortcuts', u('cmd.shortcuts'), '?');
  return a;
}
function runCommand(c) {
  const [a, v] = String(c || '').split(/:(.*)/s).slice(0, 2);
  switch (a) {
    case 'goto': goto(v); break;
    case 'lang': setLang(v); break;
    case 'theme': setSetting('theme', v); applyChrome(); buildPopmenus(); break;
    case 'player': {
      const cur = AtlasPlayer.state.queue[AtlasPlayer.state.index]?.key;
      if (v === 'toggle') cur && AtlasPlayer.toggle(cur);
      else if (v === 'next') AtlasPlayer.next(false);
      else if (v === 'prev') AtlasPlayer.prev();
      else if (v === 'stop') AtlasPlayer.stop();
      else if (v === 'queue') AtlasPlayer.toggleQueue();
      else if (v === 'expand') AtlasPlayer.toggleExpand();
      break;
    }
    case 'art': {
      if (v === 'now') { rotateArtNow(); toast(u('art.set') + ': ' + u(activePortraitSet === 'anniv' ? 'art.anniv' : 'art.classic')); return; }
      const next = v === 'cycle' ? ART_SETS[(ART_SETS.indexOf(SETTINGS.portraitSet) + 1) % ART_SETS.length] : v;
      setSetting('portraitSet', next); applyChrome();
      if (next === 'auto') { toast(u('art.autoOn')); return; }
      break;
    }
    case 'random': randomTimeline(); break;
    case 'shortcuts': showShortcuts(); break;
    case 'query': { $('#searchOverlay').hidden = false; $('#globalInput').value = v; doSearch(v); setTimeout(() => $('#globalInput').focus(), 30); return; }
  }
  toast(u('cmd.goto') + ' ✓');
}
function showShortcuts() {
  const rows = [
    ['Ctrl / ⌘ + K', u('sh.search')], ['↑ / ↓', u('sh.nav')], ['Enter', u('sh.open')], ['Esc', u('sh.close')],
    ['>', u('sh.cmd')], ['?', u('sh.panel')], ['Space', u('sh.play')], ['M', u('sh.mute')], ['Alt + ← / →', u('sh.seek')],
  ];
  openDetail({ kicker: 'ATLAS / KEYS', title: u('sh.title'),
    html: '<table class="profile-table">' + rows.map(([k, v]) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(v) + '</td></tr>').join('') + '</table>' });
}
function renderSr(needle, emptyKey) {
  srSel = 0;
  const box = $('#searchResults');
  if (!srList.length) { box.innerHTML = '<div class="sr"><span class="t muted">' + esc(u(emptyKey)) + '</span></div>'; return; }
  let html = '', last = '';
  srList.forEach((r, i) => {
    if (r.group !== last) { html += '<div class="search-group">' + esc(u('global.group.' + r.group) || r.group) + '</div>'; last = r.group; }
    html += '<div class="sr' + (i === 0 ? ' sel' : '') + '" data-act="sr" data-i="' + i + '">'
      + (r.img ? '<img src="' + r.img + '" alt="">' : '<span class="sr-glyph">' + (r.cmd ? '&gt;' : '') + '</span>')
      + '<span class="t">' + hi(r.title.length > 110 ? r.title.slice(0, 110) + '…' : r.title, needle) + '</span>'
      + '<span class="s">' + esc(String(r.sub || '').slice(0, 46)) + '</span>'
      + (r.kbd ? '<span class="sr-kbd">' + esc(r.kbd) + '</span>' : '') + '</div>';
  });
  box.innerHTML = html;
}
function doCommand(q) {
  const needle = q.trim().toLowerCase(), words = needle.split(/\s+/).filter(Boolean);
  const list = commandList();
  const hit = (words.length ? list.filter(c => {
    const hay = (c.title + ' ' + c.sub + ' ' + c.keys).toLowerCase();
    return words.every(w => hay.includes(w));
  }) : list).slice(0, 60);
  srList = hit.map(c => ({ group: 'cmd', id: c.cmd, title: c.title, sub: c.sub, cmd: c.cmd, kbd: c.cmd.startsWith('goto:') ? '' : c.sub }));
  $('#searchHint').textContent = u('cmd.hint') + ' · ' + hit.length + ' ' + u('x.match');
  renderSr(needle, 'cmd.empty');
}
function doSearch(q) {
  if (q.trim().startsWith('>')) return doCommand(q.trim().slice(1));
  const idx = buildIndex(), needle = q.trim().toLowerCase();
  srList = needle ? idx.filter(x => x.hay.includes(needle)).sort((a, b) => {
    const ai = a.title.toLowerCase().indexOf(needle), bi = b.title.toLowerCase().indexOf(needle);
    return (ai < 0 ? 9999 : ai) - (bi < 0 ? 9999 : bi) || a.title.length - b.title.length;
  }).slice(0, 80) : readList(RECENT_Q).slice(0, 8).map(x => ({ group: 'cmd', id: 'query:' + x, title: '↺ ' + x, sub: u('cmd.recent'), cmd: 'query:' + x }));
  $('#searchHint').textContent = needle ? (srList.length + ' ' + u('x.match') + ' · ' + u('global.empty')) : (srList.length ? u('cmd.recent') : u('global.empty'));
  renderSr(needle, 'x.empty');
}
function openSearch() { $('#searchOverlay').hidden = false; $('#globalInput').value = ''; $('#globalInput').placeholder = u('global.placeholder'); doSearch(''); setTimeout(() => $('#globalInput').focus(), 30); }
function closeOverlays() { $('#searchOverlay').hidden = true; }
function activateSr(i) {
  const r = srList[i]; if (!r) return;
  const typed = $('#globalInput').value.trim();
  closeOverlays();
  if (r.cmd) { runCommand(r.cmd); return; }
  rememberQuery(typed);
  if (r.detail) {
    if (r.group !== 'ournotes' && state.route !== r.hash) goto(r.hash);
    setTimeout(() => showDetailFor(r.detail[0], r.detail[1]), 90);
    return;
  }
  if (r.group === 'chars' && BD_CHAR[String(r.id)]) { if (state.route !== '#/characters') goto('#/characters'); setTimeout(() => showChar(r.id), 60); return; }
  if (r.group === 'chars') { showPerson(r.id); return; }
  if (r.group === 'timeline') { state.tlQuery = r.title.slice(0, 40); state.tlAll = true; goto('#/timeline/' + (/^w/.test(r.id) ? 'world' : 'real')); return; }
  if (r.group === 'sources') { state.srcCat = 'all'; state.srcQuery = ''; state.srcOpen.add(r.id); goto('#/sources'); setTimeout(() => document.getElementById('src-' + r.id)?.scrollIntoView({ block: 'center' }), 100); return; }
  if (r.group === 'catalog') { state.catQuery = r.title.split(' ')[0]; goto('#/catalog'); return; }
  goto(r.hash);
}

// ============================================================
// 事件
// ============================================================
function goto(h) { if (location.hash === h) route(); else location.hash = h; }
function setLang(l) {
  setSetting('lang', l); Object.values(BD_CHAR).forEach(c => { c._h = null; }); INDEX = null;
  applyChrome(); AtlasPlayer.render(); route();
}
function randomTimeline() {
  const pool = C.worldEvents.concat(C.realEvents).filter(e => /^\d{4}/.test(e.date));
  const p = pool[Math.floor(Math.random() * pool.length)];
  state.tlKind = 'all'; state.tlBand = 'all'; state.tlQuery = ''; state.tlAll = true;
  goto('#/timeline/' + (/^w/.test(p.id) ? 'world' : 'real'));
  setTimeout(() => document.getElementById('e-' + p.id)?.scrollIntoView({ block: 'center' }), 120);
}
function resetFilters() {
  state.activeBand = 'all'; state.sortField = 'id'; state.sortOrder = 'asc'; state.searchQuery = '';
  state.constellation = 'all'; state.filterMode = 'or'; state.positions.clear();
  $('#searchInput').value = ''; $('#filterConstellation').value = 'all';
  applyChrome(); renderChars();
}
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  const modal = $('#modal');
  if (modal.classList.contains('active') && ev.target === modal) { closeModal(); return; }
  if (!ev.target.closest('.popmenu') && el?.dataset.act !== 'popmenu') closePopmenus();
  if (!el) return;
  if (el.dataset.act === 'lib-pin' || el.dataset.act === 'player-remove') ev.preventDefault();
  // 行内的 <a>（乐队名签 / 外链）优先走链接本身，不弹详情
  if ((el.tagName === 'TR' || el.classList.contains('tl-item')) && ev.target.closest('a[href]')) return;
  const a = el.dataset.act, d = el.dataset;
  switch (a) {
    case 'play': if (d.key) AtlasPlayer.toggle(d.key); break;
    case 'detail': if (SETTINGS.rowDetail) showDetailFor(d.kind, d.id); break;
    case 'lang': setLang(d.lang); break;
    case 'theme': setSetting('theme', state.theme === 'dark' ? 'light' : 'dark'); applyChrome(); break;
    case 'set-theme': setSetting('theme', d.v); applyChrome(); buildPopmenus(); break;
    case 'set': { const v = /^\d+$/.test(d.v) ? Number(d.v) : (d.v === 'true' ? true : d.v === 'false' ? false : d.v); setSetting(d.k, v); applyChrome(); route(); if (d.k === 'portraitSet' && v === 'auto') toast(u('art.autoOn')); break; }
    case 'art-now': rotateArtNow(); if (state.route.startsWith('#/settings')) route(); break;
    case 'art-cycle': {
      // 轮播时：点进度条 / 倒计时数字 / Shift+点击 = 立即换一套；点其余部分仍是循环切换套装
      if (ev.shiftKey || (SETTINGS.portraitSet === 'auto' && ev.target.closest?.('#artProgress, #artStatusCount'))) { rotateArtNow(); break; }
      const next = ART_SETS[(ART_SETS.indexOf(SETTINGS.portraitSet) + 1) % ART_SETS.length];
      setSetting('portraitSet', next); applyChrome();
      toast(next === 'auto' ? u('art.autoOn') : u('art.set') + ': ' + u(next === 'anniv' ? 'art.anniv' : 'art.classic'));
      break;
    }
    case 'art-swap': {
      const cur = artSetOf(d.id);
      ART_OVERRIDES.set(d.id, cur === 'anniv' ? 'classic' : 'anniv');
      applyPortraitSet(); break;
    }
    case 'set-toggle': setSetting(d.k, !SETTINGS[d.k]); applyChrome(); route(); break;
    case 'set-reset': localStorage.removeItem('atlas-settings'); location.reload(); break;
    case 'set-clear-recent': writeList('atlas-recent', []); route(); toast(u('set.cleared')); break;
    case 'set-clear-queue': AtlasPlayer.clear(); route(); toast(u('set.cleared')); break;
    case 'sidebar-toggle': setSetting('collapsed', !SETTINGS.collapsed); applyChrome(); break;
    case 'popmenu': openPopmenu(d.menu, el); break;
    case 'goto': goto(d.h); break;
    case 'lib-cat': state.libCat = d.cat; route(); break;
    case 'lib-pin': { const pins = readList('atlas-pins'), h2 = d.h; const i = pins.indexOf(h2); if (i >= 0) pins.splice(i, 1); else pins.push(h2); writeList('atlas-pins', pins); route(); break; }
    case 'fav-toggle': {
      toggleFav(d.type, d.id, d.title, d.hash);
      // 就地刷新星标，不整页重绘（保留弹层与滚动位置）
      $$('.fav-star[data-type="' + CSS.escape(d.type) + '"][data-id="' + CSS.escape(String(d.id)) + '"]').forEach(b => {
        const on = isFav(d.type, d.id), label = on ? u('fav.remove') : u('fav.add');
        b.classList.toggle('on', on); b.textContent = on ? '★' : '☆';
        b.setAttribute('title', label); b.setAttribute('aria-label', label);
      });
      applyChrome();
      if (state.route === '#/favorites') route();
      break;
    }
    case 'fav-open': { const f = favs().find(x => x.type === d.type && String(x.id) === String(d.id)); if (f) openFav(f); break; }
    case 'fav-remove': { writeList(FAV_KEY, favs().filter(f => !(f.type === d.type && String(f.id) === String(d.id)))); applyChrome(); route(); toast(u('fav.removed')); break; }
    case 'fav-clear': writeList(FAV_KEY, []); applyChrome(); route(); toast(u('fav.cleared')); break;
    case 'fav-export': {
      try {
        const blob = new Blob([JSON.stringify(favs(), null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = 'atlas-favs-' + iso(today()) + '.json'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(u('fav.export'));
      } catch (e) { toast(u('fav.importFail')); }
      break;
    }
    case 'fav-import': $('#favImport')?.click(); break;
    case 'player-toggle': AtlasPlayer.toggle(AtlasPlayer.state.queue[AtlasPlayer.state.index]?.key); break;
    case 'player-mini-play': AtlasPlayer.toggle(AtlasPlayer.state.queue[AtlasPlayer.state.index]?.key); break;
    case 'player-prev': AtlasPlayer.prev(); break;
    case 'player-next': AtlasPlayer.next(false); break;
    case 'player-stop': AtlasPlayer.stop(); break;
    case 'player-mode': { AtlasPlayer.setMode(); setSetting('loop', AtlasPlayer.state.mode); break; }
    case 'player-shuffle': AtlasPlayer.toggleShuffle(); break;
    case 'player-mute': AtlasPlayer.toggleMute(); break;
    case 'player-queue': AtlasPlayer.toggleQueue(); break;
    case 'player-expand': AtlasPlayer.toggleExpand(); break;
    case 'player-mini': AtlasPlayer.toggleMini(); break;
    case 'player-pick': AtlasPlayer.playIndex(Number(d.i)); break;
    case 'player-remove': AtlasPlayer.remove(Number(d.i)); break;
    case 'global-search': openSearch(); break;
    case 'shortcuts': showShortcuts(); break;
    case 'close-search': closeOverlays(); break;
    case 'sr': activateSr(Number(d.i)); break;
    case 'char': if (d.id) showChar(d.id); else if (d.member) showPerson(d.member); break;
    case 'person': showPerson(d.id); break;
    case 'close-modal': closeModal(); break;
    case 'copy': copyText(d.text); break;
    case 'sort': if (state.sortField === d.sort) state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc'; else { state.sortField = d.sort; state.sortOrder = 'asc'; } buildSortButtons(); renderGrid(); break;
    case 'band-tab': state.activeBand = d.band; renderBandTabs(); renderGrid(); break;
    case 'band-tab2': state.bandTab = d.tab; route(); break;
    case 'band': goto('#/band/' + d.slug); break;
    case 'position': if (el.checked) state.positions.add(d.value || el.value); else state.positions.delete(d.value || el.value); el.closest('label').classList.toggle('checked', el.checked); renderGrid(); break;
    case 'mode': state.filterMode = el.value; renderGrid(); break;
    case 'reset': resetFilters(); break;
    case 'tl-mode': state.tlAll = false; state.tlQuery = ''; state.vizSel = null; goto('#/timeline/' + d.mode); break;
    case 'tl-viz': state.tlViz = !state.tlViz; state.vizSel = null; state.vizScale = 1; state.vizOffset = 0; route(); break;
    case 'viz-zoom': {
      const f = d.v === 'in' ? 1.35 : d.v === 'out' ? 1 / 1.35 : null;
      state.vizScale = f ? Math.max(1, Math.min(5, state.vizScale * f)) : 1;
      if (d.v === 'fit') state.vizOffset = 0;
      applyVizViewBox(); break;
    }
    case 'viz-year': state.vizSel = { lane: d.lane, year: d.year }; route(); break;
    case 'viz-close': state.vizSel = null; route(); break;
    case 'viz-node': showDetailFor('tl', d.id); break;
    case 'tl-more': state.tlAll = true; route(); break;
    case 'tl-clear': state.tlQuery = ''; state.tlKind = 'all'; state.tlBand = 'all'; state.vizSel = null; route(); break;
    case 'random': randomTimeline(); break;
    case 'bd-prev': state.birthCursor--; route(); break;
    case 'bd-next': state.birthCursor++; route(); break;
    case 'bd-today': { const o = birthOrder(), md = mdOf(today()); let i = o.findIndex(p => p.bd >= md); if (i < 0) i = o.length; state.birthCursor = (i - 1 + o.length) % o.length; route(); break; }
    case 'live-filter': state.liveFilter = d.v; route(); break;
    case 'cat-tab': state.catTab = d.tab; state.catLimit = SETTINGS.pageSize; state.catBand = 'all'; route(); break;
    case 'cat-more': state.catLimit = 100000; route(); break;
    case 'cat-clear': state.catQuery = ''; state.catBand = 'all'; state.catLimit = SETTINGS.pageSize; route(); break;
    case 'src-cat': state.srcCat = d.cat; route(); break;
    case 'src-toggle': state.srcOpen.has(d.id) ? state.srcOpen.delete(d.id) : state.srcOpen.add(d.id); route(); break;
    case 'src-expand': SOURCES.forEach(s => state.srcOpen.add(s.id)); route(); break;
    case 'src-fold': state.srcOpen.clear(); route(); break;
    case 'src-jump': state.srcCat = 'all'; state.srcQuery = ''; state.srcOpen.add(d.id); goto('#/sources'); setTimeout(() => document.getElementById('src-' + d.id)?.scrollIntoView({ block: 'center' }), 100); break;
  }
});
document.addEventListener('input', ev => {
  const a = ev.target.dataset.act;
  if (a === 'char-search') { state.searchQuery = ev.target.value; renderGrid(); }
  else if (a === 'tl-query') { state.tlQuery = ev.target.value; const pos = ev.target.selectionStart; route(); const n = $('[data-act="tl-query"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  else if (a === 'live-query') { state.liveQuery = ev.target.value; const pos = ev.target.selectionStart; route(); const n = $('[data-act="live-query"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  else if (a === 'cat-query') { state.catQuery = ev.target.value; const pos = ev.target.selectionStart; route(); const n = $('[data-act="cat-query"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  else if (a === 'src-query') { state.srcQuery = ev.target.value; const pos = ev.target.selectionStart; route(); const n = $('[data-act="src-query"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  else if (a === 'set-range') { SETTINGS[ev.target.dataset.k] = Number(ev.target.value); saveSettings(); applySettings(); }
  else if (ev.target.id === 'globalInput') doSearch(ev.target.value);
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'favImport') {
    const file = ev.target.files?.[0]; if (!file) return;
    file.text().then(txt => {
      const data = JSON.parse(txt);
      if (!Array.isArray(data)) throw new Error('not array');
      const clean = data.filter(f => f && f.type && f.id != null).map(f => ({
        type: String(f.type), id: String(f.id), title: String(f.title || f.id), hash: String(f.hash || ''), at: Number(f.at) || Date.now(),
      }));
      const known = new Set(favs().map(f => f.type + ':' + f.id));
      writeList(FAV_KEY, favs().concat(clean.filter(f => !known.has(f.type + ':' + f.id))).slice(0, 500));
      applyChrome(); route(); toast(u('fav.importOk'));
    }).catch(() => toast(u('fav.importFail')));
    ev.target.value = '';
    return;
  }
  const a = ev.target.dataset.act;
  if (a === 'constellation') { state.constellation = ev.target.value; renderGrid(); }
  else if (a === 'tl-kind') { state.tlKind = ev.target.value; route(); }
  else if (a === 'tl-band') { state.tlBand = ev.target.value; route(); }
  else if (a === 'cat-band') { state.catBand = ev.target.value; route(); }
});
document.addEventListener('keydown', ev => {
  const open = !$('#searchOverlay').hidden;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); open ? closeOverlays() : openSearch(); return; }
  if (ev.key === 'Escape') { if (open) closeOverlays(); else closeModal(); return; }
  if (ev.key === '?' && !open && !typing && !$('#modal').classList.contains('active')) { ev.preventDefault(); showShortcuts(); return; }
  if (open) {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); srSel = Math.max(0, Math.min(srList.length - 1, srSel + (ev.key === 'ArrowDown' ? 1 : -1)));
      $$('#searchResults .sr').forEach((x, i) => x.classList.toggle('sel', i === srSel));
      $$('#searchResults .sr')[srSel]?.scrollIntoView({ block: 'nearest' });
    } else if (ev.key === 'Enter') { ev.preventDefault(); activateSr(srSel); }
  }
});
window.addEventListener('hashchange', () => { closeModal(); closeOverlays(); route(); window.scrollTo({ top: 0, behavior: 'instant' }); });

// ============================================================
// 启动
// ============================================================
state.catLimit = SETTINGS.pageSize;
if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (SETTINGS.theme === 'system') applySettings(); });
applyChrome();
configureArtTimer();
AtlasPlayer.configure({ autoNext: SETTINGS.autoNext, visualBars: SETTINGS.visualBars, defaultVolume: SETTINGS.volume, loop: SETTINGS.loop });
route();
// 首次以「自动轮播」启动时给一次性指引，避免用户不知道顶栏那颗按钮在做什么
if (SETTINGS.portraitSet === 'auto' && SETTINGS.showHints) {
  try {
    if (!localStorage.getItem('atlas-art-hint')) {
      localStorage.setItem('atlas-art-hint', '1');
      setTimeout(() => toast(u('art.autoOn')), 500);
    }
  } catch (e) { /* file:// 下 localStorage 可能不可用 */ }
}
