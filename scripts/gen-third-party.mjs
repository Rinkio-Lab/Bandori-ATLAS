/**
 * === 脚本说明 ===
 * gen-third-party.mjs — 生成 THIRD_PARTY_ASSETS.md：第三方 / 可能带版权文件的完整逐文件清单。
 * 用法：在项目根目录运行 `node scripts/gen-third-party.mjs`（或 `npm run legal:assets`）
 * 输入：工作区文件树（忽略 .git / node_modules / __pycache__ 等，口径与 .gitignore 一致）
 * 输出：THIRD_PARTY_ASSETS.md（覆盖写入）
 * 依赖：仅 Node 标准库，零外部依赖。
 * 说明：分类元数据写在下面的 CATEGORIES 里；新增 vendor 目录时先补分类，再重跑本脚本。
 *       来源编号（BD1…ON2、OF1 等）与许可细节见 docs/数据来源.md。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'THIRD_PARTY_ASSETS.md');
const SKIP_DIR = new Set(['.git', 'node_modules', '__pycache__', '.playwright']);
const SKIP_FILE = new Set(['THIRD_PARTY_ASSETS.md']);

/** 分类：first match wins，故具体路径要写在宽泛规则之前 */
const CATEGORIES = [
  {
    id: 'fonts', title: '本地字体（OFL 1.1，可再分发）', own: false,
    match: p => p.startsWith('assets/fonts/'),
    source: 'Google Fonts 提供的 Noto Sans SC / Noto Serif SC 可变字体分片（原始设计 Adobe）',
    license: 'SIL Open Font License 1.1（OFL 1.1）',
    holder: 'Copyright 2014–2021 Adobe；Reserved Font Name "Source"',
    note: '202 个 woff2 分片 + OFL 授权文本，未修改字形。OFL 允许随本仓库再分发，但字体本身不在 MIT 授权范围内；授权全文见 `assets/fonts/LICENSE.txt`。',
  },
  {
    id: 'bd-images', title: 'Bestdori 静态资源本地副本（立绘 / 头像 / 乐队徽标 / LOGO）', own: false,
    match: p => /^assets\/img\/(portraits|icons|band-icons|band-logos|marks|logos)\//.test(p),
    source: 'bestdori.com 静态资源、bandori.fans 团体标志 API（BD3 / B4）；`logos/*.svg` 由本项目 `scripts/gen_logos.py` 排字生成',
    license: '上游未明示许可 → 归原作者所有；非商业识别性引用并署名',
    holder: '© BanG Dream! Project / © Bushiroad Inc. 及各自原作者；字标 SVG 的乐队名称与标识权利仍归权利方',
    note: '**版权不归本仓库所有者**。为离线浏览与减轻上游负担而本地留存；`logos/` 内 SVG 是本项目自行排版的识别性替代，不代表取得商标 / 标识授权。',
  },
  {
    id: 'on-images', title: 'Our Notes / OtoNote 新团图片本地副本', own: false,
    match: p => p.startsWith('assets/img/on/'),
    source: 'Our Notes 中文 Wiki (`ournotes-wiki.xyz/img/*`) 与 OtoNote (`ournotes.stonebg.cn/content/*`)（ON1 / ON2）',
    license: '站点声明为非官方粉丝站、素材版权归原权利人；未明示许可 → 归原作者所有',
    holder: '© BanG Dream! Project / © Bushiroad Inc. 及各 wiki 贡献者 / 原作者',
    note: '**版权不归本仓库所有者**。包含新团立绘、头像、成员合照、圆形徽标、透明 LOGO、曲封面、成员卡与留影；`/img/bands/` 是成员合照而非图标，圆形徽标与官方 LOGO 来自 OtoNote `data-filter-visuals`。',
  },
  {
    id: 'official-anniv', title: '官网 11 周年官方立绘与无损 LOGO（第二套立绘）', own: false,
    match: p => /^assets\/img\/(anniv|logos-official)\//.test(p),
    source: 'bang-dream.com 官方成员页与官方乐队 LOGO（用户提供的官网素材归档包；OF2）',
    license: '官网未明示再分发许可 → 版权归原作者所有；非商业识别性引用并署名',
    holder: '© BanG Dream! Project / © Bushiroad Inc.',
    note: '**版权不归本仓库所有者**。60 张 1100×1400 RGBA 立绘（12 团 × 5 人）与 12 张官方无损 LOGO；由 `scripts/import-anniv.mjs` 从归档包离线解包，**未做裁剪、重绘或二次编码，仅重命名归档**（只保留官网 WebP 版）。作为「11周年」第二套立绘供全站同步切换 / 自动轮播 / 单条目查看；`logos-official/` 用于乐队名签。官网素材不等同于获得商用或二次创作授权，二次创作请另行遵守 Bushiroad 官方二次创作规范。',
  },
  {
    id: 'generated-data', title: '脚本生成的前端数据（第三方事实性字段的汇编）', own: false,
    match: p => p.startsWith('assets/data/'),
    source: '由 `scripts/build-data.mjs` 离线汇编：Bestdori API、Our Notes / OtoNote、bandori.fans、萌娘百科、Wikipedia / Fandom、知乎考据文',
    license: '各自的来源许可混合（见 docs/数据来源.md）；原创内容依 CC BY-NC-SA 4.0 / CC BY-SA；未明示许可者归原作者所有',
    holder: '各来源权利人；事实性数据（日期、姓名、标题等）不主张权利',
    note: '这些 .js 是**生成物**，版权状况取决于其内容来源；MIT 仅覆盖生成脚本，不覆盖其中的第三方数据。',
  },
  {
    id: 'raw-cache', title: '上游 API / 抓取结果原始缓存', own: false,
    match: p => p.startsWith('data/raw/') || p.startsWith('data/assets/'),
    source: 'Bestdori API 端点与逐曲详情、Our Notes Wiki 抓取结果（BD1 / BD2 / BD4 / ON1）',
    license: '未明示许可 → 归原作者所有；仅作增量更新缓存',
    holder: '各上游站点 / © BanG Dream! Project / © Bushiroad Inc.',
    note: '**版权不归本仓库所有者**。含 834 份逐曲 JSON 与目录端点快照；不含音频文件（试听音频按需从上游加载，未下载入库）。',
  },
  {
    id: 'legacy-bestdori', title: '旧项目 BestDORI 只读完整副本', own: false,
    match: p => p.startsWith('legacy/BestDORI/'),
    source: '2026-08-12 的 Bestdori Character Browser v2.0 完整包（LG1）',
    license: '原项目未声明许可 → 归原作者所有；仅只读复制、未改动',
    holder: 'BestDORI 旧项目作者 / 各数据上游权利人',
    note: '**版权不归本仓库所有者**，不适用 MIT。按用户要求保留原文件副本供溯源；如需下架可直接删除本目录，主站点不依赖它。',
  },
  {
    id: 'research', title: '调研产物：抓取页快照、探针数据与截图', own: false,
    match: p => p.startsWith('research/'),
    source: 'bestdori.com、bandori.fans、萌娘百科、Wikipedia / Fandom、OtoNote、Our Notes Wiki 的页面快照与解析中间产物',
    license: '混合：CC BY-NC-SA 4.0（萌娘百科 / bandori.fans 原创文本）、CC BY-SA（Wikipedia / Fandom）、其余未明示许可 → 归原作者所有',
    holder: '各来源站点与其贡献者；截图内出现的角色立绘 / LOGO 归 © BanG Dream! Project / Bushiroad Inc.',
    note: '**版权不归本仓库所有者**。仅用于考据溯源与回归对照，站点运行不依赖本目录。`research/tools/*.mjs` 是本项目自写的小脚本，MIT。',
  },
  {
    id: 'own-legacy', title: '本项目上一版备份（自有）', own: true,
    match: p => p.startsWith('legacy/chronicle-v1/'),
    source: '本项目 CiRCLE 年譜 v0.9 旧版文件（LG2）',
    license: 'MIT（与仓库一致）',
    holder: 'Copyright (c) 2026 Rinkio',
    note: '自有文件，保留作版本对照。',
  },
  {
    id: 'own', title: '本项目原创代码、样式、字典与文档（MIT）', own: true,
    match: () => true,
    source: '本项目编写',
    license: 'MIT License（仓库根目录 LICENSE）',
    holder: 'Copyright (c) 2026 Rinkio',
    note: '包含 index.html、main.js、style.css、assets/css/（除生成物外）、assets/js/player.js、scripts/、docs/、lang/、package.json、.teaproject、.gitignore、README.md、NOTICE.md、data/manifest.json、data/UPDATE-LOG.md 等。',
  },
];

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { walk(full, acc); continue; }
    if (SKIP_FILE.has(e.name)) continue;
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    acc.push({ rel, size: fs.statSync(full).size });
  }
  return acc;
}

