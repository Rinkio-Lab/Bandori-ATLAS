# scripts/ 说明书

所有可复用脚本都集中在这里：Node（`.mjs`，零运行时依赖，除 QA 需 `playwright`）与 Python（`.py`，仅重建考据数据时需要 `opencc`）。
每个脚本文件开头都有一段说明注释（部分为 `// === 脚本说明 ===`），写明用法、参数、输入与输出；本文是总览与工作流。

> **统一约定**：除特殊说明外，**一律在项目根目录 `E:/Projects/Bandori ATLAS` 下运行**命令。
> 所有联网脚本都带可识别 UA、限速 ≥70–140ms/请求，并遵守目标站 robots.txt（不访问 `/api/` 等禁止路径）。

---

## 一、快速开始

```bash
npm run serve            # 预览 http://127.0.0.1:8931/（零依赖，默认同时可局域网访问）
npm run serve -- --local # 只监听 127.0.0.1；也可 npm run serve -- 8933 换端口
npm run check            # 只探测上游有没有更新，不写文件；退出码 2 = 有更新
npm run update           # 增量同步变化的数据 + 图片 + 重建前端数据
npm run build            # 完全离线，从 data/raw 重建 assets/data/*.js
npm run verify           # Playwright 全站自检（可选，需要 npm i -D playwright）
npm run import:anniv     # 从官网 11 周年素材 zip 离线导入第二套立绘 / LOGO（需原始归档包）
npm run legal:assets     # 重建 THIRD_PARTY_ASSETS.md（第三方文件逐文件清单）
```

`package.json` 中所有 npm 命令都指向本目录的脚本，可以直接 `node scripts/xxx.mjs` 调用并附加参数。

---

## 二、日常增量更新链

| 脚本 | 命令 / 参数 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `check-update.mjs` | `npm run check` / `--full` | Bestdori API | 仅终端报告 | 用 SHA-256 内容哈希比对（ETag 每日重算，不可靠）。`--full` 连 5 个大型目录端点一起查 |
| `update.mjs` | `npm run update` / `--force` / `--no-assets` | 上游 API | `data/raw/` + `assets/data/` + `data/UPDATE-LOG.md` | 只下载变化项 → 补图片 → 调用 `build-data.mjs` |
| `fetch-assets.mjs` | `npm run assets` / `--force` | Bestdori 静态资源 | `assets/img/portraits|icons|band-icons|band-logos` | HEAD 校验 `Content-Type` 防「200 + text/html」软 404，按 ETag 增量 |
| `seed-cache.mjs` | `npm run seed` | 老项目 `legacy/BestDORI/` | `data/raw/` | 首次把旧快照铺进缓存，避免全量重下 |
| `build-data.mjs` | `npm run build` | `data/raw/` + `assets/data/core.js` + `lang/` | `assets/data/*.js` | 完全离线；生成 `bestdori.js`、`catalog.js`、`ournotes.js`、`song-meta.js`、`ui-strings.js`、`atlas-extra.js` |

**定时运行**：Windows 任务计划程序 / cron 里执行 `node scripts/check-update.mjs`，退出码为 2 时再执行 `node scripts/update.mjs`；详见 `docs/数据更新.md`。

---

## 三、抓取脚本（按需运行，不必每次更新）

| 脚本 | 命令 | 产出 | 备注 |
|---|---|---|---|
| `scrape-ournotes.mjs` | `node scripts/scrape-ournotes.mjs` | `data/raw/ournotes.json` | 5 支新团、25 角色、97 曲、81 成员卡、85 留影、活动/卡池/日历、97 条 OtoNote 试听直链 |
| 同上 | `--lists-only` | 只抓 9 个列表页 | 最快的「试探有无更新」 |
| 同上 | `--no-audio` | 跳过 OtoNote 逐曲详情页 | 省约 25 MB 下载 |
| 同上 | `--refresh` / `--keep-html` | 强制重下 / 保存原始 HTML 到 `data/raw/ournotes-pages/` | 复核解析结果时使用 |
| `scrape-bestdori-songs.mjs` | `node scripts/scrape-bestdori-songs.mjs` | `data/raw/bestdori-songs/{id}.json` + `bestdori-songs-detail.json` | 834 首逐曲详情：bgmId / 制作人员 / 难度 / 入手方式；`--limit=20` 试探，`--refresh` 全量重下 |
| `fetch-media.mjs` | `node scripts/fetch-media.mjs` | `assets/img/on/<类别>/<id>.webp` + `data/raw/media-manifest.json` | Our Notes 立绘、头像、乐队 LOGO、曲封面、卡面、留影；`--force`、`--only=characters-full` |
| `fetch-fonts.mjs` | `node scripts/fetch-fonts.mjs` | `assets/fonts/{sans,serif}/*.woff2`、`assets/css/fonts.css`、`assets/fonts/LICENSE.txt` | Noto Sans SC / Noto Serif SC 的 OFL 可变字体分片；`--sans-only`、`--refresh` |

