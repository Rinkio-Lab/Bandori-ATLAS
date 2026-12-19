// === 脚本说明 ===
// 一次性探针：用 Playwright 有头 Chromium 通过 Cloudflare 取回防爬页面
// 用法：node scripts/fetch.mjs；仅在需要重新采集萌娘百科等防爬站时运行
// ================
import { chromium } from 'playwright';
import fs from 'fs';
const targets = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe' });
const ctx = await browser.newContext({ locale:'zh-CN', userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
const page = await ctx.newPage();
for (const t of targets) {
  const [name, url] = t.split('|');
  try {
    const r = await page.goto(url, { waitUntil:'domcontentloaded', timeout:45000 });
    await page.waitForTimeout(2500);
    const html = await page.content();
    const text = await page.evaluate(()=>document.body.innerText);
    fs.writeFileSync(name+'.html', html);
    fs.writeFileSync(name+'.txt', text);
    console.log(name, r?.status(), html.length, text.length, await page.title());
  } catch(e) { console.log(name,'ERR',String(e).slice(0,200)); }
}
await browser.close();
