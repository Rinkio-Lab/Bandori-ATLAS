# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：在项目根目录运行 python scripts/build_core.py
# 输入：research/{fandom_chars.json,members_raw.json,bf_sections.json}
# 输出：assets/data/core.js（12 团 / 61 人 / 20 条来源）
# 依赖：pip install opencc-python-reimplemented；仅首次构建年谱时运行
# ================
import json,re,os
from opencc import OpenCC
s2t=OpenCC('s2t'); t2s=OpenCC('t2s')
R='research/'
f=json.load(open(R+'fandom_chars.json',encoding='utf-8'))
TITLES=f['titles']; CH=f['chars']
mr=json.load(open(R+'members_raw.json',encoding='utf-8'))
sec=json.load(open(R+'bf_sections.json',encoding='utf-8'))

BANDS=[
 ('poppin-party','Poppin\'Party','#FF3377','svg','GBP','live',2015,'2015-02-28'),
 ('afterglow','Afterglow','#EE3344','svg','GBP','vocal',2017,'2017-03-16'),
 ('pastel-palettes','Pastel*Palettes','#33DDAA','svg','GBP','vocal',2017,'2017-03-16'),
 ('roselia','Roselia','#3344AA','svg','GBP','live',2017,'2017-04-19'),
 ('hello-happy-world','Hello, Happy World!','#FFDD00','svg','GBP','vocal',2017,'2017-03-16'),
 ('raise-a-suilen','RAISE A SUILEN','#33CCCC','svg','GBP','live',2018,'2018-07-17'),
 ('morfonica','Morfonica','#33AAFF','svg','GBP','live',2020,'2020-03-16'),
 ('mygo','MyGO!!!!!','#3388BB','svg','Our Notes','live',2022,'2022-12-21'),
 ('ave-mujica','Ave Mujica','#881144','webp','Our Notes','live',2023,'2023-09-14'),
 ('yumemita','MUGENDAI MYU-TYPE','#FF7788','webp','Our Notes','live',2023,'2023-11-21'),
 ('millsage','millsage','#AA22EE','webp','Our Notes','vocal',2026,'2026-01-12'),
 ('ikka-dumb-rock','Ikka Dumb Rock!','#FFAA33','webp','Our Notes','vocal',2026,'2026-01-12'),
]
TAG={
'poppin-party':{'zh':'闪闪发光、心动不已的起点','ja':'キラキラドキドキの始まり','en':'Where the sparkling, heart-pounding feeling began','ko':'반짝반짝 두근두근의 시작'},
'afterglow':{'zh':'五个人，一直在一起','ja':'五人、ずっと一緒','en':'Five childhood friends, always together','ko':'다섯 명, 언제나 함께'},
'pastel-palettes':{'zh':'偶像与乐器之间的缝隙','ja':'アイドルと楽器のあいだ','en':'Somewhere between idols and instruments','ko':'아이돌과 악기 사이'},
'roselia':{'zh':'以完美为目标的哥特摇滚','ja':'完璧を目指すゴシックロック','en':'Gothic rock in pursuit of perfection','ko':'완벽을 향한 고딕 록'},
'hello-happy-world':{'zh':'把笑容带到全世界','ja':'世界に笑顔を','en':'Bringing smiles to the whole world','ko':'세상에 웃음을'},
'raise-a-suilen':{'zh':'把幕布掀起来','ja':'御簾を上げろ','en':'Raise the curtain','ko':'막을 올려라'},
'morfonica':{'zh':'在音符里找到自己的颜色','ja':'音の中で自分の色を見つける','en':'Finding ones own colour in the notes','ko':'음표 속에서 자신의 색을 찾다'},
'mygo':{'zh':'迷路也不要停下','ja':'迷っても進む','en':'Lost, but still moving forward','ko':'길을 잃어도 멈추지 않다'},
'ave-mujica':{'zh':'假面之下的舞台','ja':'仮面の下の舞台','en':'The stage beneath the masks','ko':'가면 아래의 무대'},
'yumemita':{'zh':'把梦无限放大','ja':'夢を無限大に','en':'Dreams without limits','ko':'꿈을 무한대로'},
'millsage':'',
'ikka-dumb-rock':'',
}
TAG['millsage']={'zh':'键盘主导的新世代','ja':'鍵盤が主役の新世代','en':'A new generation led by the keyboard','ko':'키보드가 이끄는 새로운 세대'}
TAG['ikka-dumb-rock']={'zh':'双主唱、一家人的摇滚','ja':'ツインボーカル、家族のロック','en':'Twin vocals, one loud family','ko':'트윈 보컬, 한 가족의 록'}

