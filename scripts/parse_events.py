# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：python scripts/parse_events.py
# 输入：research/page_events.html（bandori.fans 演出列表页存档）
# 输出：结构化演出行；仅解析本地存档，不联网
# ================
import re,html,json
def clean(x):
    x=re.sub(r'<span class="bf-mark".*?</span>','',x,flags=re.S)
    return re.sub(r'[\u200c\u200d\u200e\u200f\u2060-\u206f]','',html.unescape(re.sub(r'<[^>]+>','',x))).strip()
s=open('page_events.html',encoding='utf-8').read()
rows=[]
for m in re.finditer(r'<tr class="bf-clickable-row"[^>]*>(.*?)</tr>',s,re.S):
    b=m.group(1)
    date=re.search(r'<time dateTime="([^"]+)">',b)
    href=re.search(r'class="bf-clickable-row-anchor" href="([^"]+)"',b)
    title=re.search(r'class="td-link td-trunc"><span>(.*?)</span>',b,re.S)
    band=re.search(r'class="td-band"[^>]*>(.*?)</span>',b,re.S)
    venue=re.findall(r'class="td-link td-trunc">(.*?)</span>',b,re.S)
    thumb=re.search(r'class="bf-event-thumb" src="([^"]+)"',b)
    official=re.search(r'class="bf-td-official-link"[^>]*href="([^"]+)"',b)
    rows.append({'date':date.group(1) if date else '','href':href.group(1) if href else '','title':clean(title.group(1)) if title else '','band':clean(band.group(1)) if band else '','venue':clean(venue[-1]) if venue else '','thumb':thumb.group(1) if thumb else '','official':official.group(1) if official else ''})
json.dump(rows,open('bf_events_top.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(rows))
for r in rows[:8]: print(r)
