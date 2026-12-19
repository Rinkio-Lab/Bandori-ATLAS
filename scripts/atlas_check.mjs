// === 脚本说明 ===
// QA：Playwright 遍历 11 个分区 + 交互自检（需先 npm run serve 8932 端口）
// 用法：node scripts/atlas_check.mjs（依赖 playwright，截图写入 research/a_*.png）
// ================
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless:true, executablePath:'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe' });
const page = await browser.newPage({viewport:{width:1440,height:950}});
const errs=[], ext=[];
page.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
page.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8932'))ext.push(r.url())});
const base='http://127.0.0.1:8932/index.html';
const shot=async n=>{await page.waitForTimeout(500);await page.screenshot({path:'research/a_'+n+'.png'})};
const routes=['characters','bands','band/roselia','timeline/world','timeline/real','timeline/compare','birthday','lives','catalog','sources','about'];
for(const r of routes){
  await page.goto(base+'#/'+r,{waitUntil:'networkidle'});
  await page.waitForTimeout(250);
  const i=await page.evaluate(()=>({h1:document.querySelector('h1')?.innerText,len:document.querySelector('#view').innerText.length+document.querySelector('#viewChars').innerText.length,imgs:[...document.querySelectorAll('#view img,#viewChars img')].filter(x=>!x.complete||x.naturalWidth===0).length,nav:document.querySelectorAll('.nav-link').length}));
  console.log(r,JSON.stringify(i));
}
await page.goto(base+'#/characters',{waitUntil:'networkidle'});await shot('chars');
await page.goto(base+'#/bands',{waitUntil:'networkidle'});await shot('bands');
await page.goto(base+'#/birthday',{waitUntil:'networkidle'});await shot('birthday');
await page.goto(base+'#/sources',{waitUntil:'networkidle'});await shot('sources');
await page.goto(base+'#/catalog',{waitUntil:'networkidle'});await shot('catalog');
// interactions
await page.goto(base+'#/characters',{waitUntil:'networkidle'});
await page.fill('#searchInput','香澄');await page.waitForTimeout(250);
console.log('char search 香澄 cards',await page.locator('.char-card').count());
await page.fill('#searchInput','');
await page.locator('.char-card').first().click();await page.waitForTimeout(250);
console.log('modal',await page.locator('#modal').getAttribute('class'),'h2',await page.locator('.modal-header h2').innerText());
await page.keyboard.press('Escape');
// global search
await page.keyboard.press('Control+k');await page.waitForTimeout(200);
await page.fill('#globalInput','Roselia');await page.waitForTimeout(350);
console.log('global results',await page.locator('#searchResults .sr').count());
await page.keyboard.press('Escape');
// source category + toggle
await page.goto(base+'#/sources',{waitUntil:'networkidle'});
await page.click('[data-act="src-cat"][data-cat="research"]');await page.waitForTimeout(250);
console.log('research sources',await page.locator('.src-card').count());
await page.locator('.src-hd').first().click();await page.waitForTimeout(200);
console.log('open cards',await page.locator('.src-card.open').count());
// catalog search
await page.goto(base+'#/catalog',{waitUntil:'networkidle'});
await page.fill('[data-act="cat-query"]','BLACK SHOUT');await page.waitForTimeout(350);
console.log('catalog BLACK SHOUT rows',await page.locator('table.data tbody tr').count());
// language + theme
for(const l of ['zh-TW','ja','en','ko','zh-CN']){await page.click('[data-act="lang"][data-lang="'+l+'"]');await page.waitForTimeout(150);}
console.log('lang back h1',await page.locator('h1').innerText());
await page.click('[data-act="theme"]');await page.waitForTimeout(250);await shot('light_chars');
await page.goto(base+'#/birthday',{waitUntil:'networkidle'});await shot('light_birthday');
console.log('EXTERNAL',ext.length,ext.slice(0,5));
console.log('ERRORS',errs.length);errs.slice(0,15).forEach(e=>console.log(' ',e));
await browser.close();