BAND_NAME={
'poppin-party':{'ja':'Poppin’Party','ko':'Poppin’Party','zh':'Poppin’Party'},
'afterglow':{'ja':'Afterglow','ko':'Afterglow','zh':'Afterglow'},
'pastel-palettes':{'ja':'Pastel＊Palettes','ko':'Pastel＊Palettes','zh':'Pastel＊Palettes'},
'roselia':{'ja':'Roselia','ko':'Roselia','zh':'Roselia'},
'hello-happy-world':{'ja':'ハロー、ハッピーワールド！','ko':'Hello, Happy World!','zh':'Hello, Happy World!'},
'raise-a-suilen':{'ja':'RAISE A SUILEN','ko':'RAISE A SUILEN','zh':'RAISE A SUILEN'},
'morfonica':{'ja':'Morfonica','ko':'Morfonica','zh':'Morfonica'},
'mygo':{'ja':'MyGO!!!!!','ko':'MyGO!!!!!','zh':'MyGO!!!!!'},
'ave-mujica':{'ja':'Ave Mujica','ko':'Ave Mujica','zh':'Ave Mujica'},
'yumemita':{'ja':'夢限大みゅーたいぷ','ko':'무한대 뮤타입','zh':'梦限大MewType'},
'millsage':{'ja':'millsage','ko':'밀리지','zh':'millsage'},
'ikka-dumb-rock':{'ja':'一家Dumb Rock!','ko':'잇카 덤브 록!','zh':'一家Dumb Rock!'},
}

def clean(s):
    if not s: return ''
    # expand ruby templates to their kanji parts
    s=re.sub(r'\{\{(?:rubi|ruby)\|([^}]*)\}\}',lambda m:''.join(m.group(1).split('|')[::2]) if m.group(0).startswith('{{ruby') else ''.join(m.group(1).split('|')[::2]),s)
    s=re.sub(r'\{\{[^}]*\}\}','',s)
    s=re.sub(r'\[\[([^\]|]*\|)?([^\]]*)\]\]',r'\2',s)
    s=re.sub(r'<ref[^>]*>.*?</ref>','',s,flags=re.S)
    s=re.sub(r'<[^>]+>',' ',s)
    s=re.sub(r"'{2,}",'',s)
    s=re.sub(r'\s+',' ',s)
    return s.strip(' |/')

