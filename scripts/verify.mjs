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

// ---- 阶段 B 回归断言（P1–P4） ----
console.log('== 阶段 B 回归 ==');
const checks = [];
const ok = (name, cond, detail = '') => { checks.push([name, !!cond]); console.log(` ${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`); };
// P1：五语化接线
await page.goto(BASE + '#/catalog/onsongs', { waitUntil: 'networkidle' });
await page.click('[data-act="popmenu"][data-menu="lang"]');
await page.click('#popLang [data-act="lang"][data-lang="en"]');
await page.waitForTimeout(200);
await page.evaluate(() => AtlasPlayer.stop());
const en = await page.evaluate(() => ({
  play: document.querySelector('.play-btn[data-key]')?.textContent,
  idle: ATLAS.u('pl.idle'),
  idleKey: document.querySelector('#plTitle')?.dataset.textKey,
  queue: document.querySelector('#qdTitle')?.textContent,
  title: document.title,
  tip: document.querySelector('#plQueue')?.getAttribute('data-tip'),
}));
ok('P1 试听按钮英文文案', /Preview|Pause/.test(en.play || ''), en.play);
ok('P1 播放器空态字典', en.idle === 'Not playing' && en.idleKey === 'pl.idle', en.idle + '/' + en.idleKey);
ok('P1 队列标题英文', /Play queue/.test(en.queue || ''), en.queue);
ok('P1 文档标题非中文', !/[\u4e00-\u9fff]/.test(en.title || ''), en.title);
ok('P1 tooltip 走字典', en.tip === 'Play queue', en.tip);
await page.click('[data-act="popmenu"][data-menu="lang"]');
await page.click('#popLang [data-act="lang"][data-lang="zh-CN"]');
// P2：队列持久化
await page.waitForTimeout(250);
const saved = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('atlas-player-queue') || '{}'); } catch (e) { return {}; } });
const before = await page.evaluate(() => AtlasPlayer.state.queue.length);
await page.reload({ waitUntil: 'networkidle' });
const after = await page.evaluate(() => AtlasPlayer.state.queue.length);
ok('P2 队列写入 localStorage', Array.isArray(saved.tracks) && saved.tracks.length > 0, String(saved.tracks?.length));
ok('P2 刷新后队列恢复', after >= before && after > 0, `${before} → ${after}`);
// P3：启动页设置生效
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('atlas-settings') || '{}'); s.home = 'library'; localStorage.setItem('atlas-settings', JSON.stringify(s)); });
await page.goto(BASE, { waitUntil: 'networkidle' });
const homeHead = await page.evaluate(() => document.querySelector('#view h1')?.innerText || '');
ok('P3 启动页设为资料分类', homeHead.includes('资料分类') || homeHead.includes('Library'), homeHead);
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('atlas-settings') || '{}'); s.home = 'characters'; localStorage.setItem('atlas-settings', JSON.stringify(s)); });
// P4：搜索索引无重复角色
await page.keyboard.press('Control+k'); await page.waitForTimeout(120);
await page.fill('#globalInput', '高松灯'); await page.waitForTimeout(250);
const dupes = await page.evaluate(() => [...document.querySelectorAll('#searchResults .sr .s')].filter(x => x.textContent.includes('角色图鉴 · MyGO!!!!!')).length);
ok('P4 索引无重复 ON 角色条目', dupes === 0, String(dupes));
await page.keyboard.press('Escape');

