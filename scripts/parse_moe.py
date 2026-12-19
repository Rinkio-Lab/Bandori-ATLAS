# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：python scripts/parse_moe.py
# 输入：research/moe_timeline_webfetch.md（萌娘百科《事件年表》存档）
# 输出：research/moe_timeline.json；仅解析本地存档，不联网
# ================
import re,json,html
def strip_links(s):
    # remove markdown (url "title") parts, tolerate parentheses inside titles
    out=[]; i=0
    while i < len(s):
        if s.startswith('](', i):
            depth=1; j=i+2
            while j < len(s) and depth>0:
                if s[j]=='(': depth+=1
                elif s[j]==')': depth-=1
                j+=1
            i=j; continue
        out.append(s[i]); i+=1
    return ''.join(out)

s=open('moe_timeline_webfetch.md',encoding='utf-8').read()
# split by year headings
parts=re.split(r'^## (\d{4})年\s*$',s,flags=re.M)
out=[]
for i in range(1,len(parts),2):
    year=int(parts[i]); body=parts[i+1]
    for line in body.split('\n'):
        line=line.strip()
        if not line.startswith('- '): continue
        t=line[2:].strip()
        # strip markdown links -> text
        t=strip_links(t)
        t=re.sub(r'\(https?://[^\s)]*\)','',t)
        t=re.sub(r'https?://[^\s)]*','',t)
        t=t.replace('[[','').replace(']]','').replace('[','').replace(']','')
        t=t.replace('BanG_Dream!星の鼓動','BanG_Dream![星の鼓動]')
        t=re.sub(r'\[\[\d+\]\]\([^)]*\)','',t)
        t=re.sub(r'\[\]\([^)]*\)','',t)
        t=html.unescape(t).strip()
        if len(t)<6: continue
        m=re.match(r'^(\d{1,2})月(\d{1,2})[、,・]?(\d{1,2})?日?',t)
        md=None; day=None
        if m:
            md=int(m.group(1)); day=int(m.group(2))
        else:
            m2=re.match(r'^(\d{1,2})月(\d{1,2})日',t)
            if m2: md=int(m2.group(1)); day=int(m2.group(2))
        out.append({'year':year,'month':md,'day':day,'text':t})
json.dump(out,open('moe_timeline.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
from collections import Counter
print('total',len(out))
print(Counter(e['year'] for e in out))
print('no date',sum(1 for e in out if e['month'] is None))
for e in out[:3]+out[-3:]: print(e['year'],e['month'],e['day'],e['text'][:70])
