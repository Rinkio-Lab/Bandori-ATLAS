#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Bestdori 角色数据爬虫
======================
功能：爬取 bestdori.com 的角色信息、乐队信息、Live2D 资源链接
作者：AI Assistant
日期：2026-08-12

使用方法：
    python bestdori_crawler.py

输出文件：
    - bestdori_characters_1_40.json    原始角色数据
    - bestdori_data.json               整理后的分组数据
    - bestdori_data_enriched.json        增强数据（含资源链接）
"""

import requests
import json
import time
import random
from datetime import datetime

# ========== 配置 ==========
BASE_URL = "https://bestdori.com/api/characters/{id}.json"
BANDS_MAIN_URL = "https://bestdori.com/api/bands/main.1.json"
BANDS_ALL_URL = "https://bestdori.com/api/bands/all.1.json"

START_ID = 1
END_ID = 40
MAX_RETRIES = 3
RETRY_DELAY = 2
SLEEP_MIN = 0.8
SLEEP_MAX = 2.5
TIMEOUT = 15

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
]


def get_headers():
    """随机获取一组请求头"""
    return {
        "User-Agent": random.choice(USER_AGENTS),
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8,ja;q=0.7",
        "Referer": "https://bestdori.com/",
        "Connection": "keep-alive",
    }


def fetch_character(char_id, max_retries=MAX_RETRIES):
    """获取单个角色信息，带重试逻辑"""
    url = BASE_URL.format(id=char_id)
    for attempt in range(1, max_retries + 1):
        try:
            print(f"  [ID={char_id}] 第 {attempt} 次请求...")
            resp = requests.get(url, headers=get_headers(), timeout=TIMEOUT)
            if resp.status_code == 200:
                content_type = resp.headers.get('Content-Type', '')
                if 'json' in content_type:
                    data = resp.json()
                    print(f"  [ID={char_id}] 成功获取 | {data.get('characterName', ['?'])[0]}")
                    return data
                else:
                    print(f"  [ID={char_id}] 返回非JSON: {content_type}")
            elif resp.status_code == 404:
                print(f"  [ID={char_id}] 404 角色不存在")
                return None
            else:
                print(f"  [ID={char_id}] HTTP {resp.status_code}")
        except requests.exceptions.Timeout:
            print(f"  [ID={char_id}] 请求超时")
        except requests.exceptions.ConnectionError:
            print(f"  [ID={char_id}] 连接错误")
        except Exception as e:
            print(f"  [ID={char_id}] 异常: {e}")

        if attempt < max_retries:
            wait = RETRY_DELAY * attempt + random.uniform(0, 1)
            print(f"  [ID={char_id}] 等待 {wait:.1f}s 后重试...")
            time.sleep(wait)
        else:
            print(f"  [ID={char_id}] 重试次数用尽，跳过")
    return None


def enrich_character_data(char_id, cdata):
    """为角色数据添加资源链接"""
    char_id_int = int(char_id)
    cdata['_icon_url'] = f"https://bestdori.com/res/icon/chara_icon_{char_id_int}.png"
    cdata['_kv_url'] = f"https://bestdori.com/assets/jp/ui/character_kv_image/{char_id_int:03d}_rip/image.png"

    live2d_links = []
    scm = cdata.get('seasonCostumeListMap', {}).get('entries', {})
    for season, season_data in scm.items():
        entries = season_data.get('entries', [])
        for entry in entries:
            l2d_name = entry.get('live2dAssetBundleName', '')
            costume_type = entry.get('costumeType', '')
            season_type = entry.get('seasonType', '')
            if l2d_name:
                live2d_links.append({
                    'name': l2d_name,
                    'costumeType': costume_type,
                    'seasonType': season_type,
                    'viewer_url': f"https://bestdori.com/tool/live2d/asset/jp/live2d/chara/{l2d_name}",
                    'builddata_url': f"https://bestdori.com/assets/jp/live2d/chara/{l2d_name}_rip/buildData.asset"
                })
    cdata['_live2d_links'] = live2d_links
    return cdata


def enrich_band_data(band_id, bdata):
    """为乐队数据添加资源链接"""
    bdata['_icon_url'] = f"https://bestdori.com/res/icon/band_{band_id}.svg"
    bdata['_logoL_url'] = f"https://bestdori.com/assets/jp/band/logo/{int(band_id):03d}_rip/logoL.png"
    bdata['_logoS_url'] = f"https://bestdori.com/assets/jp/band/logo/{int(band_id):03d}_rip/logoS.png"
    return bdata


def main():
    print("=" * 60)
    print("Bestdori 角色爬虫启动")
    print(f"时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"目标: 角色 ID {START_ID} ~ {END_ID}")
    print("=" * 60)

    # 1. 爬取角色
    characters = {}
    for char_id in range(START_ID, END_ID + 1):
        print(f"
[{char_id}/{END_ID}] 正在爬取角色 {char_id}...")
        data = fetch_character(char_id)
        if data is not None:
            characters[str(char_id)] = enrich_character_data(char_id, data)
        if char_id < END_ID:
            sleep_time = random.uniform(SLEEP_MIN, SLEEP_MAX)
            print(f"  休眠 {sleep_time:.2f}s...")
            time.sleep(sleep_time)

    # 2. 获取乐队信息
    print("
正在获取乐队信息...")
    resp = requests.get(BANDS_MAIN_URL, headers=get_headers(), timeout=15)
    bands = resp.json()
    for bid in bands:
        bands[bid] = enrich_band_data(bid, bands[bid])

    resp = requests.get(BANDS_ALL_URL, headers=get_headers(), timeout=15)
    bands_all = resp.json()

    # 3. 按乐队分组
    band_groups = {}
    for cid, cdata in characters.items():
        band_id = str(cdata.get('bandId', 0))
        if band_id not in band_groups:
            band_groups[band_id] = {
                'band_info': bands.get(band_id, bands_all.get(band_id, {})),
                'characters': []
            }
        band_groups[band_id]['characters'].append({'id': cid, 'data': cdata})

    # 4. 保存文件
    print("
保存文件中...")

    with open('bestdori_characters_1_40.json', 'w', encoding='utf-8') as f:
        json.dump(characters, f, ensure_ascii=False, indent=2)
    print("  -> bestdori_characters_1_40.json")

    with open('bestdori_data.json', 'w', encoding='utf-8') as f:
        json.dump({'characters': characters, 'bands': bands, 'bands_all': bands_all, 'band_groups': band_groups}, f, ensure_ascii=False, indent=2)
    print("  -> bestdori_data.json")

    with open('bestdori_data_enriched.json', 'w', encoding='utf-8') as f:
        json.dump({'characters': characters, 'bands': bands, 'band_groups': band_groups}, f, ensure_ascii=False, indent=2)
    print("  -> bestdori_data_enriched.json")

    print(f"
完成！角色: {len(characters)} 个, 乐队: {len(bands)} 个")


if __name__ == '__main__':
    main()
