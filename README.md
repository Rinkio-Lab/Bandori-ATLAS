# BanG Dream! ATLAS · 角色图鉴 × 年譜 × Our Notes

> 非官方、非商业的粉丝资料室。以 2026-08-12 的 **Bestdori Character Browser v2.0** 为 UI 与主交互基准，融合 **CiRCLE 年譜**（考据双线编年史）与 **Our Notes 中文 Wiki / OtoNote**（新团资料与试听）。原项目文件未改动，完整副本保存在 `legacy/BestDORI/`。
>
> 仓库：<https://github.com/Rinkio-Lab/Bandori-ATLAS> · 原创代码依 **MIT**；仓库内**另有大量第三方下载文件，版权不归仓库所有者**，详见 [版权与许可](#版权与许可) 和 [THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md)。

## 项目位置

按 **Tea Project Manager** 的规则存放在 `E:\Projects\Bandori ATLAS`，目录内 `.teaproject`（手写区 / 自动区分离）已登记到 `E:\Projects\.tea-index.json`，常用命令在 `commands[]` 中。站点现名 **BanG Dream! ATLAS**，目录名与站点名一致地采用 ATLAS 而非旧称 Chronicle。2026-12-13 由 `E:\ai_temp\bandori-chronicle` 迁入，原临时目录已清理。

## 快速开始

```bash
npm run serve          # 零依赖静态服务：本机 http://127.0.0.1:8931/
                       # 同时监听 0.0.0.0，启动时会打印 http://<局域网IP>:8931/
                       # 供手机 / 平板等同一局域网设备打开；加 --local 则只监听本机
npm run serve -- --local   # 仅本机；也可 npm run serve -- 8933 --local 换端口
```

只需要 Node ≥ 18（仅用于本地服务与更新脚本）。网页本身是纯静态 HTML/CSS/JS，双击 `index.html` 用 `file://` 打开也能浏览（语言包、数据、字体均已本地化，无需 fetch 数据；曲目封面与部分卡面仍会按需从 bestdori.com 加载）。

```bash
npm run check          # 只探测上游有没有更新，不写任何文件
npm run update         # 增量同步变化的数据 + 补齐图片 + 重建前端数据
npm run build          # 完全离线，从 data/raw 重建 assets/data/*.js
npm run verify         # Playwright 全站自检（可选，需 npm i -D playwright）
```

命令全表、脚本说明与参数见 **[scripts/README.md](scripts/README.md)**；更新机制见 [docs/数据更新.md](docs/数据更新.md)。
已完成全项目审阅与分阶段实施（质量补丁 / 收藏 / 命令面板 / 年表可视化），规划与验收结论记在 **[docs/功能规划.md](docs/功能规划.md)**。官网 11 周年素材的导入与重建用 `npm run import:anniv && npm run build`。

## 站点功能

