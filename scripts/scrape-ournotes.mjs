/**
 * scrape-ournotes.mjs — 抓取「Our Notes」新团资料（MyGO!!!!! / Ave Mujica / 梦限大MewType / millsage / 一家Dumb Rock!）
 *
 * 用法：
 *   node scripts/scrape-ournotes.mjs                 完整抓取（列表 + 详情 + OtoNote 试听直链）
 *   node scripts/scrape-ournotes.mjs --lists-only    只抓列表页，最快，用于试探有无更新
 *   node scripts/scrape-ournotes.mjs --no-audio      跳过 OtoNote 逐曲详情页（省 25MB 下载）
 *   node scripts/scrape-ournotes.mjs --refresh       忽略本地缓存，全部重下
 *
 * 输入（上游，只读）：
 *   https://ournotes-wiki.xyz/{characters,bands,songs,members,snaps,events,gachas,calendar,about}
 *   https://ournotes-stonebg.cn... 实为 https://ournotes.stonebg.cn/global/zh-CN/music/music-{id}/
 * 输出：
 *   data/raw/ournotes.json          解析后的结构化资料（供 build-data.mjs 生成前端数据）
 *   data/raw/ournotes-pages/*.html  可选，--keep-html 时保存原始页面便于复核
 *
 * 合规：遵守 ournotes-wiki.xyz/robots.txt（不访问 /api/），全站限速 ≥140ms/请求，
 *       UA 带可识别标识；仅取事实性字段与图片路径，版权归原权利人 / 游戏官方所有。
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, RAW, politeFetch, readJSON, writeJSON, log } from './common.mjs';
import { decode, strip, main, cards, kv, pageHead, table, ids, uniq } from './html-utils.mjs';

const WIKI = 'https://ournotes-wiki.xyz';
const OTO = 'https://ournotes.stonebg.cn/global/zh-CN/music';
const OTO_HOME = 'https://ournotes.stonebg.cn/global/zh-CN/music/';
const OUT = path.join(RAW, 'ournotes.json');
const PAGES = path.join(RAW, 'ournotes-pages');
const opts = {
  listsOnly: process.argv.includes('--lists-only'),
  noAudio: process.argv.includes('--no-audio'),
  refresh: process.argv.includes('--refresh'),
  keepHtml: process.argv.includes('--keep-html'),
  visualsOnly: process.argv.includes('--visuals-only'),
};

async function get(url, key) {
  const cache = path.join(PAGES, key + '.html');
  if (!opts.refresh && fs.existsSync(cache)) return fs.readFileSync(cache, 'utf8');
  const r = await politeFetch(url, { gap: 140, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BandoriAtlas/1.0; noncommercial fan archive; incremental)', Accept: 'text/html' } });
  const html = await r.text();
  if (opts.keepHtml) { fs.mkdirSync(PAGES, { recursive: true }); fs.writeFileSync(cache, html); }
  return html;
}
const num = s => { const n = Number(String(s ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : null; };
const colorOf = style => (String(style || '').match(/--c:\s*(#[0-9a-fA-F]{3,8})/) || [])[1] || null;
/** OtoNote 曲库页内嵌的 data-filter-visuals：band[].circleIcon 圆形徽标、band[].icon 透明官方 LOGO。
 *  Our Notes Wiki 的 /img/bands/ 是成员合照，只能当头图，不能当图标。 */
const parseBandVisuals = html => {
  const json = (html.match(/<script type="application\/json" data-filter-visuals="">([\s\S]*?)<\/script>/) || [])[1];
  if (!json) return null;
  try {
    return (JSON.parse(json).band || []).map(b => ({
      id: Number(b.value), bandId: (b.id || '').replace('band-', ''), label: b.label,
      icon: b.icon || '', circleIcon: b.circleIcon || '',
    }));
  } catch { return null; }
};

log('抓取 Our Notes Wiki / OtoNote 资料 …');
const prev = opts.refresh ? {} : readJSON(OUT, {});
if (opts.visualsOnly) {
  const v = parseBandVisuals(await get(OTO_HOME, 'oto-music-list'));
  if (!v || !v.length) { console.error('未解析到乐队徽标数据'); process.exit(1); }
  writeJSON(OUT, { ...prev, bandVisuals: v, counts: { ...(prev.counts || {}), bandVisuals: v.length } });
  log(`只刷新 OtoNote 乐队徽标/LOGO：${v.length} 组 →`, path.relative(ROOT, OUT));
  process.exit(0);
}
const data = { fetchedAt: new Date().toISOString(), wiki: WIKI, oto: OTO, license: '未明示许可 → 归原作者所有；仅引用事实性字段与图片路径，非商业识别性引用' };