const files = walk(ROOT).sort((a, b) => a.rel.localeCompare(b.rel));
const groups = CATEGORIES.map(c => ({ ...c, files: [] }));
for (const f of files) (groups.find(g => g.match(f.rel)) || groups[groups.length - 1]).files.push(f);
const mb = n => (n / 1048576).toFixed(2);
const vendor = groups.filter(g => !g.own);
const vendorFiles = vendor.reduce((n, g) => n + g.files.length, 0);
const vendorBytes = vendor.reduce((n, g) => n + g.files.reduce((a, f) => a + f.size, 0), 0);

const L = [];
L.push('# 第三方资源与版权文件清单（THIRD PARTY ASSETS）');
L.push('');
L.push('> **本文件是仓库内所有「下载 / 抓取 / vendor / 由第三方数据生成」文件的专门清单。**');
L.push('> 仓库创建时只勾选了 MIT 许可证，但 **MIT 只适用于本项目原创代码**；');
L.push('> 除下面标为「自有」的分类外，**这些文件的版权不归本仓库所有者（Rinkio）所有**，');
L.push('> 不由 MIT 授权，也不代表取得任何商标、角色形象、音乐或字体以外的授权。');
L.push('');
L.push(`生成时间：${new Date().toISOString().slice(0, 10)} · 由 \`node scripts/gen-third-party.mjs\` 自动生成，请勿手工编辑。`);
L.push(`统计：全仓 ${files.length} 个文件 / ${mb(files.reduce((a, f) => a + f.size, 0))} MB；其中第三方或含第三方内容的文件 **${vendorFiles} 个 / ${mb(vendorBytes)} MB**。`);
L.push('');
L.push('## 免责与权属声明');
L.push('');
L.push('- 本站为**非官方、非商业**的粉丝资料室，与株式会社 Bushiroad 及其关联公司无任何关系。');
L.push('- 角色立绘、头像、乐队徽标 / LOGO、卡面、曲封面、留影、字标所含的乐队名称与标识，版权与商标权归 **© BanG Dream! Project / © Bushiroad Inc. 及各自原作者**。本站仅作非商业识别性引用并署名，本地留存仅为离线浏览与减轻上游负担。');
L.push('- 文本性考据内容依其原许可使用：bandori.fans 原创内容与萌娘百科 **CC BY-NC-SA 4.0**，Wikipedia / Fandom **CC BY-SA**，知乎考据长文与新闻媒体仅引用结构性事实并链接回原文。逐条来源、许可、取用范围、检索日与获取方式见 [docs/数据来源.md](docs/数据来源.md) 与站内「资料来源」页。');
L.push('- 字体依 **SIL Open Font License 1.1** 单独授权（授权全文 `assets/fonts/LICENSE.txt`）；允许随本仓库再分发，但字体著作权归 Adobe / Google，不在 MIT 范围内。');
L.push('- **未明示许可的上游数据、图片与缓存一律视为「归原作者所有」**，本仓库不主张任何权利，也不授予再许可。');
L.push('- **两套立绘均为官方 / 上游图片，不是本项目创作**：「原立绘」来自 Bestdori 静态资源与 Our Notes 中文 Wiki，「11周年」立绘与 12 张官方 LOGO 来自 bang-dream.com 官方成员页（OF2）。两套都未做裁剪、重绘或二次编码，仅重命名归档；本站提供的套装切换、自动轮播与单条目切换只是**查看方式**，不构成任何新图像、衍生作品或再许可；深色模式对 5 张黑 / 深色字 LOGO 的 CSS `invert(1) hue-rotate(180deg)` 只作用于浏览器显示层，未生成改写图、未改动文件，可在设置页关闭。');
L.push('- **二次创作请注意**：本仓库不代替 Bushiroad 的二次创作规范，也不因其可下载就授予商用 / 二创授权。若用于二创、视频或公开传播，请先确认并遵守 [Bushiroad 官方二次创作相关指引](https://bang-dream.com/) 及相应作品的权利说明。');
L.push('- **音频不在本仓库内**：曲目试听通过 `preload="none"` 的 `Audio` 按需从 Bestdori / OtoNote 直链加载，仓库不下载、不分发任何 mp3 / m4a。');
L.push('- 权利人如不希望相关文件出现在本仓库，可通过 GitHub Issues 提出；删除对应目录后站点仍可运行（图片将回退为远程加载或缺失），重新抓取命令见 [scripts/README.md](scripts/README.md)。');
L.push('');
L.push('## 分类汇总');
L.push('');
L.push('| 分类 | 文件数 | 体积 | 权属 | 许可 | 来源 |');
L.push('|---|---:|---:|---|---|---|');
for (const g of groups) {
  L.push(`| [${g.title}](#${g.id}) | ${g.files.length} | ${mb(g.files.reduce((a, f) => a + f.size, 0))} MB | ${g.own ? '自有（MIT）' : '**不归仓库所有者**'} | ${g.license} | ${g.source} |`);
}
L.push('');

for (const g of groups) {
  L.push(`<a id="${g.id}"></a>`);
  L.push('');
  L.push(`## ${g.title}`);
  L.push('');
  L.push(`- **权属**：${g.holder}`);
  L.push(`- **许可**：${g.license}`);
  L.push(`- **来源**：${g.source}`);
  L.push(`- **说明**：${g.note}`);
  L.push(`- **文件数 / 体积**：${g.files.length} 个 / ${mb(g.files.reduce((a, f) => a + f.size, 0))} MB`);
  L.push('');
  L.push(`<details><summary>展开完整文件列表（${g.files.length} 个）</summary>`);
  L.push('');
  L.push('```text');
  for (const f of g.files) L.push(`${f.rel}  (${f.size} B)`);
  L.push('```');
  L.push('');
  L.push('</details>');
  L.push('');
}

fs.writeFileSync(OUT, L.join('\n') + '\n', 'utf8');
console.log(`THIRD_PARTY_ASSETS.md written: ${files.length} files, ${vendorFiles} third-party, ${L.length} lines`);