**资源路径规则**（从 Bestdori 前端 `app.js` 的 `urlSongMP3` / `urlSongJacket` 反推，已在 `scrape-bestdori-songs.mjs` 中实现并导出）：

```
歌曲详情   https://bestdori.com/api/songs/{id}.json                → bgmId / bgmFile
试听音频   https://bestdori.com/assets/jp/sound/{bgmId}_rip/{bgmId}.mp3
歌曲封面   https://bestdori.com/assets/jp/musicjacket/musicjacket{N}_rip/assets-star-forassetbundle-startapp-musicjacket-musicjacket{N}-{jacketImage}-jacket.png   （N = 10×ceil(id/10)）
卡面图     https://bestdori.com/assets/jp/characters/resourceset/{resourceSetName}_rip/card_normal.png
Our Notes  https://ournotes-wiki.xyz/img/{characters-full|characters|bands|bands-sm|songs|members|snaps}/{id}.webp
试听音频   https://ournotes.stonebg.cn/content/releases/.../media/music/music-{id}-{hash}.m4a（由详情页 <audio data-song-audio> 提取）
```

**重要**：音频与远端封面**不下载到本地**，站内 `<audio preload="none">` / `<img loading="lazy">` 只在用户点按时向上游请求，并在页面显著位置注明来源与「版权归原权利人所有」。

---

## 四、公共模块与本地服务

| 文件 | 作用 |
|---|---|
| `common.mjs` | 路径常量、限速 `politeFetch`、SHA-256、JSON 读写、`data/manifest.json` 清单 |
| `html-utils.mjs` | 零依赖 HTML 解析助手（`cards` / `kv` / `table` / `ids` / `strip`），供 Our Notes 抓取脚本使用 |
| `serve.mjs` | 零依赖静态服务：`node scripts/serve.mjs [port] [--local] [--host <addr>]`。默认监听 `0.0.0.0` 并打印全部局域网 IPv4 地址，其他设备可直接打开；`--local` 只监听 127.0.0.1。含 MIME、目录穿越 / 隐藏目录 / `node_modules` 拦截、端口占用友好提示；响应带 `ETag` / `Last-Modified` + `Cache-Control: no-cache`，重复请求命中即 304（换立绘套装时复用缓存、不重复传图）。局域网打不开时需在 Windows 防火墙放行 Node.js 的专用网络入站 |
| `import-anniv.mjs` | `npm run import:anniv`（`node scripts/import-anniv.mjs [zip路径]`）：从官网 11 周年素材归档包**离线**解包 60 张 1100×1400 WebP 立绘到 `assets/img/anniv/`、12 张官方无损 LOGO 到 `assets/img/logos-official/`，按罗马字 slug 自动映射到项目角色 ID 并写 `data/raw/anniv.json`；之后须 `npm run build` 生成 `assets/data/anniv.js`。仅 Node 标准库（自带 ZIP store/deflate 解码，中文目录名按 GBK 解）；少数艺名 / 别名在脚本内 `ALIASES` 表。只保留 WebP（与 PNG 近无损、体积约 1/3）。素材版权归 © BanG Dream! Project / © Bushiroad Inc.，见 NOTICE.md |

---

## 五、QA 与一次性探针（需要 `playwright`）

```bash
npm i -D playwright     # 浏览器二进制已装在 C:/Users/<user>/AppData/Local/ms-playwright/
npm run verify          # 或 node scripts/verify.mjs
```

