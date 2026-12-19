/**
 * 离线重建前端数据（不联网）
 *   node scripts/build-data.mjs
 * 输入：data/raw/endpoints/*.json、data/raw/characters/*.json、data/raw/ournotes.json、
 *       data/raw/bestdori-songs-detail.json、data/raw/anniv.json、assets/data/core.js
 * 输出：assets/data/bestdori.js、catalog.js、ournotes.js、song-meta.js、anniv.js、atlas-extra.js
 * 由 update.mjs 自动调用，也可单独运行。
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, RAW, ENDPOINTS_DIR, CHARS_DIR, PUBLIC_DATA, IMG, endpointFile, charFile,
  readJSON, ensure, log, manifest,
} from './common.mjs';

ensure(PUBLIC_DATA);
const E = k => readJSON(endpointFile(k), {});
const bandsMain = E('bands/main.1.json');
const bandsAll = E('bands/all.1.json');
const allChars = E('characters/all.5.json');
const songsRaw = E('songs/all.7.json');
const eventsRaw = E('events/all.5.json');
const cardsRaw = E('cards/all.5.json');
const costumesRaw = E('costumes/all.5.json');
const gachaRaw = E('gacha/all.5.json');
const charIds = fs.readdirSync(CHARS_DIR).filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));

const L = a => Array.isArray(a) ? a.map(x => x ?? null) : null;
const ts = a => { const v = Array.isArray(a) ? a[0] : a; return v ? Number(v) : null; };
const has = (rel) => fs.existsSync(path.join(IMG, rel));

// ---- 角色：详情 + 资源路径 + Live2D 链接 ----
const characters = {};
for (const id of charIds) {
  const c = readJSON(charFile(id));
  if (!c) continue;
  const portrait = has(`portraits/${id}.png`) ? `assets/img/portraits/${id}.png` : null;
  const icon = has(`icons/${id}.png`) ? `assets/img/icons/${id}.png` : null;
  const live2d = [];
  const seen = new Set();
  for (const season of Object.values(c.seasonCostumeListMap?.entries || {})) {
    for (const e of season.entries || []) {
      const n = e.live2dAssetBundleName;
      if (!n || seen.has(n)) continue;
      seen.add(n);
      live2d.push({
        name: n, costumeType: e.costumeType || '', seasonType: e.seasonType || '',
        viewer: `https://bestdori.com/tool/live2d/asset/jp/live2d/chara/${n}`,
        buildData: `https://bestdori.com/assets/jp/live2d/chara/${n}_rip/buildData.asset`,
      });
    }
  }
  const p = c.profile || {};
  characters[id] = {
    id: Number(id), type: c.characterType, name: L(c.characterName), first: L(c.firstName), last: L(c.lastName),
    ruby: L(c.ruby), bandId: c.bandId || 0, color: c.colorCode || null, defaultCostumeId: c.defaultCostumeId || null,
    profile: Object.keys(p).length ? {
      cv: L(p.characterVoice), fav: L(p.favoriteFood), hate: L(p.hatedFood), hobby: L(p.hobby),
      intro: L(p.selfIntroduction), school: L(p.school), year: L(p.schoolYear), cls: L(p.schoolCls),
      part: p.part || null, birthday: p.birthday || null, constellation: p.constellation || null,
      height: p.height || null,
    } : null,
    portrait, icon, portraitRemote: `https://bestdori.com/assets/jp/ui/character_kv_image/${id.padStart(3, '0')}_rip/image.png`,
    iconRemote: `https://bestdori.com/res/icon/chara_icon_${id}.png`,
    live2d,
  };
}

const bands = {};
for (const [id, b] of Object.entries(bandsMain)) {
  bands[id] = {
    id: Number(id), name: L(b.bandName),
    icon: has(`band-icons/${id}.svg`) ? `assets/img/band-icons/${id}.svg` : null,
    logoL: has(`band-logos/${id}_L.png`) ? `assets/img/band-logos/${id}_L.png` : null,
    logoS: has(`band-logos/${id}_S.png`) ? `assets/img/band-logos/${id}_S.png` : null,
  };
}

const meta = {
  generated: new Date().toISOString(),
  manifestGenerated: manifest().generated,
  counts: {
    characters: Object.keys(characters).length, mainBands: Object.keys(bands).length,
    bandsAll: Object.keys(bandsAll).length, charactersAll: Object.keys(allChars).length,
    songs: Object.keys(songsRaw).length, events: Object.keys(eventsRaw).length,
    cards: Object.keys(cardsRaw).length, costumes: Object.keys(costumesRaw).length, gacha: Object.keys(gachaRaw).length,
    live2d: Object.values(characters).reduce((n, c) => n + c.live2d.length, 0),
    portraits: Object.values(characters).filter(c => c.portrait).length,
  },
  sources: {
    api: 'https://bestdori.com/api/', site: 'https://bestdori.com/',
    copyright: '角色数据来自 Bestdori 公开 API；立绘、图标、LOGO 与 Live2D 资源版权归原作者 / Bushiroad Inc. 所有，本站仅作非商业识别性引用。',
  },
};

function dump(file, varName, obj) {
  const p = path.join(PUBLIC_DATA, file);
  fs.writeFileSync(p, `/* 自动生成，请勿手改。来源见 assets/data/atlas-extra.js 与 docs/ */\nglobalThis.ATLAS = globalThis.ATLAS || {};\nATLAS.${varName} = ${JSON.stringify(obj)};\n`);
  log(file, (fs.statSync(p).size / 1024).toFixed(0) + ' KB');
}

// ---- 与考据数据（core.js）的关联 ----
const coreText = fs.readFileSync(path.join(PUBLIC_DATA, 'core.js'), 'utf8');
const coreMembers = JSON.parse(coreText.match(/BC_DATA\.members = (.*);/)[1]);
const coreBands = JSON.parse(coreText.match(/BC_DATA\.bands = (.*);/)[1]);
const norm = s => String(s || '').toLowerCase().replace(/[\s·・.'’＊*!！,，、\-_]/g, '').replace(/[（）()]/g, '');
const byEn = new Map(), byJa = new Map();
for (const [id, c] of Object.entries(characters)) {
  if (c.name?.[1]) byEn.set(norm(c.name[1]), Number(id));
  if (c.name?.[0]) byJa.set(norm(c.name[0]), Number(id));
}
const memberToBd = {}, bdToMember = {};
for (const m of coreMembers) {
  const id = byEn.get(norm(m.name.en)) || byJa.get(norm(m.name.ja)) || byEn.get(norm(m.title));
  if (id) { memberToBd[m.id] = id; bdToMember[id] = m.id; }
}
const BAND_BD = {
  'poppin-party': 1, 'afterglow': 2, 'pastel-palettes': 4, 'roselia': 5,
  'hello-happy-world': 3, 'raise-a-suilen': 18, 'morfonica': 21, 'mygo': 45,
  'ave-mujica': 46, 'yumemita': null, 'millsage': null, 'ikka-dumb-rock': null,
};
/** 12 团的规范名：优先官方 API 五语名，缺的用官方中文版 / 已核实译名补齐 */
const ZH_FIX = {
  'hello-happy-world': { zh: 'Hello, Happy World!', note: '官方中文沿用英文表记；日版为「ハロー、ハッピーワールド！」' },
  'mygo': { ko: 'MyGO!!!!!' },
  'ave-mujica': { zhAlias: '颂乐人偶' },
  'yumemita': { zh: '梦限大MewType', ja: '夢限大みゅーたいぷ', ko: '무한대 뮤타입', note: '中文版官方译名「梦限大MewType」' },
  'millsage': { zh: 'millsage', ja: 'millsage（ミルサージュ）', ko: '밀리지', note: '官方未公布中文译名；中文版沿用 millsage（日文读音 ミルサージュ）' },
  'ikka-dumb-rock': { zh: '一家Dumb Rock!', ja: '一家Dumb Rock!（いっかだんらん）', ko: '잇카 덤브 록!', note: '中文版官方名「一家Dumb Rock!」' },
};
const bandNames = {};
for (const b of coreBands) {
  const bid = BAND_BD[b.slug];
  const api = bid ? bandsMain[String(bid)]?.bandName : null;
  const fix = ZH_FIX[b.slug] || {};
  const clean = s => typeof s === 'string' ? s.replace(/！/g, '!').replace(/，/g, ',') : null;
  bandNames[b.slug] = {
    bdId: bid,
    ja: clean(api?.[0]) || fix.ja || b.label.ja,
    en: clean(api?.[1]) || b.name,
    zht: clean(api?.[2]) || b.label.zh,
    zh: fix.zh || clean(api?.[3]) || b.label.zh || b.name,
    ko: clean(api?.[4]) || fix.ko || b.label.ko || b.name,
    zhAlias: fix.zhAlias || null,
    note: fix.note || null,
  };
}
log('links: memberToBd', Object.keys(memberToBd).length, '/', coreMembers.length, '· bands', Object.keys(bandNames).length);
dump('bestdori.js', 'bd', { meta, characters, bands, bandsAll, bandNames, bandLink: BAND_BD, memberToBd, bdToMember });

// ---- 大型目录：歌曲 / 活动 / 卡面 / 服装 / 卡池 ----
const songs = Object.entries(songsRaw).map(([id, s]) => ({
  id: Number(id), tag: s.tag, bandId: s.bandId || 0, title: L(s.musicTitle),
  jacket: Array.isArray(s.jacketImage) ? s.jacketImage[0] : null,
  at: ts(s.publishedAt), length: s.length || null, bpm: s.bpm?.[0]?.[0]?.bpm || null,
  levels: Object.values(s.difficulty || {}).map(d => d.playLevel).filter(Boolean),
}));
const events = Object.entries(eventsRaw).map(([id, e]) => ({
  id: Number(id), type: e.eventType, name: L(e.eventName), at: ts(e.startAt), end: ts(e.endAt),
  characters: (e.characters || []).map(c => c.characterId), cards: e.rewardCards || [],
  asset: e.assetBundleName || null,
}));
const cards = Object.entries(cardsRaw).map(([id, c]) => ({
  id: Number(id), characterId: c.characterId, rarity: c.rarity, attribute: c.attribute,
  prefix: L(c.prefix), at: ts(c.releasedAt), res: c.resourceSetName || null,
}));
const costumes = Object.entries(costumesRaw).map(([id, c]) => ({
  id: Number(id), characterId: c.characterId, description: L(c.description), at: ts(c.publishedAt), asset: c.assetBundleName || null,
}));
const gacha = Object.entries(gachaRaw).map(([id, g]) => ({
  id: Number(id), name: L(g.gachaName), type: g.type, at: ts(g.publishedAt), end: ts(g.closedAt),
  cards: g.newCards || [],
}));
dump('catalog.js', 'catalog', { songs, events, cards, costumes, gacha });

// ---- 追加来源 / 抓取日志（分类信息在这里定义，UI 只负责分组展示） ----
// ---- Our Notes 新团资料（Our Notes Wiki + OtoNote）----
const onRaw = readJSON(path.join(RAW, 'ournotes.json'), null);
if (onRaw) {
  const local = (cat, id, ext = 'webp') => {
    const rel = `assets/img/on/${cat}/${id}.${ext}`;
    return fs.existsSync(path.join(ROOT, rel)) ? rel : null;
  };
  const media = {};
  for (const [k, list, cat, ext] of [
    ['characters', onRaw.characters, 'characters'], ['charactersFull', onRaw.characters, 'characters-full'],
    ['bands', onRaw.bands, 'bands'], ['bandsSm', onRaw.bands, 'bands-sm'],
    ['songs', onRaw.songs, 'songs'], ['members', onRaw.members, 'members'], ['snaps', onRaw.snaps, 'snaps'],
    ['bandIcons', onRaw.bandVisuals, 'band-icons', 'png'], ['bandLogos', onRaw.bandVisuals, 'band-logos'],
  ]) {
    media[k] = Object.fromEntries((list || []).map(x => [x.id, local(cat, x.id, ext)]).filter(([, v]) => v));
  }
  const on = {
    meta: { fetchedAt: onRaw.fetchedAt, wiki: onRaw.wiki, oto: onRaw.oto, license: onRaw.license, counts: onRaw.counts, media: Object.fromEntries(Object.entries(media).map(([k, v]) => [k, Object.keys(v).length])) },
    bands: onRaw.bands, characters: onRaw.characters, songs: onRaw.songs,
    members: onRaw.members, snaps: onRaw.snaps, events: onRaw.events || [],
    gachas: onRaw.gachas || [], calendar: onRaw.calendar || [],
    otoAudio: onRaw.otoAudio || {}, media,
  };
  dump('ournotes.js', 'on', on);
}

// ---- Bestdori 歌曲详情：试听音频、封面、制作人员、难度 ----
const sd = readJSON(path.join(RAW, 'bestdori-songs-detail.json'), null);
if (sd) {
  const songs = {};
  for (const [id, d] of Object.entries(sd.songs || {})) {
    songs[id] = {
      bgmId: d.bgmId, bgmFile: d.bgmFile, sound: d.sound, jacket: d.jacket,
      lyricist: d.lyricist, composer: d.composer, arranger: d.arranger,
      howToGet: d.howToGet, ruby: d.ruby, phonetic: d.phonetic,
      difficulty: d.difficulty, achievements: d.achievements,
    };
  }
  dump('song-meta.js', 'songMeta', { fetchedAt: sd.fetchedAt, count: sd.count, songs });
}

const extraSources = [
  { id: 'BD1', cat: 'api', title: 'Bestdori 公开 API（角色详情 / 乐队 / 汇总）', author: 'Bestdori（bestdori.com）', url: 'https://bestdori.com/api/characters/all.5.json', kind: '公开 API', date: '2026-12-12', license: '未明示许可 → 著作权归原作者所有；仅引用事实性字段与链接', use: '41 位主线角色的姓名、生日、担当、声优、学校、自我介绍、印象色、Live2D 服装清单；8 支主线乐队与 114 支关联乐队名', method: 'Node 增量脚本：SHA-256 内容哈希比对 + 限速 GET（≥140ms/请求），只取变化项', note: '另有 /api/bands/main.1.json、/api/bands/all.1.json；原项目快照 2026-08-12' },
  { id: 'BD2', cat: 'api', title: 'Bestdori 目录 API（歌曲 / 活动 / 卡面 / 服装 / 卡池）', author: 'Bestdori（bestdori.com）', url: 'https://bestdori.com/api/songs/all.7.json', kind: '公开 API', date: '2026-12-12', license: '未明示许可 → 著作权归原作者所有；仅引用事实性字段与链接', use: '834 首歌曲、352 个活动、2524 张卡面、2476 套服装、2200 个卡池的多语言名称与日期；用于全站全文检索', method: 'Node 增量脚本一次性取回并生成紧凑目录（assets/data/catalog.js）', note: '另有 events/all.5.json、cards/all.5.json、costumes/all.5.json、gacha/all.5.json' },
  { id: 'BD3', cat: 'image', title: 'Bestdori 静态资源（立绘 KV / 角色图标 / 乐队徽标与 LOGO）', author: 'BanG Dream! Project / Bushiroad Inc.；由 Bestdori 托管', url: 'https://bestdori.com/assets/jp/ui/character_kv_image/001_rip/image.png', kind: '图片资源', date: '2026-12-12', license: '未明示许可 → 图片版权归原作者 / Bushiroad Inc. 所有，本站仅作非商业识别性引用并署名', use: '40 张角色主视觉立绘、40 枚头像、8 支乐队的 SVG 图标与 L/S 两版 LOGO，本地留存于 assets/img/', method: 'HEAD 校验 Content-Type 与 ETag 后增量下载；上游对缺失资源返回 200 text/html，已按类型排除', note: '/res/icon/chara_icon_{id}.png · /res/icon/band_{id}.svg · /assets/jp/band/logo/{id:03d}_rip/logoL.png' },
  { id: 'LG1', cat: 'project', title: 'BestDORI 旧项目（角色浏览器 v2.0 完整包）', author: '本项目原作者（Linko / AI Assistant）', url: 'https://bestdori.com/', kind: '本地旧项目', date: '2026-08-12', license: '原项目文件未声明许可 → 归原作者所有；本仓库保留完整副本于 legacy/BestDORI/', use: 'UI 与主交互的基准：深色/浅色变量、顶栏语言切换、日期与近期生日条、筛选工具条、乐队标签、立绘卡片网格、详情弹窗、5 语语言包；40 位角色初版数据快照', method: '原目录只读复制，未修改任何原文件；其 README / 爬虫脚本 / 单文件 HTML / 三个 JSON 全部保留', note: '旧爬虫 bestdori_crawler.py 的 ID 范围 1–40 已被新的增量脚本取代' },
  { id: 'LG2', cat: 'project', title: 'CiRCLE 年譜 v0.9（考据双线编年史）', author: '本项目（2026-12-12 构建）', url: 'https://zhuanlan.zhihu.com/p/1960570706237587885', kind: '本地旧项目', date: '2026-12-12', license: '汇编内容依所引来源许可；未明示部分归原作者所有', use: '作为附属功能融入：世界观 / 现实双线时间线、12 团聚焦、生日倒计时、Live 档案、参考文献、五语字典、纸张档案风格', method: '旧版文件完整保留于 legacy/chronicle-v1/，数据文件直接复用', note: '原 20 条来源与 17 条抓取日志见「参考文献」页' },
  { id: 'GH1', cat: 'project', title: 'bestdori-api / bestdori-Downloader', author: 'WindowsSov8forUs / Electronicute', url: 'https://github.com/WindowsSov8forUs/bestdori-api', kind: '开源参考', date: '2026-12-12', license: '依各自仓库许可；本站仅链接，未引入代码', use: '旧项目 README 列出的 API 封装与 Unity AssetBundle 转换工具，用于说明 buildData.asset 的用途', method: '仅引用旧项目 README 中的链接', note: 'https://github.com/Electronicute/bestdori-Downloader' },
  { id: 'BD4', cat: 'api', title: 'Bestdori 逐曲详情 API 与站内试听资源', author: 'Bestdori（bestdori.com）', url: 'https://bestdori.com/api/songs/1.json', kind: '公开 API + 音频 / 封面资源', date: '2026-12-12', license: '未明示许可 → 归原作者所有；音频与封面版权归 BanG Dream! Project / Bushiroad Inc.，本站仅在用户点按试听时按需引用并署名', use: '834 首歌曲的 bgmId、bgmFile、作词 / 作曲 / 编曲、入手方式、四档难度与音符数；站内「试听」按钮与歌曲详情弹层', method: 'scripts/scrape-bestdori-songs.mjs 限速增量抓取；音频 URL /assets/jp/sound/{bgmId}_rip/{bgmId}.mp3 与封面 URL 规则来自 Bestdori 前端 app.js 的 urlSongMP3 / urlSongJacket 实现', note: '不下载音频文件，preload="none"，仅在用户主动点击时向上游请求；封面同样按需加载' },
  { id: 'ON1', cat: 'fan', title: 'BanG Dream! Our Notes 中文 Wiki（ournotes-wiki.xyz）', author: 'Our Notes Wiki  maintainers', url: 'https://ournotes-wiki.xyz/', kind: '静态粉丝资料库', date: '2026-12-12', license: '站点声明「非官方粉丝站点，游戏数据与素材版权归原权利人所有」→ 未明示许可，归原作者所有；仅引用事实性字段与识别性图片', use: '5 支新团（MyGO!!!!! / Ave Mujica / 梦限大MewType / millsage / 一家Dumb Rock!）的 25 位角色档案与立绘、97 首乐曲、81 张成员卡、85 张留影、活动 / 卡池 / 日历；/img/bands/ 成员合照仅作乐队头图', method: 'scripts/scrape-ournotes.mjs 遵守 robots.txt（不访问 /api/），限速 ≥140ms/请求解析静态页；scripts/fetch-media.mjs 按 ETag 增量本地化图片', note: '官方徽标与 LOGO 实际来自 OtoNote 的 data-filter-visuals（见 ON2），该站合照不是图标；图片本地留存于 assets/img/on/' },
  { id: 'ON2', cat: 'fan', title: 'OtoNote（ournotes.stonebg.cn）', author: 'OtoNote 玩家资料站', url: 'https://ournotes.stonebg.cn/global/zh-CN/', kind: '多语玩家资料站 + 试听', date: '2026-12-12', license: '未明示许可 → 归原作者所有；仅引用公开页面中的试听直链与事实性字段', use: 'Our Notes 曲库的 song audio 直链（/content/releases/.../media/music/*.m4a）、5 支新团的圆形徽标 PNG 与 250×140 透明官方 LOGO（曲库页内嵌 data-filter-visuals 的 band[].circleIcon / band[].icon）、多语 /global/{lang}/ 路由思路', method: 'scripts/scrape-ournotes.mjs 逐曲读取详情页 <audio data-song-audio> 的 src（只存 URL 不下载音频）；--visuals-only 只刷新徽标映射；scripts/fetch-media.mjs 本地化到 assets/img/on/band-icons|band-logos', note: '灵感功能：曲目试听、卡牌网格、活动倒计时、生日条、图片图集分类；网站以此解决了「合照当图标」的问题' },
  { id: 'OF1', cat: 'project', title: 'Noto Sans SC / Noto Serif SC 字体（Google Fonts）', author: 'Adobe / Google；SIL Open Font License 1.1', url: 'https://fonts.google.com/noto/specimen/Noto+Sans+SC', kind: '开源字体', date: '2026-12-12', license: 'SIL OFL 1.1（允许打包与再分发，保留版权声明）', use: '本地打包的 CJK 可变字体分片，解决 Windows 下中文回退点阵宋体、字重发虚、五语字形不统一的问题', method: 'scripts/fetch-fonts.mjs 下载 unicode-range 分片到 assets/fonts/ 并生成 assets/css/fonts.css（浏览器按需加载分片）', note: '许可证全文见 assets/fonts/LICENSE.txt；字体文件未做任何字形修改' },
  { id: 'OF2', cat: 'official', title: 'BanG Dream! 官网 11 周年成员立绘与官方乐队 LOGO', author: '© BanG Dream! Project / © Bushiroad Inc.（bang-dream.com）', url: 'https://bang-dream.com/', kind: '官方图片素材', date: '2026-12-19', license: '官网未明示再分发许可 → 图片版权归原作者所有；本站仅作非商业识别性引用并署名，不主张任何权利，不用于商业用途', use: '第二套立绘「11周年」：60 张 1100×1400 RGBA 官方立绘（12 团 × 5 人），供全站套装切换与自动轮播；12 张官方无损 LOGO 用于乐队名签', method: '用户提供官网素材归档包，scripts/import-anniv.mjs 离线解包、按罗马字 slug 自动映射到项目角色 ID、只保留 WebP 版；scripts/build-data.mjs 生成 assets/data/anniv.js', note: '素材未做任何修改（未裁剪 / 未重绘 / 未压缩二次编码），仅重命名归档；与既有 Bestdori / Our Notes 立绘并存为两套，可全局同步切换；版权与下架方式见 NOTICE.md、THIRD_PARTY_ASSETS.md。二次创作请另行遵守 Bushiroad 官方二次创作规范' },
];
const extraLogs = [
  ['2026-12-12', '增量探测', '40 位角色详情逐一 SHA 对比上游：40/40 完全一致；bands/main.1.json 无变化。'],
  ['2026-12-12', '增量探测', 'bands/all.1.json 由 110 支增至 114 支（新增 108–111），11 支乐队的多语言名有补充。'],
  ['2026-12-12', '增量探测', 'characters/all.5.json 共 268 位角色，其中 41 位带 bandId；较旧浏览器新增 601 奥沢美咲（another）。'],
  ['2026-12-12', '资源核对', '立绘 KV / 头像 / 乐队图标 / LOGO 的 HEAD 探测完成，缺失资源按 Content-Type 软 404 排除。'],
  ['2026-12-12', '目录取回', '歌曲 834、活动 352、卡面 2524、服装 2476、卡池 2200 生成紧凑目录供全文检索。'],
  ['2026-12-12', '新团补齐', 'Our Notes 中文 Wiki 抓回 5 团 / 25 角色 / 97 曲 / 81 成员卡 / 85 留影，含角色立绘与官方 LOGO。'],
  ['2026-12-12', '试听接入', 'Bestdori 逐曲详情 API 取回 834 首 bgmId 与制作人员；对照前端 app.js 确认试听 / 封面 URL 规则。'],
  ['2026-12-12', '字体本地化', 'Noto Sans SC / Noto Serif SC 的 OFL 可变字体分片落地，CSS 按 unicode-range 按需加载。'],
];
// ---- 旧项目的 5 语语言包打包成 JS，避免 fetch（可直接 file:// 打开） ----
const langDir = path.join(ROOT, 'lang');
const extra = readJSON(path.join(langDir, 'extra.json'), {});
const ui = {};
for (const f of fs.readdirSync(langDir).filter(f => f.endsWith('.json') && f !== 'extra.json')) {
  const code = f.replace('.json', '');
  ui[code] = readJSON(path.join(langDir, f), {});
}
for (const [key, vals] of Object.entries(extra)) {
  for (const code of Object.keys(ui)) if (vals[code]) ui[code][key] = vals[code];
}
dump('ui-strings.js', 'ui', ui);

// ---- 11 周年官方第二套立绘与无损 LOGO（由 import-anniv.mjs 生成映射） ----
const annivRaw = readJSON(path.join(RAW, 'anniv.json'), null);
if (annivRaw) {
  const pick = m => Object.fromEntries(Object.entries(m || {}).filter(([, rel]) => fs.existsSync(path.join(ROOT, rel))));
  const characters = pick(annivRaw.characters), logos = pick(annivRaw.logos);
  dump('anniv.js', 'anniv', {
    meta: {
      source: annivRaw.source, holder: annivRaw.holder, license: annivRaw.license,
      dimensions: annivRaw.dimensions, setId: annivRaw.setId, setLabel: annivRaw.setLabel,
      importedAt: annivRaw.importedAt,
      counts: { characters: Object.keys(characters).length, logos: Object.keys(logos).length },
    },
    characters, logos,
  });
}

dump('atlas-extra.js', 'extra', { sources: extraSources, logs: extraLogs, sourceCategories: [
  { id: 'all', zh: '全部', zht: '全部', en: 'All', ja: 'すべて', ko: '전체' },
  { id: 'api', zh: '数据 API', zht: '資料 API', en: 'Data APIs', ja: 'データ API', ko: '데이터 API' },
  { id: 'image', zh: '图片与版权', zht: '圖片與版權', en: 'Images & rights', ja: '画像・権利', ko: '이미지·권리' },
  { id: 'research', zh: '考据与百科', zht: '考據與百科', en: 'Research & wikis', ja: '考証・百科', ko: '고증·백과' },
  { id: 'fan', zh: '粉丝资料库', zht: '粉絲資料庫', en: 'Fan databases', ja: 'ファンDB', ko: '팬 데이터베이스' },
  { id: 'news', zh: '新闻与公告', zht: '新聞與公告', en: 'News', ja: 'ニュース', ko: '뉴스' },
  { id: 'official', zh: '官方', zht: '官方', en: 'Official', ja: '公式', ko: '공식' },
  { id: 'project', zh: '项目与开源', zht: '專案與開源', en: 'Projects & OSS', ja: 'プロジェクト', ko: '프로젝트' },
] });
