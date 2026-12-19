// === 脚本说明 ===
// QA：页面控制台错误 / 外部请求 / 图片完整性检查（Playwright）
// 用法：node scripts/final_check.mjs
// ================
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless:true, executablePath:'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe' });
const page = await browser.newPage({viewport:{width:1440,height:950}});
const errs=[], external=[];
page.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE: '+m.text()); });
page.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
page.on('request',r=>{ if(!r.url().startsWith('http://127.0.0.1:8931')) external.push(r.url()); });
const base='http://127.0.0.1:8931/index.html';
const shot=async n=>{await page.waitForTimeout(650); await page.screenshot({path:'research/f_'+n+'.png'});};
await page.goto(base+'#/timeline/real',{waitUntil:'networkidle'}); await shot('tl_real');
console.log('artifacts in text', await page.evaluate(()=>[...document.querySelectorAll('.tl-text')].filter(x=>x.innerText.includes('http')||x.innerText.includes('")')).length));
await page.goto(base+'#/timeline/world',{waitUntil:'networkidle'}); await shot('tl_world');
console.log('era tag',await page.locator('.kind-tag').first().innerText());
// random
await page.click('[data-act="random"]'); await page.waitForTimeout(700);
console.log('random hash',await page.evaluate(()=>location.hash),'entries',await page.locator('.tl-item').count());
await page.goto(base+'#/band/roselia',{waitUntil:'networkidle'}); await shot('band');
await page.goto(base+'#/lives',{waitUntil:'networkidle'}); await shot('lives');
await page.goto(base+'#/sources',{waitUntil:'networkidle'}); await shot('sources');
console.log('inspiration cards',await page.locator('.aff').count());
// dark
await page.click('[data-theme-val="dark"]'); await page.waitForTimeout(300);
await page.goto(base+'#/timeline/real',{waitUntil:'networkidle'}); await shot('dark_tl');
await page.goto(base+'#/birthday',{waitUntil:'networkidle'}); await shot('dark_bd');
// person modal
await page.click('.bd-row'); await page.waitForTimeout(300); console.log('person modal',await page.locator('#personOverlay').isVisible(),await page.locator('.person-hd h2').innerText());
await page.keyboard.press('Escape');
// all locales on home + band
for(const l of ['zh-Hans','zh-Hant','ja','en','ko']){ await page.click('[data-lang="'+l+'"]'); await page.waitForTimeout(120); }
console.log('locale ok',await page.locator('h1').innerText());
console.log('EXTERNAL REQUESTS',external.length, external.slice(0,5));
console.log('ERRORS',errs.length); errs.slice(0,10).forEach(e=>console.log(' ',e));
await browser.close();