| 脚本 | 说明 |
|---|---|
| `verify.mjs` | 本版新增：遍历全部分区，检查控制台错误、破损图片、外部请求、详情弹层、试听按钮、卡面缩略图、字体加载，并输出截图到 `research/screenshots/` |
| `atlas_check.mjs` | 上一版的 11 分区 + 交互自检（默认连 8932 端口） |
| `final_check.mjs` / `imgcheck.mjs` / `file_check.mjs` | 控制台错误、图片完整性、`file://` 直开检查 |
| `fetch.mjs` | 防爬站探针：有头 Chromium 通过 Cloudflare 验证后保存页面（萌娘百科） |
| `gen-third-party.mjs` | **无需 playwright**：`npm run legal:assets`。扫描工作区文件树，按 `CATEGORIES` 里的分类元数据生成仓库根目录 `THIRD_PARTY_ASSETS.md`（逐文件路径、体积、来源、许可、权利人、权属声明）。新增 vendor 目录后先补分类再重跑；版权口径见 `NOTICE.md` 与 `docs/数据来源.md` |

Playwright 脚本使用 `executablePath` 指向本机已装的 Chromium；换机器时改成 `chromium.launch({ headless: true })` 即可。

---

## 六、Python 脚本（考据数据的原始构建链，仅在需要重建年谱时运行）

> 这些脚本读取 `research/` 下的原始抓取材料，路径写死为相对项目根的 `research/`；请在项目根目录运行。
> 依赖：`pip install opencc-python-reimplemented`（`build_core.py` / `build_timeline.py` 用于简繁转换）。

| 脚本 | 输入 → 输出 |
|---|---|
| `fandom_chars.py` | Fandom / Wikipedia `api.php` → `research/fandom_chars.json` |
| `parse_moe.py` | `research/moe_timeline_webfetch.md` → `research/moe_timeline.json` |
| `parse_events.py` | `research/page_events.html` → 演出行结构化数据 |
| `build_core.py` | 上述材料 → `assets/data/core.js`（12 团 / 61 人 / 20 来源） |
| `build_timeline.py` | `core.js` + `moe_timeline.json` → `assets/data/timeline.js` |
| `build_lives.py` | `research/bf_sections.json` / `bf_events_top.json` → `assets/data/lives.js` |
| `gen_logos.py` | 无输入 → `assets/img/logos/*.svg`（12 团字标） |

---

## 七、数据流

```
上游 API / 静态页
   ├─ check-update / update / fetch-assets        → data/raw/endpoints, characters, assets/img/{portraits,icons,band-icons,band-logos}
   ├─ scrape-ournotes → data/raw/ournotes.json ──→ fetch-media → assets/img/on/**
   ├─ scrape-bestdori-songs → data/raw/bestdori-songs-detail.json
   └─ fetch-fonts → assets/fonts/**, assets/css/fonts.css
                       ↓ build-data.mjs（完全离线）
        assets/data/{bestdori,catalog,ournotes,song-meta,ui-strings,atlas-extra}.js
                       ↓ index.html 直接 <script> 注入
              main.js（纯前端 SPA，file:// 亦可打开）
```

## 八、故障排查

- **字体还是发虚**：确认 `assets/css/fonts.css` 有 202 条 `@font-face`、`assets/fonts/sans|serif` 各 101 个 woff2；重跑 `node scripts/fetch-fonts.mjs --refresh`。
- **新团立绘空白**：先 `scrape-ournotes.mjs`，再 `fetch-media.mjs`，最后 `build-data.mjs`（顺序不能反：`build-data` 只登记本地已存在的文件）。
- **试听无声**：音频是按需加载的上游资源，需要联网；`preload="none"`，点击播放按钮才会请求。浏览器控制台会显示跨域/网络错误属正常，页面已给出来源说明。
- **上游软 404**：Bestdori 对不存在资源返回 `200 text/html`，脚本统一用 `Content-Type` 校验，不会把 HTML 当图片存盘。
- **已知边界**：Our Notes 乐曲 `#100117 KEEP ON` 上游没有封面（`/img/songs/100117.webp` 返回 HTML），`build-data.mjs` 不登记该图，页面显示 `—` 占位，不臆造图片；Bestdori 角色 601（奥沢美咲）上游也无立绘与头像，同样显示占位。
