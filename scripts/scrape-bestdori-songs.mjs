/**
 * scrape-bestdori-songs.mjs — 补齐 Bestdori 每首歌曲的详情（试听 ID、制作人员、入手方式、完整难度）
 *
 * 为什么需要：songs/all.7.json 是「汇总表」，不含 bgmId；而 Bestdori 站内试听播放器用的
 *   https://bestdori.com/api/songs/{id}.json  →  bgmId / bgmFile
 *   https://bestdori.com/assets/jp/sound/{bgmId}_rip/{bgmId}.mp3  →  试听音频
 *   https://bestdori.com/assets/jp/musicjacket/musicjacket{N}_rip/assets-star-...-musicjacket{N}-{jacketImage}-jacket.png → 封面
 * 上面三条路径来自 Bestdori 前端 app.js 中的 urlSongMP3 / urlSongJacket 实现（见 docs/数据来源.md）。
 *
 * 用法：
 *   node scripts/scrape-bestdori-songs.mjs            增量（已有 data/raw/bestdori-songs/{id}.json 则跳过）
 *   node scripts/scrape-bestdori-songs.mjs --refresh  全部重下
 *   node scripts/scrape-bestdori-songs.mjs --limit=20 只处理前 20 首（试探用）
 *
 * 输出：data/raw/bestdori-songs/{id}.json、data/raw/bestdori-songs-detail.json（供 build-data.mjs 使用）
 * 合规：限速 ≥70ms/请求，可识别 UA，仅取事实性字段；音频不下载，站内播放时才向上游请求并明确署名。
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, RAW, API, RES, politeFetch, readJSON, writeJSON, log } from './common.mjs';

const DIR = path.join(RAW, 'bestdori-songs');
const OUT = path.join(RAW, 'bestdori-songs-detail.json');
const refresh = process.argv.includes('--refresh');
const limitArg = process.argv.find(a => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : Infinity;
const songs = readJSON(path.join(RAW, 'endpoints', 'songs__all.7.json'), {});
const ids = Object.keys(songs).slice(0, limit);
fs.mkdirSync(DIR, { recursive: true });

/** Bestdori app.js 中 function C(t,e,n) 的等价实现 */
export const jacketUrl = (id, jacket) => {
  const n = 10 * Math.ceil(Number(id) / 10);
  return `${RES}/assets/jp/musicjacket/musicjacket${n}_rip/assets-star-forassetbundle-startapp-musicjacket-musicjacket${n}-${String(jacket || '').toLowerCase()}-jacket.png`;
};
/** Bestdori app.js 中 function d(t,e) 的等价实现 */
export const soundUrl = bgmId => bgmId ? `${RES}/assets/jp/sound/${bgmId}_rip/${bgmId}.mp3` : null;

const detail = {};
let added = 0, cached = 0, failed = 0;
for (const id of ids) {
  const file = path.join(DIR, `${id}.json`);
  let d = refresh ? null : readJSON(file);
  if (d) cached++;
  else {
    try {
      const r = await politeFetch(`${API}/songs/${id}.json`, { gap: 70 });
      d = await r.json();
      writeJSON(file, d);
      added++;
      if (added % 50 === 0) log(`  ${added}/${ids.length} 新增`);
    } catch (e) { failed++; log('  失败', id, e.message); continue; }
  }
  const s = songs[id] || {};
  const jacket = s.jacketImage?.[0] || d.jacketImage?.[0] || '';
  detail[id] = {
    id: Number(id),
    bgmId: d.bgmId || null, bgmFile: d.bgmFile || null,
    sound: soundUrl(d.bgmId),
    jacket: jacketUrl(id, jacket),
    musicTitle: d.musicTitle || null, ruby: d.ruby || null, phonetic: d.phonetic || null,
    lyricist: d.lyricist || null, composer: d.composer || null, arranger: d.arranger || null,
    howToGet: d.howToGet || null, seq: d.seq ?? null, tag: d.tag || null,
    length: d.length ?? null,
    difficulty: Object.fromEntries(Object.entries(d.difficulty || {}).map(([k, v]) => [k, { playLevel: v.playLevel ?? null, notes: d.notes?.[k] ?? null }])),
    achievements: (d.achievements || []).length,
  };
}
writeJSON(OUT, { fetchedAt: new Date().toISOString(), count: Object.keys(detail).length, songs: detail });
log(`完成：新增 ${added} / 缓存 ${cached} / 失败 ${failed}，合计 ${Object.keys(detail).length} 首 → ${path.relative(ROOT, OUT)}`);
