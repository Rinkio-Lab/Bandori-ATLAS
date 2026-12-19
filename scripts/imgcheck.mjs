// === 脚本说明 ===
// QA：核对 assets/img 下本地图片是否可加载（Playwright）
// 用法：node scripts/imgcheck.mjs
// ================
import { chromium } from 'playwright';
const b=await chromium.launch({headless:true,executablePath:'C:/Users/Linko/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'});
const p=await b.newPage({viewport:{width:1440,height:950}});
await p.goto('http://127.0.0.1:8932/index.html#/characters',{waitUntil:'networkidle'});
await p.waitForTimeout(700);
const bad=await p.evaluate(()=>[...document.querySelectorAll('#viewChars img,#view img')].filter(x=>!x.complete||x.naturalWidth===0).map(x=>({src:x.getAttribute('src'),loading:x.loading,cls:x.className,complete:x.complete,nw:x.naturalWidth})));
console.log('bad count',bad.length);console.log(JSON.stringify(bad.slice(0,15),null,1));
const all=await p.evaluate(()=>[...document.querySelectorAll('#viewChars img')].length);console.log('total imgs',all);
await b.close();