// ---------- 列表页 ----------
const listKeys = ['characters', 'bands', 'songs', 'members', 'snaps', 'events', 'gachas', 'calendar', 'about'];
const lists = {};
for (const k of listKeys) {
  const html = await get(`${WIKI}/${k}`, `list-${k}`);
  lists[k] = main(html);
  log(`  list ${k.padEnd(11)} ${(html.length / 1024).toFixed(0)} KB`);
}

// 乐队（列表卡自带简介、成员/卡/留影/曲数量）
data.bands = [];
for (const m of lists.bands.matchAll(/<a class="band-card" href="\/bands\/(\d+)"([^>]*)>([\s\S]*?)<\/a>/g)) {
  const body = m[3];
  const g = re => { const x = re.exec(body); return x ? strip(x[1]) : ''; };
  const meta = [...body.matchAll(/<span>([^<]*)<\/span>/g)].map(x => strip(x[1]));
  data.bands.push({
    id: Number(m[1]), color: colorOf(m[2]),
    img: (body.match(/<img[^>]*src="([^"]*)"/) || [])[1] || '',
    name: g(/<strong>([\s\S]*?)<\/strong>/),
    desc: g(/<span class="band-desc">([\s\S]*?)<\/span>/),
    meta,
    counts: Object.fromEntries(meta.map(s => { const p = s.match(/^(\S+)\s+(\d+)$/); return p ? [p[1], Number(p[2])] : [s, null]; }).filter(x => x[1] !== null)),
  });
}

// 角色（列表卡：头像、印象色、担当、乐队、生日）
data.characters = cards(lists.characters).filter(c => c.kind === 'characters').map(c => ({
  id: c.id, name: c.title, band: c.sub, part: c.rar, birthday: c.num,
  color: colorOf(c.style), img: c.img, fullImg: `/img/characters-full/${c.id}.webp`,
}));
const bandByName = Object.fromEntries(data.bands.map(b => [b.name, b.id]));
data.characters.forEach(c => { c.bandId = bandByName[c.band] ?? null; });

// 歌曲（表格行：封面、标题、乐队、分类、四档难度、物量、时长、实装日）
data.songs = [];
for (const row of (lists.songs.match(/<tbody>([\s\S]*?)<\/tbody>/) || ['', ''])[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
  const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1]);
  if (cells.length < 10) continue;
  const id = Number((cells[0].match(/href="\/songs\/(\d+)"/) || [])[1]);
  if (!id) continue;
  data.songs.push({
    id, title: strip((cells[0].match(/<strong>([\s\S]*?)<\/strong>/) || [])[1]),
    jacket: (cells[0].match(/<img[^>]*src="([^"]*)"/) || [])[1] || '',
    playable: /has-audio/.test(cells[0]),
    band: strip(cells[1]), bandId: bandByName[strip(cells[1])] ?? null,
    cat: strip(cells[2]),
    levels: { easy: num(cells[3]), normal: num(cells[4]), hard: num(cells[5]), expert: num(strip(cells[6])) },
    notes: num(cells[7]), duration: strip(cells[8]), date: strip(cells[9]),
  });
}

// 成员卡 / 留影（列表卡：卡面图、稀有度、属性、综合力、角色名）
const parseArt = (list, kind) => cards(list).filter(c => c.kind === kind).map(c => ({
  id: c.id, title: c.title, characters: c.sub, rarity: c.rar, attr: c.attr,
  power: num(c.num), color: colorOf(c.style), img: c.img,
}));
data.members = parseArt(lists.members, 'members');
data.snaps = parseArt(lists.snaps, 'snaps');