| 分区 | 内容 |
|---|---|
| 角色图鉴（首页） | **61 位去重角色**（Bestdori 41 + Our Notes 20，MyGO!!!!! 五人在两套数据源间已合并；含 MyGO!!!!!、Ave Mujica、梦限大MewType、millsage、一家 Dumb Rock!）；立绘 KV / 头像 / 五语姓名 / CV / 生日 / 星座 / 学校 / 自我介绍 / 印象色 / Live2D 服装 / 相关卡面；排序、乐队筛选、担当 AND/OR、星座筛选、**全文匹配** |
| 乐队 | 12 支主要乐队的**小图标 + 官网无损 LOGO**、规范五语名与译名备注、结成 / 出道、作品线；9 支附属团体；114 支乐队全集对照表 |
| 两套立绘 | **「原立绘」**（Bestdori / Our Notes）与 **「11周年」**（bang-dream.com 官方，60 张 1100×1400 立绘）；**默认开启自动轮播**，顶栏按钮一键循环切换 `原立绘 → 11周年 → 自动轮播`，轮播时按钮显示**倒计时 + 进度条**（**点进度条 / 倒计时或右侧 ⏭ 立即换套**，点其余部分切换套装）；换套先解码新图再原子替换 `src`（旧图保持显示，不闪白），并空闲预热下一套可见图；轮播时**全站所有立绘同时切换**保持画风统一；卡片 / 详情弹层的 `⇄` / `11th` 可单独查看另一套；设置页可调套装、轮播间隔与「立即换一套」，放大 / 下载链接跟随当前套装 |
| 乐队聚焦 | 大徽标 + LOGO、双栏档案、成员卡（含立绘）、歌曲 / 演出 / CD / 新闻 / 曲单分页、成员卡与留影图集、该团相关年表 |
| 年谱（考据附属） | 世界观线 / 现实线 / 双线对照；类别与乐队筛选、全文搜索、随机条目、年份跳转、逐条来源角标；**◈ 图谱**：纯 SVG 年份轴 + 双泳道、按年聚簇、缩放拖拽、乐队高亮联动、点击直达详情 |
| 生日与倒计时 | 默认停在「最近过生日的人」，秒级实时倒计时，全年 12 月生日表 |
| Live 档案 | 113 条演出（30 条含会场与官方链接）、今日聚焦、搜索与详情 |
| 资料目录 | Bestdori 歌曲 834 / 活动 352 / 卡面 2524 / 服装 2476 / 卡池 2200，加 **Our Notes 乐曲 97 / 成员卡 81 / 留影 85**；全部带全文检索、乐队过滤、封面或卡面**直接显示**、试听按钮 |
| 我的收藏 | 角色卡与任意详情弹层 ★ 加入 `atlas-favs`，独立聚合页按类型分组、可跳转原条目、导出 / 导入 JSON、侧栏数量角标、设置页清空 |
| 资料来源 | 8 分类 chip + 搜索 + 逐条折叠，共 **31 条来源**（许可、取用范围、检索日、获取方式、备注）+ 抓取日志 + 灵感站点 |
| 全站 | 简 / 繁 / 日 / 英 / 韩五语；深浅主题；`Ctrl/⌘ + K` 全站搜索（**9,146 条索引**，`↑↓` 选择、`Enter` 打开）；输入 `>` 进入命令模式（跳转分区、切语言/主题、播放控制、随机条目、快捷键面板）；`?` 快捷键面板、最近查询；各分区局部全文匹配 + 命中高亮 |

**可点开的信息**：角色卡、目录每一行（歌曲 / 活动 / 卡面 / 服装 / 卡池 / Our Notes 乐曲 / 成员卡 / 留影）、年谱条目、Live 行、乐队对照表行、附属团体、来源条目、搜索结果都能打开统一详情弹层；即使只有日期与来源字段，也会展示完整出处。弹层内还可继续跳转到关联角色、关联卡面、乐队聚焦页。

**歌曲试听**：Bestdori 834 首按 `/api/songs/{id}.json` 的 `bgmId` 拼出 `/assets/jp/sound/...mp3`，Our Notes 97 首从 OtoNote 详情页提取 `<audio data-song-audio>` 直链；站内「▶ 试听」按钮按需加载（`preload="none"`，不下载音频到仓库），并在目录页与弹层注明来源与版权。卡面 `card_normal.png` 与封面在列表中直接以缩略图渲染，无需点开。

**乐队名称一律以「小图标 + LOGO 图像」呈现**，正文里的乐队名也自动替换成图像名签；官方未公布中文译名的（如 millsage）明确写出说明，不臆造。

## 字体

原先依赖系统字体，简繁日英韩混排时会出现宋体/黑体混用、字重发虚。现在本地内置 **Noto Sans SC / Noto Serif SC 可变字体**（Google Fonts OFL，各 101 个 unicode-range 分片，共 202 条 `@font-face`），`assets/css/fonts.css` 按字符区段按需加载：

- `--sans`：`"Atlas Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", …`
- `--serif`：`"Atlas Serif SC", …`，只用于年譜的纸张档案标题
- `--mono`：等宽数字 / ID / 日期

授权文本在 `assets/fonts/LICENSE.txt`；重新抓取用 `npm run fonts`。

## 目录结构

