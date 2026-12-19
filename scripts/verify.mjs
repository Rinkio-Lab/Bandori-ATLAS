/**
 * verify.mjs — 全站自检（Playwright / Chromium）
 *
 * 用法：
 *   npm run verify                       # 需先 npm run serve（默认 8931）
 *   node scripts/verify.mjs --port=8932 # 指定端口
 *   node scripts/verify.mjs --shots     # 同时输出截图到 research/screenshots/v3-*.png
 *
 * 检查项：控制台 / pageerror、破损图片、外部请求（区分「按需上游音频/封面/卡面」与意外请求）、
 *        字体加载、详情弹层、试听按钮、卡面缩略图、五语与主题切换、全站搜索。
 * 依赖：npm i -D playwright；浏览器二进制可用 PLAYWRIGHT_CHROMIUM 环境变量覆盖 executablePath。
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from './common.mjs';

const port = Number((process.argv.find(a => a.startsWith('--port=')) || '').split('=')[1] || 8931);
const shots = process.argv.includes('--shots');
const BASE = `http://127.0.0.1:${port}/index.html`;
const exe = process.env.PLAYWRIGHT_CHROMIUM || 'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
const browser = await chromium.launch({ headless: true, ...(fs.existsSync(exe) ? { executablePath: exe } : {}) });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
const errs = [], external = new Set(), broken = [];
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 180)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message.slice(0, 180)));
page.on('request', r => { if (!r.url().startsWith(`http://127.0.0.1:${port}`) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.add(r.url()); });

const routes = ['characters', 'library', 'settings', 'bands', 'band/roselia', 'band/mygo', 'band/millsage',
  'timeline/world', 'timeline/real', 'timeline/compare', 'birthday', 'lives', 'catalog', 'catalog/onsongs', 'sources', 'about'];
console.log('== 分区 ==');
for (const r of routes) {
  await page.goto(BASE + '#/' + r, { waitUntil: 'networkidle' });
  await page.waitForTimeout(180);
  const info = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.innerText || '',
    len: (document.querySelector('#view')?.innerText || '') + (document.querySelector('#viewChars')?.innerText || ''),
    broken: [...document.querySelectorAll('#view img,#viewChars img')].filter(x => x.complete && x.naturalWidth === 0).map(x => x.getAttribute('src')),
    cards: document.querySelectorAll('.char-card').length,
    rows: document.querySelectorAll('table.data tbody tr').length,
    clickable: document.querySelectorAll('[data-act="detail"]').length,
    thumbs: document.querySelectorAll('.card-thumb').length,
    play: document.querySelectorAll('.play-btn').length,
  }));
  broken.push(...info.broken.map(x => r + ' → ' + x));
  console.log(` ${r.padEnd(20)} h1=${JSON.stringify(info.h1.slice(0, 26))} text=${String(info.len.length).padStart(6)} cards=${String(info.cards).padStart(3)} rows=${String(info.rows).padStart(3)} detail=${String(info.clickable).padStart(3)} thumb=${String(info.thumbs).padStart(3)} play=${String(info.play).padStart(3)}`);
  if (shots) { fs.mkdirSync(path.join(ROOT, 'research', 'screenshots'), { recursive: true }); await page.screenshot({ path: path.join(ROOT, 'research', 'screenshots', 'v3-' + r.replaceAll('/', '-') + '.png') }); }
}
console.log('== 目录分页 ==');
for (const tab of ['cards', 'onsongs', 'oncards', 'onsnaps', 'events']) {
  await page.goto(BASE + '#/catalog', { waitUntil: 'networkidle' });
  await page.click(`[data-act="cat-tab"][data-tab="${tab}"]`);
  await page.waitForTimeout(200);
  const n = await page.evaluate(() => ({ rows: document.querySelectorAll('table.data tbody tr').length, thumbs: document.querySelectorAll('.card-thumb').length, play: document.querySelectorAll('.play-btn').length }));
  console.log(` ${tab.padEnd(10)} rows=${n.rows} 缩略图=${n.thumbs} 试听=${n.play}`);
  if (shots) await page.screenshot({ path: path.join(ROOT, 'research', 'screenshots', 'v3-cat-' + tab + '.png') });
}
console.log('== 交互 ==');
await page.goto(BASE + '#/characters', { waitUntil: 'networkidle' });
console.log(' 角色卡总数', await page.locator('.char-card').count());
await page.locator('.char-card').first().click(); await page.waitForTimeout(150);
console.log(' 角色详情弹层', await page.locator('#modal.active').count(), await page.locator('.modal-header h2').first().innerText());
await page.keyboard.press('Escape');
await page.goto(BASE + '#/catalog', { waitUntil: 'networkidle' });
await page.locator('table.data tbody tr').first().click(); await page.waitForTimeout(150);
console.log(' 目录行详情弹层', await page.locator('#modal.active').count(), await page.locator('.detail-titles h2').first().innerText());
await page.keyboard.press('Escape');
await page.goto(BASE + '#/lives', { waitUntil: 'networkidle' });
await page.locator('table.data tbody tr').first().click(); await page.waitForTimeout(150);
console.log(' Live 行详情弹层', await page.locator('#modal.active').count());
await page.keyboard.press('Escape');
await page.keyboard.press('Control+k'); await page.waitForTimeout(120);
await page.fill('#globalInput', '祥子'); await page.waitForTimeout(250);
console.log(' 全站搜索「祥子」命中', await page.locator('#searchResults .sr').count());
await page.keyboard.press('Escape');
// 语言 / 主题 / 侧栏 / 悬浮菜单 / 播放器 / 资料分类
await page.goto(BASE + '#/settings', { waitUntil: 'networkidle' });
for (const l of ['zh-TW', 'ja', 'en', 'ko', 'zh-CN']) { await page.click(`.set-card [data-act="lang"][data-lang="${l}"]`); await page.waitForTimeout(60); }
await page.click('.set-card [data-act="set"][data-k="theme"][data-v="light"]'); await page.waitForTimeout(120);
console.log(' 设置页语言/主题切换完成 theme=', await page.evaluate(() => document.documentElement.dataset.theme));
await page.click('.set-card [data-act="set"][data-k="theme"][data-v="dark"]');
console.log(' 设置项数', await page.locator('.set-row').count());
await page.click('[data-act="popmenu"][data-menu="more"]'); await page.waitForTimeout(100);
console.log(' 悬浮菜单', await page.locator('#popMore:not([hidden])').count());
await page.keyboard.press('Escape'); await page.click('#content'); await page.waitForTimeout(80);
await page.click('#sbToggle'); await page.waitForTimeout(300);
console.log(' 侧栏折叠', await page.evaluate(() => document.querySelector('#appShell').dataset.collapsed));
await page.click('#sbToggle'); await page.waitForTimeout(300);
await page.goto(BASE + '#/library', { waitUntil: 'networkidle' });
console.log(' 资料分类页卡', await page.locator('.lib-tile').count(), '分类', await page.locator('.lib-nav button').count());
await page.click('.lib-tile .star'); await page.waitForTimeout(100);
console.log(' 置顶', await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-pins') || '[]').length));
await page.goto(BASE + '#/catalog/onsongs', { waitUntil: 'networkidle' });
await page.locator('.play-btn[data-key]').first().click(); await page.waitForTimeout(300);
console.log(' 播放器队列', await page.evaluate(() => AtlasPlayer.state.queue.length), '当前', await page.locator('#plTitle').innerText());
await page.click('[data-act="player-queue"]'); await page.waitForTimeout(120);
console.log(' 队列抽屉', await page.locator('#queueDrawer:not([hidden])').count(), '条目', await page.locator('.qd-item').count());
await page.click('[data-act="player-expand"]'); await page.waitForTimeout(150);
console.log(' 展开播放器', await page.locator('#playerPanel:not([hidden])').count());
await page.click('[data-act="player-expand"]'); await page.click('#plMini'); await page.waitForTimeout(120);
console.log(' 迷你模式', await page.locator('#miniPlayer:not([hidden])').count());
await page.click('#miniPlayer [data-act="player-mini"]');
const fonts = await page.evaluate(() => ({ sans: document.fonts.check('16px "Atlas Sans SC"'), serif: document.fonts.check('16px "Atlas Serif SC"'), family: getComputedStyle(document.body).fontFamily, faces: [...document.fonts].length }));
console.log(' 字体', JSON.stringify(fonts));
console.log('== 汇总 ==');
console.log(' 控制台错误', errs.length, errs.slice(0, 8));
console.log(' 破损图片', broken.length, broken.slice(0, 8));
console.log(' 外部请求(去重)', external.size, [...external].slice(0, 8).map(x => x.slice(0, 110)));
await browser.close();
if (errs.length || broken.length) process.exitCode = 1;