// 活动 / 卡池 / 日历（表格 + 时间线条目）
const rows = html => table(html).filter(r => r.length >= 3);
data.events = rows(lists.events).slice(1).map(r => ({ name: r[0], start: r[1], end: r[2], song: r[3] || '' }));
data.gachas = rows(lists.gachas).slice(1).map(r => ({ name: r[0], start: r[1], end: r[2], note: r[3] || '' }));
data.calendar = [...lists.calendar.matchAll(/<div class="tl-item">([\s\S]*?)<\/div>\s*<\/div>/g)].map(m => ({
  kind: strip((m[1].match(/<span class="tl-kind[^"]*">([\s\S]*?)<\/span>/) || [])[1]),
  title: strip((m[1].match(/<a [^>]*>([\s\S]*?)<\/a>/) || [])[1]),
  href: (m[1].match(/href="([^"]*)"/) || [])[1] || '',
  date: strip((m[1].match(/<span class="tl-date">([\s\S]*?)<\/span>/) || [])[1]),
}));

data.bandVisuals = parseBandVisuals(await get(OTO_HOME, 'oto-music-list')) || (prev.bandVisuals || []);
log(`  OtoNote 乐队徽标/LOGO ${data.bandVisuals.length} 组`);

log(`  列表：${data.bands.length} 团 / ${data.characters.length} 角色 / ${data.songs.length} 曲 / ${data.members.length} 卡 / ${data.snaps.length} 留影`);

// ---------- 详情页 ----------
if (!opts.listsOnly) {
  // 角色详情：档案字段、名言、简介、关联成员卡与留影
  for (const c of data.characters) {
    const html = await get(`${WIKI}/characters/${c.id}`, `char-${c.id}`);
    const body = main(html);
    const d = kv(body);
    c.fields = d;
    c.band = d['所属乐队'] || c.band;
    c.bandId = bandByName[c.band] ?? c.bandId;
    c.part = d['担当'] || c.part;
    c.birthday = d['生日'] || c.birthday;
    c.height = d['身高'] || '';
    c.constellation = d['星座'] || '';
    c.blood = d['血型'] || '';
    c.cv = (d['声优'] || '').replace(/^CV\.?\s*/, '');
    c.school = d['学校'] || '';
    c.hobby = d['爱好'] || '';
    c.food = d['喜欢的食物'] || '';
    c.color = d['应援色'] || c.color;
    c.catch = strip((body.match(/<p class="catch">([\s\S]*?)<\/p>/) || [])[1]);
    const prof = (body.match(/<div class="prof-txt">([\s\S]*?)<\/div>/) || [])[1] || '';
    c.intro = strip((prof.match(/<p>([\s\S]*?)<\/p>/g) || []).pop() || '');
    const rel = cards(body);
    c.memberCards = rel.filter(x => x.kind === 'members').map(x => x.id);
    c.snapCards = rel.filter(x => x.kind === 'snaps').map(x => x.id);
    const ld = (html.match(/<script type="application\/ld\+json">(\{[^<]*"@type":"ProfilePage"[\s\S]*?)<\/script>/) || [])[1];
    try { const j = JSON.parse(ld); c.intro = c.intro || j.mainEntity?.description || ''; c.altName = j.mainEntity?.alternateName || ''; } catch { }
  }
  log(`  角色详情 ${data.characters.length} 份`);

  // 歌曲详情：演唱 / 作词 / 作曲 / 编曲 / 实装日 / 四档难度与音符数
  for (const s of data.songs) {
    const html = await get(`${WIKI}/songs/${s.id}`, `song-${s.id}`);
    const body = main(html);
    const d = kv(body);
    s.staff = { vocal: d['演唱'] || '', lyricist: d['作词'] || '', composer: d['作曲'] || '', arranger: d['编曲'] || '' };
    s.cat = d['分类'] || s.cat;
    s.releaseDate = d['实装日'] || s.date;
    s.difficulty = table(body).slice(1).map(r => ({ level: r[0], playLevel: num(r[1]), notes: num(r[2]) }));
    s.related = ids(body, 'songs').filter(x => x !== s.id);
  }
  log(`  歌曲详情 ${data.songs.length} 份`);

  // OtoNote 逐曲详情页：站内试听音频直链（m4a）。仅取 URL，不下载音频。
  data.otoAudio = { ...(prev.otoAudio || {}) };
  if (!opts.noAudio) {
    let got = 0;
    for (const s of data.songs) {
      if (data.otoAudio[s.id]) continue;
      try {
        const html = await get(`${OTO}/music-${s.id}/`, `oto-music-${s.id}`);
        const u = (html.match(/<audio[^>]*data-song-audio[^>]*src="([^"]*\.(?:m4a|mp3|ogg))"/) || [])[1]
          || (html.match(/data-song-audio[^>]{0,200}/) || [''])[0].match(/src="([^"]+)"/)?.[1]
          || (html.match(/href="([^"]*\/media\/music\/[^"]*\.(?:m4a|mp3))"/) || [])[1];
        if (u) { data.otoAudio[s.id] = u.startsWith('http') ? u : 'https://ournotes.stonebg.cn' + u; got++; }
      } catch (e) { log('  OtoNote 跳过', s.id, e.message); }
    }
    log(`  OtoNote 试听直链：新增 ${got}，合计 ${Object.keys(data.otoAudio).length}`);
  }
}

// ---------- 输出 ----------
data.counts = {
  bands: data.bands.length, characters: data.characters.length, songs: data.songs.length,
  members: data.members.length, snaps: data.snaps.length, events: data.events.length,
  gachas: data.gachas.length, calendar: data.calendar.length, audio: Object.keys(data.otoAudio || {}).length,
  bandVisuals: (data.bandVisuals || []).length,
};
writeJSON(OUT, data);
log('完成 →', path.relative(ROOT, OUT), JSON.stringify(data.counts));
