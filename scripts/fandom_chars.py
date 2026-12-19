# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：python scripts/fandom_chars.py（限速访问 Bandori Fandom / Wikipedia api.php）
# 输出：research/fandom_chars.json（60 位角色五语名与档案）
# 仅重新采集百科时运行；遵守 CC BY-SA
# ================
import urllib.request,json,urllib.parse,time,re
TITLES = {
'afterglow':['Mitake Ran','Aoba Moca','Uehara Himari','Udagawa Tomoe','Hazawa Tsugumi'],
'ave-mujica':['Misumi Uika','Wakaba Mutsumi','Yahata Umiri','Yuutenji Nyamu','Togawa Sakiko'],
'hello-happy-world':['Tsurumaki Kokoro','Seta Kaoru','Kitazawa Hagumi','Matsubara Kanon','Michelle'],
'morfonica':['Kurata Mashiro','Kirigaya Touko','Hiromachi Nanami','Futaba Tsukushi','Yashio Rui'],
'mygo':['Takamatsu Tomori','Chihaya Anon','Kaname Raana','Nagasaki Soyo','Shiina Taki'],
'pastel-palettes':['Maruyama Aya','Hikawa Hina','Shirasagi Chisato','Yamato Maya','Wakamiya Eve'],
'poppin-party':['Toyama Kasumi','Hanazono Tae','Ushigome Rimi','Yamabuki Saaya','Ichigaya Arisa'],
'raise-a-suilen':['Wakana Rei','Asahi Rokka','Satou Masuki','Nyubara Reona','Tamade Chiyu'],
'roselia':['Minato Yukina','Hikawa Sayo','Imai Lisa','Udagawa Ako','Shirokane Rinko'],
'yumemita':['Nakamachi Arale','Miyanaga Nonoka','Minetsuki Ritsu','Fuji Miyako','Sengoku Yuno'],
'millsage':['Kotohira Nagi','Hamasaki Mahoro','Shiomi Hotaru','Izumi Houka','Izawa Natsume'],
'ikka-dumb-rock':['Yakura Yomogi','Umezato Chieri','Suga Raika','Shinomiya Shizuku','Mahashi Miku'],
}
allt=[x for v in TITLES.values() for x in v]
print('titles',len(allt))
def api(params):
    u='https://bandori.fandom.com/api.php?'+urllib.parse.urlencode(params)
    r=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (compatible; BandoriChronicleResearch/0.1; noncommercial)'})
    return json.load(urllib.request.urlopen(r,timeout=60))
res={}
for i in range(0,len(allt),30):
    batch=allt[i:i+30]
    d=api({'action':'query','prop':'revisions','rvprop':'content','rvslots':'main','titles':'|'.join(batch),'format':'json','formatversion':'2'})
    for p in d['query']['pages']:
        if 'revisions' not in p: print('MISS',p['title']); continue
        res[p['title']]=p['revisions'][0]['slots']['main']['content']
    print('batch',i,'got',len(res))
    time.sleep(1.5)
FIELDS=['Kanji Name','Chinese Name','Korean Name','English Name','Band','Position','Instrument','Image Color','Image Color Name','Birthday','Zodiac','Height','Likes','Hobbies','Seiyuu','School_S3','Year_S3','Epithet']
out={}
for t,wt in res.items():
    d={}
    for f in FIELDS:
        m=re.search(r'^\|\s*'+re.escape(f)+r'\s*=\s*(.*?)\s*$',wt,re.M)
        if m: d[f]=m.group(1).strip()
    out[t]=d
json.dump({'titles':TITLES,'chars':out},open('fandom_chars.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('parsed',len(out))
for t in ['Toyama Kasumi','Shiomi Hotaru','Mahashi Miku','Wakana Rei','Michelle']:
    print('\n',t,out.get(t))
