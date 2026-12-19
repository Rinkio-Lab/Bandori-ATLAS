# NOTICE — 权属与许可提示

本仓库在 GitHub 创建时只勾选了 **MIT License**（`LICENSE`，Copyright (c) 2026 Rinkio）。
**该 MIT 许可仅适用于本项目原创的源代码、样式、字典与文档**，不适用于从第三方下载、抓取、
vendor 或由第三方数据生成的文件。

## 不归本仓库所有者所有的文件

详见 **[THIRD_PARTY_ASSETS.md](THIRD_PARTY_ASSETS.md)**（逐文件列表、来源、许可与权利人）：

| 类别 | 许可 / 权属 |
|---|---|
| `assets/fonts/`（202 个 woff2 + LICENSE.txt） | **SIL Open Font License 1.1**；Copyright 2014–2021 Adobe，Reserved Font Name "Source"。允许再分发，但不在 MIT 范围内 |
| `assets/img/`（立绘、头像、徽标、LOGO、卡面、曲封面、留影等 460 张） | 上游未明示许可 → **归原作者所有**；© BanG Dream! Project / © Bushiroad Inc. 及各 wiki 贡献者。非商业识别性引用并署名 |
| `assets/data/*.js`、`data/raw/` | 由 Bestdori API、Our Notes / OtoNote、bandori.fans、萌娘百科、Wikipedia / Fandom 等数据汇编生成；许可随来源 |
| 考据文本（bandori.fans、萌娘百科） | **CC BY-NC-SA 4.0**（署名 - 非商业性使用 - 相同方式共享） |
| 考据文本（Wikipedia、BanG Dream! Wiki / Fandom） | **CC BY-SA**（署名 - 相同方式共享） |
| `legacy/BestDORI/` | 旧项目只读副本，原项目未声明许可 → **归原作者所有** |
| `research/` | 抓取页快照、探针数据与截图，含第三方文本与图像 → **归各自权利人所有** |

## 未在本仓库内分发的内容

- **音频文件**：曲目试听通过 `<audio preload="none">` / `Audio` 按需从 Bestdori
  (`/assets/jp/sound/…mp3`) 与 OtoNote (`/content/releases/…/media/music/*.m4a`) 直链加载，
  仓库不下载、不打包、不分发任何 mp3 / m4a。
- **在线曲目封面与部分卡面**：仍按需从 bestdori.com 加载，未全部本地化。

## 声明

- 本项目为**非官方、非商业**的粉丝资料室，与株式会社 Bushiroad 及其关联公司无任何关系。
- 乐队名称、徽标、标识、角色形象、音乐作品的一切权利归各自权利人；本仓库不主张权利，也不授予再许可。
- 对未明示许可的内容，一律标注**归原作者所有**，仅引用事实性字段并链接回原站。
- 逐条出处、许可、取用范围、检索日与获取方式见 [docs/数据来源.md](docs/数据来源.md) 与站内「资料来源」页。
- 权利人如不希望相关内容出现在本仓库，请通过 GitHub Issues 提出，将在核实后移除对应目录。

> 若你要基于本仓库再分发或商用：请**先移除** `assets/fonts/`（或遵守 OFL 1.1）、
> `assets/img/`、`assets/data/`、`data/raw/`、`research/`、`legacy/BestDORI/`，
> 并按 CC BY-NC-SA 4.0 / CC BY-SA 的要求处理考据文本。