# Zhihu chinese names + birth years keyed by fandom title
ZH_YEAR={
'Shirasagi Chisato':('白鹭千圣',2001,'04-06'),'Matsubara Kanon':('松原花音',2001,'05-11'),
'Imai Lisa':('今井莉莎',2001,'08-25'),'Shirokane Rinko':('白金燐子',2001,'10-17'),
'Minato Yukina':('凑友希那',2001,'10-26'),'Yamato Maya':('大和麻弥',2001,'11-03'),
'Maruyama Aya':('丸山彩',2001,'12-27'),'Seta Kaoru':('濑田薰',2002,'02-28'),
'Hikawa Sayo':('冰川纱夜',2002,'03-20'),'Hikawa Hina':('冰川日菜',2002,'03-20'),
'Mitake Ran':('美竹兰',2002,'04-10'),'Udagawa Tomoe':('宇田川巴',2002,'04-15'),
'Satou Masuki':('佐藤益木',2002,'05-12'),'Yamabuki Saaya':('山吹沙绫',2002,'05-19'),
'Wakamiya Eve':('若宫伊芙',2002,'06-27'),'Toyama Kasumi':('户山香澄',2002,'07-14'),
'Kitazawa Hagumi':('北泽育美',2002,'07-30'),'Tsurumaki Kokoro':('弦卷心',2002,'08-08'),
'Aoba Moca':('青叶摩卡',2002,'09-03'),'Okusawa Misaki':('奥泽美咲',2002,'10-01'),
'Uehara Himari':('上原绯玛丽',2002,'10-23'),'Ichigaya Arisa':('市谷有咲',2002,'10-27'),
'Hanazono Tae':('花园多惠',2002,'12-04'),'Hazawa Tsugumi':('羽泽鸫',2003,'01-07'),
'Wakana Rei':('和奏瑞依',2003,'01-13'),'Ushigome Rimi':('牛込里美',2003,'03-23'),
'Hiromachi Nanami':('广町七深',2003,'06-16'),'Udagawa Ako':('宇田川亚子',2003,'07-03'),
'Asahi Rokka':('朝日六花',2003,'07-17'),'Futaba Tsukushi':('二叶筑紫',2003,'09-15'),
'Yashio Rui':('八潮瑠唯',2003,'11-19'),'Kirigaya Touko':('桐谷透子',2003,'12-16'),
'Kurata Mashiro':('仓田真白',2004,'02-19'),'Yahata Umiri':('八幡海铃',2004,'04-07'),
'Nagasaki Soyo':('长崎素世',2004,'05-27'),'Yuutenji Nyamu':('祐天寺若麦',2004,'06-01'),
'Misumi Uika':('三角初华',2004,'06-26'),'Shiina Taki':('椎名立希',2004,'08-09'),
'Chihaya Anon':('千早爱音',2004,'09-08'),'Sumita Mana':('纯田真奈',2004,'10-02'),
'Takamatsu Tomori':('高松灯',2004,'11-22'),'Wakaba Mutsumi':('若叶睦',2005,'01-14'),
'Togawa Sakiko':('丰川祥子',2005,'02-14'),'Tamade Chiyu':('珠手知由',2005,'12-07'),
'Kaname Raana':('要乐奈',2006,'02-22'),'Nyubara Reona':('鳰原令王那',2006,'03-25'),
}
OVERRIDES={
 'Misumi Uika':{'en':'Uika Misumi','ko':'미스미 우이카'},
 'Michelle':{'zh':'米歇尔','ko':'미셸'},
}
MONTHS={m:i+1 for i,m in enumerate(['January','February','March','April','May','June','July','August','September','October','November','December'])}
def bd(s):
    s=clean(s)
    m=re.search(r'([A-Za-z]+)\s+(\d{1,2})',s)
    if not m or m.group(1) not in MONTHS: return None
    return '%02d-%02d'%(MONTHS[m.group(1)],int(m.group(2)))

# map cid -> fandom title
CID2T={}
for band,titles in TITLES.items():
    arr=mr.get(band,[])
    for t,a in zip(titles,arr): CID2T[a['cid']]=t

members=[]
for band,titles in TITLES.items():
    arr=mr.get(band,[])
    amap={a['cid']:a for a in arr}
    for t in titles:
        c=CH.get(t,{}); a=None
        for cid,tt in CID2T.items():
            if tt==t: a=amap.get(cid)
        zh=ZH_YEAR.get(t,(None,None,None))[0]
        if not zh:
            cand=clean(c.get('Chinese Name',''))
            cand=re.split(r'\s*/\s*',cand)[0]
            zh=t2s.convert(cand) if cand else ''
        ov=OVERRIDES.get(t,{})
        if 'zh' in ov: zh=ov['zh']
        zh=(zh or '').replace(' ','')
        zht=s2t.convert(zh) if zh else ''
        ja=clean(c.get('Kanji Name',''))
        if '/' in ja: ja=ja.split('/')[-1].strip()
        bfj=a['name_ja'] if a else ''
        stage=''
        if bfj and '/' in bfj:
            stage,bfj=bfj.split('/',1); stage=stage.strip(); bfj=bfj.strip()
        if bfj and bfj!=ja and not stage: stage=bfj
        if not ja: ja=bfj or en
        en=clean(c.get('English Name','')) or t
        ko=clean(c.get('Korean Name',''))
        ko=re.split(r'\s*/\s*',ko)[0]
        if '|' in ko or '=' in ko: ko=''
        if 'en' in ov: en=ov['en']
        if 'ko' in ov: ko=ov['ko']
        b=bd(c.get('Birthday',''))
        if not b and a:
            mm=re.search(r'(\d{2})\.(\d{2})',a['meta'])
            if mm: b=mm.group(1)+'-'+mm.group(2)
        if not b and ZH_YEAR.get(t): b=ZH_YEAR[t][2]
        yr=ZH_YEAR.get(t,(None,None,None))[1]
        meta=a['meta'] if a else ''
        role=meta.split('·')[0].strip() if meta else clean(c.get('Position','')).split(',')[0]
        color=clean(c.get('Image Color',''))
        if not re.match(r'^#[0-9a-fA-F]{6}$',color): color=next(x[2] for x in BANDS if x[0]==band)
        cv=clean(c.get('Seiyuu',''))
        cv=re.sub(r'\s*\(',' (',cv).strip()
        initial=(a['initial'] if a else (ja[0] if ja else en[0]))
        members.append({
          'id':t.lower().replace(' ','-'),'title':t,'band':band,
          'name':{'zh':zh,'zht':zht,'ja':ja,'en':en,'ko':ko},
          'bd':b,'by':yr,'role':role,'cv':cv,'color':color,'initial':initial,
          'stage':stage,'bf':bfj,
          'school':clean(c.get('School_S3','')),'height':clean(c.get('Height','')),
          'likes':clean(c.get('Likes','')),'hobby':clean(c.get('Hobbies','')),
          'src': 'F1' if not a else 'F1+B1'
        })