```
index.html                 入口：软件式 .app-shell（可伸缩侧栏 / 顶栏 / 内容区 / 播放器 / 悬浮菜单）
style.css / main.js        组件变量与年譜细节 / SPA 路由、各视图、通用详情弹层、设置与资料分类
assets/css/shell.css       软件式外壳、悬浮菜单、设置页与资料分类页卡样式
assets/css/player.css      LyricEX 风格播放器（进度条 / 队列抽屉 / 展开面板 / 迷你模式）
assets/js/player.js        window.AtlasPlayer 播放器逻辑（音频按需加载）
lang/*.json                5 语语言包；extra.json 为新增分区文案
assets/css/fonts.css       本地字体 @font-face 声明（脚本生成）
assets/fonts/{sans,serif}/ 202 个 woff2 分片 + LICENSE.txt
assets/data/
  core.js / timeline.js / lives.js / i18n.js    CiRCLE 年譜 数据与字典
  bestdori.js / catalog.js / ui-strings.js      Bestdori 角色、目录、语言包（脚本生成）
  ournotes.js / song-meta.js                   Our Notes 新团数据、逐曲详情与试听直链（脚本生成）
  anniv.js                                    官网 11 周年立绘 / LOGO 映射（脚本生成）
  atlas-extra.js                              追加来源、抓取日志、来源分类（脚本生成）
assets/img/
  portraits/ icons/        40 张立绘 + 40 枚头像（本地）
  band-icons/ band-logos/  8 支主线乐队的徽标与 L/S 两版 LOGO
  marks/ logos/            12 团徽标与字标（年譜侧）
  on/                      Our Notes 新团立绘、头像、乐队 LOGO、曲封面、成员卡、留影（脚本增量本地化）
  anniv/                   官网 11 周年第二套立绘 60 张 1100×1400 WebP（官网归档包离线解包）
  logos-official/          12 张官网无损 LOGO（乐队名签统一使用）
data/raw/                  上游端点、角色详情、逐曲详情、Our Notes 抓取结果的原始 JSON 缓存
data/manifest.json         内容哈希 / ETag / 更新时间清单
data/UPDATE-LOG.md         增量更新变更记录
scripts/                   所有 Node / Python 脚本 + scripts/README.md 说明书
docs/                      数据更新.md、数据来源.md、功能规划.md（分阶段 feature 计划）
legacy/BestDORI/           旧项目完整只读副本（第三方，原项目未声明许可）
legacy/chronicle-v1/       上一版 CiRCLE 年譜 备份（自有）
research/                  调研抓取快照、探针数据与截图（第三方内容，仅供溯源）
THIRD_PARTY_ASSETS.md      第三方 / 可能带版权文件的逐文件清单（脚本生成）
NOTICE.md                  权属与许可提示
```

## 版权与许可

> 本仓库在 GitHub 创建时**只勾选了 MIT 许可证**，此外没有改动任何设置。
> **MIT 只覆盖本项目原创的代码、样式、字典与文档**；仓库内还包含大量从第三方下载、抓取、
> vendor 或由第三方数据生成的文件，**这些文件的版权不归本仓库所有者（Rinkio）所有**，
> 不适用 MIT，本仓库也不主张权利、不授予再许可。

### 专门的第三方文件清单

**[THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md)** 是逐文件列出这些资源、来源、许可与权利人的专门文件
（由 `node scripts/gen-third-party.mjs` 生成，可重跑刷新），分类如下：

| 分类 | 文件数 | 许可 / 权属 |
|---|---:|---|
| `assets/fonts/` — 202 个 woff2 分片 + 授权文本 | 203 | **SIL Open Font License 1.1**；Copyright 2014–2021 Adobe（Reserved Font Name "Source"）。OFL 允许再分发，字体著作权仍不归本仓库 |
| `assets/img/`（含 `on/`，不含下列官网素材）— 立绘、头像、徽标、LOGO、卡面、曲封面、留影 | 460 | 上游未明示许可 → **归原作者所有**；© BanG Dream! Project / © Bushiroad Inc. 及各 wiki 贡献者 |
| `assets/img/anniv/` + `assets/img/logos-official/` — **官网 11 周年立绘 60 张 + 官方无损 LOGO 12 张** | 72 | **来自 bang-dream.com 官方**（OF2）；官网未明示再分发许可 → **归原作者所有**；未裁剪 / 未重绘 / 未二次编码，仅重命名归档 |
| `assets/data/*.js` — 脚本生成的前端数据 | 11 | 由多家上游数据汇编，许可随来源；MIT 只覆盖生成脚本 |
| `data/raw/` — API 与抓取结果原始缓存 | 887 | 未明示许可 → **归原作者所有**，仅作增量更新缓存 |
| `research/` — 页面快照、探针数据、截图 | 102 | 混合 CC BY-NC-SA 4.0 / CC BY-SA / 未明示许可 → 归各自权利人 |
| `legacy/BestDORI/` — 旧项目完整只读副本 | 15 | 原项目未声明许可 → **归原作者所有**，未改动 |