// ---- 阶段 A 回归断言 ----
console.log('== 阶段 A 回归 ==');
await page.evaluate(() => localStorage.removeItem('atlas-favs'));
await page.goto(BASE + '#/characters', { waitUntil: 'networkidle' });
await page.locator('.char-card .fav-star').first().click(); await page.waitForTimeout(120);
const fav1 = await page.evaluate(() => ({ n: JSON.parse(localStorage.getItem('atlas-favs') || '[]').length, on: document.querySelector('.char-card .fav-star.on') !== null, badge: document.querySelector('.sb-link[href="#/favorites"] .n')?.textContent }));
ok('A 角色卡加收藏', fav1.n === 1 && fav1.on, JSON.stringify(fav1));
await page.reload({ waitUntil: 'networkidle' });
ok('A 收藏持久化', await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-favs') || '[]').length) === 1);
await page.goto(BASE + '#/favorites', { waitUntil: 'networkidle' });
ok('A 收藏页与侧栏计数', (await page.locator('.fav-tile').count()) === 1 && (await page.evaluate(() => document.querySelector('.sb-link[href="#/favorites"] .n')?.textContent)) === '1');
ok('A 导入导出控件', (await page.locator('[data-act="fav-export"]').count()) === 1 && (await page.locator('#favImport').count()) === 1);
await page.locator('.fav-open').first().click(); await page.waitForTimeout(200);
ok('A 收藏条目可打开详情', (await page.locator('#modal.active').count()) === 1);
await page.keyboard.press('Escape');
await page.goto(BASE + '#/catalog', { waitUntil: 'networkidle' });
await page.locator('table.data tbody tr').first().locator('td').nth(2).click(); await page.waitForTimeout(150);
ok('A 详情弹层有星标', (await page.locator('.detail-fav .fav-star').count()) === 1);
await page.locator('.detail-fav .fav-star').click(); await page.waitForTimeout(120);
ok('A 详情弹层可加收藏', (await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-favs') || '[]').length)) === 2);
await page.keyboard.press('Escape');
await page.goto(BASE + '#/favorites', { waitUntil: 'networkidle' });
await page.click('[data-act="fav-clear"]'); await page.waitForTimeout(120);
ok('A 清空收藏', (await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-favs') || '[]').length)) === 0);

// ---- 阶段 C 回归断言 ----
console.log('== 阶段 C 回归 ==');
await page.keyboard.press('Control+k'); await page.waitForTimeout(100);
await page.fill('#globalInput', '>theme light'); await page.waitForTimeout(150);
ok('C 命令模式有结果', (await page.locator('#searchResults .sr').count()) > 0);
await page.keyboard.press('Enter'); await page.waitForTimeout(150);
ok('C >theme light 生效', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');
await page.keyboard.press('Control+k'); await page.fill('#globalInput', '>theme dark'); await page.waitForTimeout(120);
await page.keyboard.press('Enter'); await page.waitForTimeout(100);
await page.keyboard.press('Control+k'); await page.waitForTimeout(100);
await page.fill('#globalInput', '>sources'); await page.waitForTimeout(150);
await page.keyboard.press('Enter'); await page.waitForTimeout(200);
ok('C >sources 跳转', (await page.evaluate(() => location.hash)) === '#/sources');
await page.keyboard.press('?'); await page.waitForTimeout(150);
ok('C ? 快捷键面板', (await page.locator('#modal.active').count()) === 1 && /快捷键|Keyboard/.test(await page.locator('#modalInner h2').first().innerText()));
await page.keyboard.press('Escape');
await page.keyboard.press('Control+k'); await page.waitForTimeout(100);
await page.fill('#globalInput', '祥子'); await page.waitForTimeout(200);
await page.keyboard.press('Enter'); await page.waitForTimeout(150);
ok('C 最近查询写入', (await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-recent-queries') || '[]').includes('祥子'))));
await page.keyboard.press('Control+k'); await page.waitForTimeout(120);
ok('C 最近查询展示', (await page.locator('#searchResults .sr').count()) > 0);
await page.keyboard.press('Escape');
await page.evaluate(() => closeModal());
await page.click('[data-act="popmenu"][data-menu="more"]'); await page.waitForTimeout(100);
ok('C 悬浮菜单无裸键', !/ctl\.|nav\.|set\.|cmd\./.test(await page.locator('#popMore').innerText()));
await page.evaluate(() => { closeModal(); closePopmenus(); });

// ---- 阶段 D 回归断言 ----
console.log('== 阶段 D 回归 ==');
await page.goto(BASE + '#/timeline/compare', { waitUntil: 'networkidle' });
await page.click('[data-act="tl-viz"]'); await page.waitForTimeout(250);
ok('D 图谱 SVG 渲染', (await page.locator('#vizSvg').count()) === 1 && (await page.locator('.viz-node').count()) > 0);
const vizExpected = await page.evaluate(() => {
  const a = vizClusters(tlFiltered(BC_DATA.worldEvents)), b = vizClusters(tlFiltered(BC_DATA.realEvents));
  return a.years.length + b.years.length + (a.undated ? 1 : 0) + (b.undated ? 1 : 0);
});
ok('D 簇数与过滤后条目一致', (await page.locator('.viz-node').count()) === vizExpected, String(vizExpected));
await page.locator('[data-act="viz-year"]').first().click(); await page.waitForTimeout(180);
ok('D 点击簇展开该年', (await page.locator('.viz-panel .tl-item').count()) > 0);
await page.click('[data-act="viz-close"]'); await page.waitForTimeout(120);
ok('D 收起该年', (await page.locator('.viz-panel').count()) === 0);
const single = page.locator('[data-act="viz-node"]').first();
if (await single.count()) { await single.click(); await page.waitForTimeout(150); ok('D 单节点直达详情', (await page.locator('#modal.active').count()) === 1); await page.keyboard.press('Escape'); }
else ok('D 单节点直达详情', true, 'no single node');
await page.click('[data-act="viz-zoom"][data-v="in"]'); await page.waitForTimeout(100);
ok('D 放大改变 viewBox', (await page.evaluate(() => Number(document.querySelector('#vizSvg').getAttribute('viewBox').split(' ')[2]))) < 1200);
await page.click('[data-act="viz-zoom"][data-v="fit"]'); await page.waitForTimeout(100);
ok('D 适配宽度复位', (await page.evaluate(() => document.querySelector('#vizSvg').getAttribute('viewBox'))) === '0 0 1200 260');
const allNodes = await page.locator('.viz-node').count();
await page.selectOption('[data-act="tl-band"]', 'mygo'); await page.waitForTimeout(200);
const hits = await page.locator('.viz-node.hit').count();
ok('D 乐队筛选联动高亮', hits > 0 && hits < allNodes, `${hits}/${allNodes}`);
await page.selectOption('[data-act="tl-band"]', 'all'); await page.waitForTimeout(150);
await page.click('[data-act="tl-viz"]'); await page.waitForTimeout(150);
ok('D 切回列表视图', (await page.locator('#view .tl-list').count()) > 0);

// ---- 双立绘套装 / 官方 LOGO 回归 ----
console.log('== 双立绘回归 ==');
await page.evaluate(() => setSetting('portraitSet', 'classic'));
await page.goto(BASE + '#/characters', { waitUntil: 'networkidle' });
const artStat = () => page.evaluate(() => ({
  set: window.ATLAS_SETTINGS.portraitSet,
  cards: document.querySelectorAll('.char-card .kv-img').length,
  anniv: [...document.querySelectorAll('.char-card .kv-img')].filter(i => i.getAttribute('src').includes('/anniv/')).length,
  swap: document.querySelectorAll('.char-card .art-swap').length,
  logos: document.querySelectorAll('img.logo').length,
  logosOfficial: [...document.querySelectorAll('img.logo')].filter(i => i.getAttribute('src').includes('logos-official')).length,
}));
let art = await artStat();
ok('E 初始为原立绘套装', art.set === 'classic' && art.cards === 60 && art.anniv === 0 && art.swap === 60, JSON.stringify(art));
ok('E 官方无损 LOGO 全团生效', art.logos > 0 && art.logos === art.logosOfficial, `${art.logosOfficial}/${art.logos}`);
// 换套改为「解码完成再替换 src」，所以等目标套装全部替换完成再断言（不是同步瞬时完成）
const waitAnniv = want => page.waitForFunction(n => {
  const a = [...document.querySelectorAll('.char-card .kv-img')];
  return a.length > 0 && a.filter(i => i.getAttribute('src').includes('/anniv/')).length === n;
}, want, { timeout: 10000 });
await page.click('#artStatus'); await waitAnniv(60);
art = await artStat();
ok('E 全站同步切到 11周年', art.set === 'anniv' && art.anniv === art.cards, JSON.stringify(art));
await page.locator('.char-card .art-swap').first().click(); await waitAnniv(59);
art = await artStat();
ok('E 单条目手动切换只影响一张', art.anniv === art.cards - 1, `${art.anniv}/${art.cards}`);
await page.locator('.char-card .art-swap').first().click(); await waitAnniv(60);
await page.evaluate(() => setSetting('autoInterval', 6));
await page.click('#artStatus'); await page.waitForTimeout(150);
art = await artStat();
ok('E 三态循环到自动轮播', art.set === 'auto' && (await page.locator('#artStatusText').count()) === 1, JSON.stringify(art));
await page.waitForTimeout(6400);
art = await artStat();
ok('E 轮播 tick 全站同步换源', art.anniv === art.cards, `${art.anniv}/${art.cards}`);

// ---- 深色 LOGO 适配 / 轮播进度指引回归 ----
console.log('== 深色 LOGO 与轮播指引 ==');
const logoFilter = () => page.evaluate(() => {
  const el = document.querySelector('img.logo.ink-dark');
  return { n: document.querySelectorAll('img.logo.ink-dark').length,
    filter: el ? getComputedStyle(el).filter : '',
    theme: document.documentElement.dataset.theme,
    adapt: document.documentElement.dataset.logoAdapt };
});
let lf = await logoFilter();
ok('F 深色字 LOGO 已标记', lf.n > 0, JSON.stringify(lf));
ok('F 深色模式反相提亮生效', lf.theme === 'dark' && lf.adapt === 'on' && lf.filter.includes('invert(1)') && lf.filter.includes('hue-rotate(180deg)'), lf.filter);
await page.evaluate(() => setSetting('theme', 'light')); await page.waitForTimeout(80);
lf = await logoFilter();
ok('F 浅色主题保留官方原色', lf.filter === 'none', lf.filter);
await page.evaluate(() => setSetting('theme', 'dark'));
await page.evaluate(() => setSetting('logoAdapt', false)); await page.waitForTimeout(80);
lf = await logoFilter();
ok('F 设置开关可关闭适配', lf.filter === 'none', lf.filter);
await page.evaluate(() => setSetting('logoAdapt', true));
const progress = () => page.evaluate(() => ({
  auto: document.querySelector('#artStatus').classList.contains('auto'),
  width: parseFloat(document.querySelector('#artProgress i').style.width) || 0,
  count: document.querySelector('#artStatusCount').textContent,
  tip: document.querySelector('#artStatus').getAttribute('data-tip'),
}));
const p1 = await progress(); await page.waitForTimeout(700); const p2 = await progress();
ok('F 顶栏轮播进度条与倒计时', p1.auto && p2.auto && p2.width > p1.width && /^\d+s$/.test(p2.count) && /\d+/.test(p2.tip), JSON.stringify({ p1, p2 }));
// 一键换套：⏭ 按钮 / 点进度条；换套瞬间旧图必须仍在（解码完成后才替换 src）
const nextShown = await page.evaluate(() => getComputedStyle(document.querySelector('#artNext')).display !== 'none');
ok('F 轮播时显示 ⏭ 一键换套按钮', nextShown);
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
const flashProbe = await page.evaluate(() => {
  let imgs = [...document.querySelectorAll('.char-card .kv-img')].filter(i => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  if (imgs.length < 2) imgs = [...document.querySelectorAll('.char-card .kv-img')].slice(0, 8);
  const before = imgs.map(i => i.getAttribute('src'));
  const textBefore = document.querySelector('#artStatusText').textContent;
  document.querySelector('#artNext').click();
  const afterSync = imgs.map(i => i.getAttribute('src'));
  return { n: imgs.length, changedSync: afterSync.filter((s, i) => s !== before[i]).length,
    loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
    textBefore, textAfter: document.querySelector('#artStatusText').textContent };
});
ok('F 一键换套同步不闪（旧图保持显示且已加载）', flashProbe.n >= 4 && flashProbe.changedSync === 0 && flashProbe.loaded === flashProbe.n && flashProbe.textBefore !== flashProbe.textAfter, JSON.stringify(flashProbe));
await page.waitForTimeout(1600);
const swapped = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('.char-card .kv-img')];
  return { total: imgs.length, classic: imgs.filter(i => !i.getAttribute('src').includes('/anniv/')).length, broken: imgs.filter(i => i.complete && i.naturalWidth === 0).length };
});
ok('F 解码完成后全站切到目标套装', swapped.total === 60 && swapped.classic === 60 && swapped.broken === 0, JSON.stringify(swapped));
const barHit = await page.evaluate(() => { const r = document.querySelector('#artProgress').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, before: document.querySelector('#artStatusText').textContent }; });
await page.mouse.click(barHit.x, barHit.y); await page.waitForTimeout(150);
const afterBar = await page.evaluate(() => document.querySelector('#artStatusText').textContent);
ok('F 点进度条立即换一套', afterBar !== barHit.before, barHit.before + ' → ' + afterBar);
await page.waitForTimeout(1600);
const swapped2 = await page.evaluate(() => { const imgs = [...document.querySelectorAll('.char-card .kv-img')]; return { anniv: imgs.filter(i => i.getAttribute('src').includes('/anniv/')).length, total: imgs.length }; });
ok('F 进度条换套同样等解码后替换', swapped2.total === 60 && swapped2.anniv === 60, JSON.stringify(swapped2));
await page.goto(BASE + '#/settings', { waitUntil: 'networkidle' });
await page.click('[data-act="set"][data-k="portraitSet"][data-v="classic"]'); await page.waitForTimeout(120);
const pOff = await progress();
ok('F 关闭轮播后指引隐藏', !pOff.auto && pOff.width === 0 && pOff.count === '', JSON.stringify(pOff));
ok('F 非轮播时隐藏 ⏭ 按钮', await page.evaluate(() => getComputedStyle(document.querySelector('#artNext')).display === 'none'));
await page.evaluate(() => setSetting('portraitSet', 'auto'));
await page.goto(BASE + '#/settings', { waitUntil: 'networkidle' });
const beforeNow = await page.evaluate(() => document.querySelector('#artStatusText').textContent);
await page.click('[data-act="art-now"]'); await page.waitForTimeout(150);
const afterNow = await page.evaluate(() => document.querySelector('#artStatusText').textContent);
ok('F 设置页立即换一套', beforeNow !== afterNow && (await page.locator('#setArtStatus').count()) === 1, beforeNow + ' → ' + afterNow);
const newKeys = ['art.status', 'art.autoHint', 'art.autoTip', 'art.autoOn', 'art.now', 'art.nowHint', 'art.nextTip', 'cmd.artNext', 'set.logoAdapt', 'set.logoAdaptHint'];
const dictMissing = await page.evaluate(keys => keys.flatMap(k => ['zh-CN', 'zh-TW', 'ja', 'en', 'ko'].filter(l => !ATLAS.ui[l][k]).map(l => l + ':' + k)), newKeys);
ok('F 新增字典键五语齐全', dictMissing.length === 0, dictMissing.join(','));
await page.goto(BASE + '#/settings', { waitUntil: 'networkidle' });
ok('E 设置页含立绘套装卡', (await page.locator('.set-card').count()) === 5 && (await page.locator('[data-act="set"][data-k="portraitSet"]').count()) === 3);
await page.evaluate(() => setSetting('portraitSet', 'classic'));

console.log('== 汇总 ==');
console.log(' 控制台错误', errs.length, errs.slice(0, 8));
console.log(' 破损图片', broken.length, broken.slice(0, 8));
console.log(' 外部请求(去重)', external.size, [...external].slice(0, 8).map(x => x.slice(0, 110)));
await browser.close();
console.log(' 阶段回归断言', checks.filter(c => c[1]).length + '/' + checks.length, checks.filter(c => !c[1]).map(c => c[0]));
if (errs.length || broken.length || checks.some(c => !c[1])) process.exitCode = 1;
