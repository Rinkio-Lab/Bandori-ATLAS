/**
 * fetch-fonts.mjs — 把中文字体本地化，彻底解决 Windows 上中文回退宋体 / 点阵字重发虚的问题
 *
 * 用法：
 *   node scripts/fetch-fonts.mjs              下载 Noto Sans SC + Noto Serif SC 的可变字体分片并生成 CSS
 *   node scripts/fetch-fonts.mjs --sans-only  只下无衬线正文字体
 *   node scripts/fetch-fonts.mjs --refresh    重新下载全部分片
 *
 * 原理：Google Fonts 用 unicode-range 把 CJK 字体切成 ~100 个 woff2 分片；浏览器只下载页面实际
 *      用到字符所在的分片，因此 offline/file:// 也能用，且不会一次拉整包。
 * 输入：https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@100..900
 *      https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@200..900
 * 输出：assets/fonts/{sans,serif}/*.woff2、assets/css/fonts.css、assets/fonts/LICENSE.txt
 * 许可：Noto Sans SC / Noto Serif SC 依 SIL Open Font License 1.1（OFL）分发，允许打包与再分发；
 *      字体文件不做修改（仅重命名分片），许可证全文随包保留。
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, politeFetch, log } from './common.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FONTS = path.join(ROOT, 'assets', 'fonts');
const CSS_OUT = path.join(ROOT, 'assets', 'css', 'fonts.css');
const refresh = process.argv.includes('--refresh');
const sansOnly = process.argv.includes('--sans-only');
const families = [
  { key: 'sans', css: 'Noto+Sans+SC:wght@100..900', name: 'Atlas Sans SC' },
  ...(sansOnly ? [] : [{ key: 'serif', css: 'Noto+Serif+SC:wght@200..900', name: 'Atlas Serif SC' }]),
];

const cssText = ['/* 自动生成 by scripts/fetch-fonts.mjs — 本地 CJK 字体分片（SIL OFL 1.1） */'];
let total = 0;
for (const fam of families) {
  const dir = path.join(FONTS, fam.key);
  fs.mkdirSync(dir, { recursive: true });
  const url = `https://fonts.googleapis.com/css2?family=${fam.css}&display=swap`;
  const r = await politeFetch(url, { gap: 140, headers: { 'User-Agent': UA, Accept: 'text/css' } });
  const css = await r.text();
  const blocks = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map(m => m[1]);
  log(`${fam.key}: ${blocks.length} 个分片`);
  let n = 0;
  for (const b of blocks) {
    const src = (b.match(/src:\s*url\((https:\/\/[^)]+)\)/) || [])[1];
    const range = (b.match(/unicode-range:\s*([^;]+);/) || [])[1];
    const weight = (b.match(/font-weight:\s*([^;]+);/) || [])[1] || '100 900';
    if (!src || !range) continue;
    const file = `${n.toString().padStart(3, '0')}.woff2`;
    const dest = path.join(dir, file);
    if (refresh || !fs.existsSync(dest)) {
      try {
        const fr = await politeFetch(src, { gap: 60, headers: { 'User-Agent': UA } });
        const buf = Buffer.from(await fr.arrayBuffer());
        fs.writeFileSync(dest, buf);
        total += buf.length;
      } catch (e) { log('  下载失败', src, e.message); continue; }
    }
    cssText.push(`@font-face{font-family:'${fam.name}';font-style:normal;font-weight:${weight.trim()};font-display:swap;src:url('../fonts/${fam.key}/${file}') format('woff2');unicode-range:${range.trim()};}`);
    n++;
  }
  log(`  ${fam.key} 完成 ${n} 片`);
}

const license = `Noto Sans SC / Noto Serif SC — Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'.
Licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org/ / https://scripts.sil.org/OFL).
字体分片由 Google Fonts 提供，未对字形做任何修改，仅供本站离线渲染中文/日文/韩文文本。
`;
fs.writeFileSync(path.join(FONTS, 'LICENSE.txt'), license);
fs.mkdirSync(path.dirname(CSS_OUT), { recursive: true });
fs.writeFileSync(CSS_OUT, cssText.join('\n') + '\n');
log(`完成：CSS ${cssText.length - 1} 条 @font-face，本次下载 ${(total / 1024 / 1024).toFixed(1)} MB → ${path.relative(ROOT, CSS_OUT)}`);
