# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：在项目根目录运行 python scripts/build_lives.py
# 输入：research/{bf_sections.json,bf_events_top.json}
# 输出：assets/data/lives.js（113 条演出、歌曲、发售、新闻、曲单）
# 仅 bandori.fans 原始抓取材料变化时运行
# ================
import json,re,os
R='research/'
sec=json.load(open(R+'bf_sections.json',encoding='utf-8'))
top=json.load(open(R+'bf_events_top.json',encoding='utf-8'))
BANDSLUG=['poppin-party','afterglow','pastel-palettes','roselia','hello-happy-world','raise-a-suilen','morfonica','mygo','ave-mujica','yumemita','millsage','ikka-dumb-rock']
LIVEBAND={
 'Ave Mujica':'ave-mujica','RAISE A SUILEN':'raise-a-suilen','millsage':'millsage','一家Dumb Rock!':'ikka-dumb-rock',
 'MyGO!!!!!':'mygo','Roselia':'roselia','MUGENDAI MYU-TYPE':'yumemita','Poppin’Party':'poppin-party',
 'POPPIN’PARTY':'poppin-party','HELLO,HAPPY WORLD!':'hello-happy-world','MORFONICA':'morfonica',
 'AFTERGLOW':'afterglow','PASTEL*PALETTES':'pastel-palettes','IKKA DUMB ROCK!':'ikka-dumb-rock','MILLSAGE':'millsage'}
def clean(s): return re.sub(r'[\u200c\u200d\u200e\u200f\u2060-\u206f\u00ad]','',s).strip()

lives={}
for e in top:
    key=(e['date'],clean(e['title']))
    lives[key]={'date':e['date'],'title':clean(e['title']),'band':LIVEBAND.get(clean(e['band']),''),
      'venue':clean(e['venue']),'official':e['official'],'href':'https://bandori.fans'+e['href'],
      'thumb':e['thumb'],'detail':True,'src':'B2'}
for slug,secs in sec.items():
    for r in secs.get('演出',{}).get('rows',[]):
        if not r['date']: continue
        key=(r['date'],clean(r['title']))
        if key in lives: continue
        lives[key]={'date':r['date'],'title':clean(r['title']),'band':slug,'venue':'','official':'',
          'href':'https://bandori.fans'+r['href'],'thumb':'','detail':False,'src':'B1'}
L=sorted(lives.values(),key=lambda x:x['date'],reverse=True)
for i,e in enumerate(L): e['id']='L%03d'%(i+1)

def collect(section):
    out=[]
    for slug,secs in sec.items():
        for r in secs.get(section,{}).get('rows',[]):
            out.append({'date':r['date'],'title':clean(r['title']),'band':slug,'href':'https://bandori.fans'+r['href']})
    return sorted(out,key=lambda x:x['date'] or '',reverse=True)
songs=collect('歌曲'); releases=collect('CD 作品'); news=collect('新闻'); setlists=collect('演出曲单')

FEATURED={
 'title':'一家Dumb Rock! 1st GIG「ピース&グルーヴ」','date':'2026-12-12','open':'17:00','start':'18:00 (JST)',
 'venue':'duo MUSIC EXCHANGE','address':'〒150-0043 東京都渋谷区道玄坂2-14-8 O-EASTビル 1F',
 'official':'https://bang-dream.com/','href':'https://bandori.fans/zh-Hans/events/ikka-dumb-rock-1-st-gig-pisu-and-guruvu',
 'setlist':'未开始 · 开演后可补充曲目单','source':'bang-dream.com','src':'B3',
 'note':'开场 17:00 / 开演 18:00；最速先行抽選已结束。场贩 13:30–16:30 开场前、17:00–开演。',
 'news':['millsage和一家Dumb Rock!的第1次LIVE开催决定!（2026-06-26）'],
 'ticket':['一家Dumb Rock! 1st Single「ピースフル・ピーシーズ!」（2026-09-30）持碟抽选券可参加'],
}

with open('assets/data/lives.js','w',encoding='utf-8') as f:
    f.write('/* live / song / release / news / setlist data: bandori.fans CC BY-NC-SA 4.0 */\nwindow.BC_DATA = window.BC_DATA || {};\n')
    for k,v in [('lives',L),('songs',songs),('releases',releases),('news',news),('setlists',setlists),('featuredLive',FEATURED)]:
        f.write('BC_DATA.%s = %s;\n'%(k,json.dumps(v,ensure_ascii=False,separators=(',',':'))))
print('lives.js',os.path.getsize('assets/data/lives.js'))
print('lives',len(L),'songs',len(songs),'releases',len(releases),'news',len(news),'setlists',len(setlists))
print('detailed',sum(1 for x in L if x['detail']))
print('sample',L[0])
