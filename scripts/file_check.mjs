// === 脚本说明 ===
// QA：验证纯 file:// 双击打开也能工作（无需本地服务）
// 用法：node scripts/file_check.mjs
// 依赖：playwright（npm i -D playwright）；可用 PLAYWRIGHT_CHROMIUM 覆盖浏览器路径
// 检查：数据注入、字体、角色卡、详情弹层、控制台错误。远端封面/卡面按需外链，离线时允许加载失败。
// ================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exe = process.env.PLAYWRIGHT_CHROMIUM || 'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
const browser = await chromium.launch({ headless: true, ...(fs.existsSync(exe) ? { executablePath: exe } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = [], pageerrs = [];
page.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
page.on('pageerror', e => pageerrs.push(e.message.slice(0, 160)));

const url = pathToFileURL(path.join(ROOT, 'index.html')).href;
await page.goto(url + '#/characters', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);
const info = await page.evaluate(() => ({
  atlas: typeof globalThis.ATLAS,
  bc: typeof globalThis.BC_DATA,
  cards: document.querySelectorAll('.char-card').length,
  h1: document.querySelector('h1')?.innerText || '',
  font: document.fonts.check('16px "Atlas Sans SC"'),
  faces: [...document.fonts].length,
  brokenLocal: [...document.querySelectorAll('img')]
    .filter(i => (i.getAttribute('src') || '').startsWith('assets/') && i.complete && i.naturalWidth === 0)
    .map(i => i.getAttribute('src')),
}));
await page.locator('.char-card').first().click();
await page.waitForTimeout(120);
const modal = await page.locator('#modal.active').count();
console.log('file://', url);
console.log(' 数据', info.atlas, info.bc, '· 角色卡', info.cards, '· 字体', info.font, '(' + info.faces + ' faces)');
console.log(' 本地破损图', info.brokenLocal.length, info.brokenLocal.slice(0, 6));
console.log(' 详情弹层', modal);
console.log(' 控制台错误', errs.length, pageerrs.length, errs.slice(0, 4), pageerrs.slice(0, 4));
await browser.close();
if (pageerrs.length || info.cards === 0 || info.brokenLocal.length || !modal) process.exitCode = 1;