# associated character (sumimi) from Zhihu + Fandom
c=CH.get('Sumita Mana',{})
members.append({
 'id':'sumita-mana','title':'Sumita Mana','band':'sumimi','main':False,
 'name':{'zh':'纯田真奈','zht':'純田真奈','ja':'純田 まな','en':'Mana Sumita','ko':'스미타 마나'},
 'bd':'10-02','by':2004,'role':'Vo.','cv':'反田葉月','color':'#F2A0B8','initial':'純',
 'school':'','height':'','likes':'甜甜圈','hobby':'','src':'Z1+F1'})

bands=[]
for slug,name,color,ext,game,kind,yr,debut in BANDS:
    bands.append({'slug':slug,'name':name,'color':color,
      'mark':'assets/img/marks/%s.%s'%(slug,ext),'logo':'assets/img/logos/%s.svg'%slug,
      'game':game,'kind':kind,'year':yr,'debut':debut,'label':BAND_NAME[slug],'tag':TAG[slug],
      'members':[m['id'] for m in members if m['band']==slug]})

AFFILIATES=[
 {'slug':'glitter-green','name':'Glitter*Green','zh':'Glitter*Green','color':'#7A9B4E','note':'花咲川女子学园的学姐乐队；香澄在 Space 看过她们的演出后决定组乐队。','src':'Z1+F2'},
 {'slug':'chispa','name':'CHiSPA','zh':'CHiSPA','color':'#77AACC','note':'山吹沙绫初中时与海野夏希等人组成的乐队，沙绫因母亲病退团。','src':'Z1+F2'},
 {'slug':'cry chic','name':'CRYCHIC','zh':'CRYCHIC','color':'#8899AA','note':'丰川祥子组建、后解散的乐队，是 MyGO!!!!! 与 Ave Mujica 的共同前史。','src':'F2'},
 {'slug':'sumimi','name':'sumimi','zh':'sumimi','color':'#F2A0B8','note':'三角初华（初音）与纯田真奈的二人偶像组合。','src':'F2+BAIKE'},
 {'slug':'supremacy','name':'Supremacy','zh':'Supremacy','color':'#AA7788','note':'Fandom Wiki 收录的关联团体。','src':'F2'},
 {'slug':'marmalade','name':'Marmalade','zh':'Marmalade','color':'#EE99BB','note':'激励丸山彩成为偶像练习生的偶像组合。','src':'Z1'},
 {'slug':'disruption','name':'DISRUPTION','zh':'DISRUPTION','color':'#776655','note':'要乐奈在 Space 见过的活跃乐队之一。','src':'Z1'},
 {'slug':'the-third','name':'THE THIRD (β)','zh':'THE THIRD (β)','color':'#33CCCC','note':'为三支非演奏团伴奏的后台乐队，后独立为 RAISE A SUILEN。','src':'W1+F2'},
 {'slug':'argonavis','name':'Argonavis from BanG Dream!','zh':'Argonavis','color':'#3355AA','note':'2018 年诞生的男性向对应企划，2021 年独立为 From Argonavis。','src':'W1'},
]

