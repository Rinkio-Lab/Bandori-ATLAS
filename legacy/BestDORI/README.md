# Bestdori Character Browser - 完整包

## 📦 包内容

| 文件 | 说明 | 大小 |
|------|------|------|
| `bestdori_character_browser.html` | **角色浏览器网页**（开箱即用） | ~530 KB |
| `bestdori_characters_1_40.json` | 原始爬虫数据（40角色） | ~417 KB |
| `bestdori_data.json` | 整理后的分组数据 | ~981 KB |
| `bestdori_data_enriched.json` | 增强数据（含资源链接） | ~1.2 MB |
| `bestdori_crawler.py` | Python 爬虫脚本 | ~7 KB |
| `README.md` | 本文件 | - |

---

## 🚀 快速开始

### 方式一：直接打开浏览器（推荐）

1. 双击 `bestdori_character_browser.html`
2. 用浏览器打开即可浏览全部 40 位角色
3. 点击顶部语言按钮切换：简中 / 繁中 / 日本語 / English / 한국어
4. 点击乐队标签按乐队筛选
5. 点击角色卡片查看详情和 Live2D 资源

> 数据已内嵌，无需联网即可浏览文字信息（图片需要联网加载）

### 方式二：上传新数据

1. 点击页面顶部的上传区域
2. 选择 `bestdori_characters_1_40.json` 或 `bestdori_data_enriched.json`
3. 页面会自动解析并覆盖显示

---

## 🐍 使用爬虫脚本更新数据

### 环境要求
- Python 3.7+
- requests 库（`pip install requests`）

### 运行
```bash
python bestdori_crawler.py
```

### 输出
脚本会自动生成以下文件：
- `bestdori_characters_1_40.json` — 原始角色数据
- `bestdori_data.json` — 按乐队分组的数据
- `bestdori_data_enriched.json` — 增强数据（含图标、Live2D链接）

### 修改范围
编辑脚本开头的配置即可：
```python
START_ID = 1      # 起始角色ID
END_ID = 40       # 结束角色ID
MAX_RETRIES = 3   # 最大重试次数
SLEEP_MIN = 0.8   # 最小请求间隔（秒）
SLEEP_MAX = 2.5   # 最大请求间隔（秒）
```

---

## 📡 API 文档速查

### 角色数据
```
GET https://bestdori.com/api/characters/{id}.json
```
返回单个角色的完整信息（名称、CV、喜好、自我介绍、服装列表等）

### 角色汇总
```
GET https://bestdori.com/api/characters/all.5.json
```
返回所有角色的简洁信息（268个角色）

### 乐队名称
```
GET https://bestdori.com/api/bands/main.1.json
GET https://bestdori.com/api/bands/all.1.json
```
返回乐队名称（多语言）

### 静态资源
```
角色图标:     https://bestdori.com/res/icon/chara_icon_{id}.png
角色主视觉图: https://bestdori.com/assets/jp/ui/character_kv_image/{id:03d}_rip/image.png
乐队Logo:     https://bestdori.com/assets/jp/band/logo/{id:03d}_rip/logoL.png
乐队图标:     https://bestdori.com/res/icon/band_{id}.svg
Live2D预览:   https://bestdori.com/tool/live2d/asset/jp/live2d/chara/{asset_bundle_name}
Live2D数据:   https://bestdori.com/assets/jp/live2d/chara/{name}_rip/buildData.asset
```

### 数据字段说明

角色 JSON 中的多语言数组索引：
| 索引 | 语言 |
|------|------|
| [0] | 日语 |
| [1] | 英语 |
| [2] | 繁体中文 |
| [3] | 简体中文 |
| [4] | 韩语 |

关键字段：
- `characterName` — 角色全名（5语言）
- `firstName` / `lastName` — 名/姓
- `bandId` — 所属乐队ID
- `colorCode` — 代表色（如 `#FF5522`）
- `profile.characterVoice` — CV
- `profile.favoriteFood` — 喜欢的食物
- `profile.hatedFood` — 讨厌的食物
- `profile.hobby` — 兴趣
- `profile.selfIntroduction` — 自我介绍
- `seasonCostumeListMap` — 服装列表，内含 `live2dAssetBundleName`

---

## 🎨 浏览器功能

- **多语言切换**：简中 / 繁中 / 日本語 / English / 한국어
- **乐队筛选**：8 个主要乐队标签切换
- **角色卡片**：竖长卡片，显示图标、名称、CV、乐队
- **详情面板**：完整档案、喜好、自我介绍、Live2D 资源链接
- **Live2D 资源**：
  - Preview — 跳转到 Bestdori 官方 Live2D 查看器
  - Download — 直接下载 buildData.asset（Unity AssetBundle 格式）

---

## ⚠️ 注意事项

1. **Live2D 格式**：`buildData.asset` 是 Unity AssetBundle 格式，不能直接播放。需要使用专用工具转换：
   - [bestdori-Downloader](https://github.com/Electronicute/bestdori-Downloader)
   - [B站转换教程](https://www.bilibili.com/read/cv34897234)

2. **图片联网**：浏览器中的角色图标和主视觉图需要联网加载，文字数据已内嵌

3. **请求频率**：爬虫脚本已内置随机间隔（0.8~2.5秒）和重试机制，请勿调得过快以免被封

4. **乐队信息限制**：Bestdori API 的乐队接口仅返回 `bandName`，没有成立时间、成员列表等额外信息

---

## 📄 开源参考

- [bestdori-api](https://github.com/WindowsSov8forUs/bestdori-api) — Python 封装库
- [bestdori-Downloader](https://github.com/Electronicute/bestdori-Downloader) — 资源下载工具

---

生成日期：2026-08-12