全仓共 **1,750 个第三方 / 含第三方内容的文件**，均由 [THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md) 逐文件列出并标注来源、许可与权利人。
简版权属提示在 [NOTICE.md](NOTICE.md)；逐条来源（编号 BD1…OF2、许可、取用范围、检索日、获取方式）见 [docs/数据来源.md](docs/数据来源.md) 与站内「资料来源」页。

### 特殊许可的开源 / 开放内容

| 来源 | 许可 | 在本项目中的体现 |
|---|---|---|
| Noto Sans SC / Noto Serif SC（Adobe / Google Fonts） | **OFL 1.1** | 202 个 woff2 随仓库分发；授权全文 `assets/fonts/LICENSE.txt`，`assets/css/fonts.css` 声明 202 条 `@font-face`；未修改字形、未使用 Reserved Font Name 作字体名 |
| bandori.fans 原创内容 | **CC BY-NC-SA 4.0** | 12 团成员 / 演出 / 团体标志；署名、非商业、相同方式共享，链接回原站 |
| 萌娘百科《BanG Dream!/事件年表》等 | **CC BY-NC-SA 4.0** | 现实线 160 条带日期事件，署名并链接 |
| Wikipedia、BanG Dream! Wiki (Fandom) | **CC BY-SA** | 企划沿革、译名、角色字段交叉核对，署名并链接 |
| bang-dream.com 官网 11 周年立绘 / 官方 LOGO | **未明示再分发许可 → 归原作者所有**（© BanG Dream! Project / © Bushiroad Inc.） | 60 张第二套立绘 + 12 张无损 LOGO，仅作非商业识别性引用并署名；**不是开源素材**，二创请先确认官方二次创作规范 |
| 本项目原创代码 | **MIT**（`LICENSE`，Copyright (c) 2026 Rinkio） | 仅限 `index.html`、`main.js`、`style.css`、`assets/css/`、`assets/js/`、`scripts/`、`docs/`、`lang/`、配置与自有文档；**两套立绘图像本身不在 MIT 范围内** |

知乎考据长文与 Anime News Network / OurPlay / GameKee / Final Weapon 等新闻媒体**仅引用结构性事实并链接回原文**；
未明示许可的 Bestdori API 数据、Our Notes / OtoNote 素材、角色与乐队图像一律标注**归原作者所有**。

### 未随仓库分发的内容与下架说明

- **音频不在仓库内**：试听通过 `preload="none"` 的 `Audio` 按需从 Bestdori `/assets/jp/sound/…mp3` 与 OtoNote `/content/releases/…/media/music/*.m4a` 加载，不下载、不分发任何 mp3 / m4a。
- 在线曲目封面与部分卡面仍按需从 bestdori.com 加载，未全部本地化。
- **两套立绘都是官方 / 上游图片，不是本站创作**：切换、轮播、单条目查看只是查看方式，不产生新图像或衍生作品，也不构成再许可。深色模式下 5 张黑 / 深色字的官方 LOGO 用 CSS `invert(1) hue-rotate(180deg)` 做**显示层反相提亮**，图片文件本身未改动，可在设置页关闭该适配查看原色。可自由复用的只有原创代码（MIT）：双线年表、五语字典、增量脚本、播放器、命令面板与双立绘切换逻辑。
- **二次创作 / 视频 / 公开传播前**，请先确认并遵守 Bushiroad 官方二次创作规范；考据文本另须遵守 CC BY-NC-SA 4.0 / CC BY-SA。本仓库不代替官方规范，也不因文件可下载就授予商用或二创授权。
- 按用户要求，vendor 下来的第三方文件（含官网 11 周年素材）**随仓库一并上传**以便溯源与离线浏览；若权利人不希望其出现，可通过 GitHub Issues 提出，核实后移除对应目录（站点仍可运行，图片会回退为远程加载或缺失）。再分发 / 商用前请按 [NOTICE.md](NOTICE.md) 的提示先行移除受第三方权利限制的内容。

与株式会社 Bushiroad 及其关联公司无任何关系。资料可能不完整或过时；购票与出行请以官方公告为准。