SOURCES=[
 {'id':'Z1','title':'邦多利编年史（考据）','author':'长崎素世','url':'https://zhuanlan.zhihu.com/p/1960570706237587885','kind':'考据长文 / 引子','date':'2026-12-12','license':'著作权归原作者；仅作非商业性引用与链接，摘录结构性事实','use':'世界观纪年锚定（2018 邦历元年、2019 第三年）、46 位角色的出生年月日、乐队结成与幼年关系、附属乐队线索','method':'网页正文读取；图片未转载','note':'原文标注「编辑于 2026-08-15」「随缘更新」，正文目前写到 2018.4.2'},
 {'id':'M1','title':'BanG Dream!/事件年表','author':'萌娘百科 / 萌娘百科 BanG Dream! 编辑组','url':'https://moegirl.uk/index.php?title=BanG_Dream%21%2F%E4%BA%8B%E4%BB%B6%E5%B9%B4%E8%A1%A8&variant=zh','kind':'社区百科年表','date':'2026-12-12','license':'CC BY-NC-SA 4.0（镜像站标注「依 CC BY-NC-SA 4.0 引入」）','use':'现实世界时间线 2014–2025 共 160 条带日期事件：单曲、LIVE、动画、游戏、声优发表','method':'Playwright 有头浏览器通过安全验证后读取 + 正文抓取；繁体由 OpenCC s2t 生成','note':'镜像站 moegirl.uk 声明内容转载自萌娘百科同名页面；原页面 https://zh.moegirl.tw/BanG_Dream!/事件年表'},
 {'id':'M2','title':'BanG Dream!（萌娘百科条目）','author':'萌娘百科','url':'https://zh.moegirl.tw/BanG_Dream!','kind':'社区百科','date':'2026-12-12','license':'CC BY-NC-SA 4.0','use':'作品列表、动画首播年月、广播节目与周年特番等交叉核对','method':'搜索引擎索引摘要 + 站点条目','note':'用于核对，不全文转载'},
 {'id':'B1','title':'bandori.fans 团体详情页（12 团）','author':'bandori.fans 粉丝运营','url':'https://bandori.fans/zh-Hans/bands','kind':'粉丝资料库','date':'2026-12-12','license':'原创内容 CC BY-NC-SA 4.0；底层事实性数据不主张权利','use':'50 位成员的姓名、担当乐器、生日 MM.DD；各团歌曲 / 演出 / CD / 新闻 / 演出曲单各 10 条；数据版本 v 2026-12-12 15:40 JST','method':'限速 HTTP 读取公开 HTML（≥1.2 秒/请求）后解析结构化字段','note':'millsage 与一家 Dumb Rock! 在该站「暂无成员」'},
 {'id':'B2','title':'bandori.fans 演出列表','author':'bandori.fans 粉丝运营','url':'https://bandori.fans/zh-Hans/events','kind':'粉丝资料库','date':'2026-12-12','license':'原创内容 CC BY-NC-SA 4.0','use':'30 条演出的日期、标题、团体、会场、官方链接、视觉图 URL；站内共 598 条资料','method':'公开 HTML 表格解析；仅取首屏 30 条','note':'未做整站批量抓取'},
 {'id':'B3','title':'bandori.fans 演出详情：一家Dumb Rock! 1st GIG','author':'bandori.fans 粉丝运营','url':'https://bandori.fans/zh-Hans/events/ikka-dumb-rock-1-st-gig-pisu-and-guruvu','kind':'粉丝资料库','date':'2026-12-12','license':'原创内容 CC BY-NC-SA 4.0','use':'「即将开演」示例：开演/开场时间、会场地址、官方页面、曲目单状态、场贩信息、数据来源标注','method':'公开 HTML 读取','note':'用于演示详尽 Live 数据字段'},
 {'id':'B4','title':'bandori.fans 图片 API（团体标志）','author':'bandori.fans 粉丝运营','url':'https://api.bandori.fans/v1/images/bands/','kind':'公开图片 CDN','date':'2026-12-12','license':'团体徽标 / 标识属 BanG Dream! Project 权利方；本站仅作非商业识别性引用并署名','use':'12 支乐队的 24px/大尺寸小图标（SVG / WebP），本地留存于 assets/img/marks','method':'按 slug 逐一请求，1 秒间隔','note':'API 根目录与 /v1/health 返回 {"data":{"status":"ok","db":"connected"}}；未发现公开数据 API 文档'},
 {'id':'B5','title':'bandori.fans 声优列表 / 今日纪念日 / 关于本站','author':'bandori.fans 粉丝运营','url':'https://bandori.fans/zh-Hans/voice-actors','kind':'粉丝资料库','date':'2026-12-12','license':'原创内容 CC BY-NC-SA 4.0','use':'「12 个团体 / 50 位声优」统计、今日纪念日页面的数据类型（乐团周年 / 声优生日 / 发售周年 / 演出周年）、站点数据范围说明','method':'公开 HTML 读取','note':'另见 https://bandori.fans/zh-Hans/whatday 与 /about'},
 {'id':'B6','title':'bandori.fans 使用条款 / robots.txt','author':'bandori.fans 粉丝运营','url':'https://bandori.fans/zh-Hans/legal/terms','kind':'法律与许可','date':'2026-12-12','license':'—','use':'CC BY-NC-SA 4.0 适用范围、非官方声明、图片政策、禁止「加重服务负担或商业目的的系统性抓取」条款；robots.txt 明确不封禁生成式 AI 抓取器','method':'公开 HTML / 文本读取','note':'https://bandori.fans/robots.txt · https://bandori.fans/en/legal/terms'},
 {'id':'F1','title':'BanG Dream! Wiki (Fandom) 角色页 60 篇','author':'BanG Dream! Wiki contributors','url':'https://bandori.fandom.com/wiki/Category:Characters','kind':'社区百科 / MediaWiki','date':'2026-12-12','license':'CC BY-SA（Fandom 默认内容许可）','use':'60 位角色的日文汉字名、中文名、韩文名、英文名、生日、担当、声优、印象色、学校；millsage 与一家 Dumb Rock! 的 10 位成员生日与韩文名','method':'MediaWiki API：action=query&prop=revisions&rvslots=main，2 次批量请求（30 titles/次）；另取 Category:Characters / Category:Bands / Category:Other Bands','note':'Fandom 网页直连返回 403，改用其开放 api.php'},
 {'id':'F2','title':'BanG Dream! Wiki (Fandom) 分类页','author':'BanG Dream! Wiki contributors','url':'https://bandori.fandom.com/wiki/Category:Bands','kind':'社区百科 / MediaWiki','date':'2026-12-12','license':'CC BY-SA','use':'附属团体清单：CHiSPA、CRYCHIC、Glitter*Green、Sumimi、Supremacy；Main Bands / Live Bands / Other Bands 分类','method':'MediaWiki API categorymembers','note':'用于附属乐队板块与交叉核对'},
 {'id':'W1','title':'BanG Dream!（英语维基百科）','author':'Wikipedia contributors','url':'https://en.wikipedia.org/wiki/BanG_Dream!','kind':'百科','date':'2026-12-12','license':'CC BY-SA 4.0','use':'企划沿革交叉核对：2015 年 1 月木谷高明立项、2015-02-28 爱美发表、2016-02-24 出道单曲、2017-03-16 GBP 上线、2018 The Third→RAS、2020 Morfonica、12 团 / 9 支现场演奏团的构成','method':'MediaWiki API action=query&prop=extracts&explaintext=1','note':'网页直连被拒，改用 api.php'},
 {'id':'W2','title':'BanG Dream!（中文维基百科）','author':'Wikipedia contributors','url':'https://zh.wikipedia.org/wiki/BanG_Dream!','kind':'百科','date':'2026-12-12','license':'CC BY-SA 4.0','use':'中文译名与作品列表交叉核对','method':'MediaWiki API','note':'—'},
 {'id':'N1','title':'BanG Dream! Franchise Gets New BanG Dream! Our Notes Mobile Game','author':'Anime News Network','url':'https://www.animenewsnetwork.com/cms/.232984','kind':'新闻','date':'2026-12-12','license':'著作权归原媒体；仅引用事实性条目并链接','use':'2026-01-12 新游 Our Notes 发表、millsage 与 Ikka Dumb Rock! 各 5 位成员姓名与担当、企划 2015 年 1 月启动、动画各季时间','method':'检索摘要 + 页面','note':'—'},
 {'id':'N2','title':'BanG Dream! 新游 Our Notes 将于 2026 年推出两组全新乐团亮相','author':'OurPlay','url':'https://www.ourplay.net/news/detail/8877','kind':'新闻','date':'2026-12-12','license':'著作权归原媒体；仅引用事实性条目并链接','use':'新春大发表会 2026 日期、两组新团首次登台（2026-03-01 K-Arena 横滨「moment / memory」）、三位声优','method':'检索摘要','note':'—'},
 {'id':'N3','title':'至此分家！《BanG Dream! 少女乐团派对！》宣布正式分割团体划分','author':'GameKee','url':'https://www.gamekee.com/zsca2/689604.html','kind':'新闻 / 社区解读','date':'2026-12-12','license':'著作权归原媒体；仅引用事实性条目并链接','use':'2026-01-12 双线运营、GBP 保留 7 团 / Our Notes 5 团、两组新团中文名、总制作人根本雄贵公开信背景','method':'检索摘要','note':'社区观点部分未采信为事实'},
 {'id':'N4','title':'Bushiroad Reveals New BanG Dream! Our Notes Mobile Game','author':'Final Weapon','url':'https://finalweapon.net/2026/01/12/bang-dream-our-notes-mobile-game-reveal/','kind':'新闻','date':'2026-12-12','license':'著作权归原媒体；仅引用事实性条目并链接','use':'2026 夏「BanG Dream! YUME∞MITA」动画、Ave Mujica prima aurora 2026 秋、新团成员英文名','method':'检索摘要','note':'—'},
 {'id':'BAIKE','title':'纯田真奈（百度百科 / 抖音百科）','author':'百度百科 / 抖音百科','url':'https://baike.baidu.com/item/纯田真奈/63628514','kind':'百科','date':'2026-12-12','license':'著作权归原站；仅引用事实性条目并链接','use':'sumimi 二人组设定、与三角初华的关系；用于说明知乎年表中「纯田真奈」不属于 12 团','method':'检索摘要','note':'与 https://www.baike.com/wikiid/7590747564758466587 交叉核对'},
 {'id':'P1','title':'BanG Dream! Girls Band Party API 文档（bandori.party / MagiCircles）','author':'MagiCircles / Bandori Party','url':'https://github.com/MagiCircles/BanGDream/wiki/API-Members','kind':'API 文档','date':'2026-12-12','license':'文档依仓库许可','use':'作为成员 / 活动数据字段的历史参照（birthday、i_band、school 等），未直接调用其接口','method':'检索摘要','note':'另见 https://github.com/MagiCircles/BanGDream/wiki/API-Events'},
 {'id':'O1','title':'BanG Dream! 官方站点','author':'BanG Dream! Project / Bushiroad','url':'https://bang-dream.com/','kind':'官方','date':'2026-12-12','license':'权利方所有；仅链接','use':'演出详情页「官方页面」链接目标、官方创作指引参照','method':'经 bandori.fans 条目间接引用','note':'https://bang-dream.com/bdp-guideline/'},
]

META={'title':'CiRCLE 年譜','subtitle':'BanG Dream! 双线编年史','version':'0.9.0','built':'2026-12-12',
  'dataVersion':'bandori.fans v 2026-12-12 15:40 JST',
  'count':{'bands':12,'members':60,'lives':None,'world':None,'real':None,'sources':len(SOURCES)}}

def dump(obj,path,var):
    with open(path,'w',encoding='utf-8') as f:
        f.write('/* Generated from documented public sources. See 参考文献 page. */\n')
        f.write('window.BC_DATA = window.BC_DATA || {};\n')
        f.write('BC_DATA.%s = '%var)
        f.write(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
        f.write(';\n')
    print(path,os.path.getsize(path))

dump(bands,'assets/data/core.js','bands')
# core.js must hold multiple -> rewrite
with open('assets/data/core.js','w',encoding='utf-8') as f:
    f.write('/* Generated from public sources; provenance in BC_DATA.sources */\nwindow.BC_DATA = window.BC_DATA || {};\n')
    for k,v in [('bands',bands),('members',members),('affiliates',AFFILIATES),('sources',SOURCES),('meta',META)]:
        f.write('BC_DATA.%s = %s;\n'%(k,json.dumps(v,ensure_ascii=False,separators=(',',':'))))
print('core.js',os.path.getsize('assets/data/core.js'))
# stats
print('bands',len(bands),'members',len(members),'with bd',sum(1 for m in members if m['bd']),'with year',sum(1 for m in members if m['by']))
for m in members[:3]: print(m['id'],m['name'],m['bd'],m['by'],m['role'])
