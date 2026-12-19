# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：在项目根目录运行 python scripts/build_timeline.py
# 输入：assets/data/core.js、research/moe_timeline.json
# 输出：assets/data/timeline.js（世界观 85 条 / 现实 175 条）
# 依赖：opencc；仅考据数据需要重建时运行
# ================
import json,re,os
from opencc import OpenCC
s2t=OpenCC('s2t')
R='research/'
members=json.loads(re.search(r'BC_DATA.members = (.*);',open('assets/data/core.js',encoding='utf-8').read()).group(1))
moe=json.load(open(R+'moe_timeline.json',encoding='utf-8'))

def L(zh,en=None,ja=None,ko=None):
    d={'zh':zh,'zht':s2t.convert(zh)}
    if en: d['en']=en
    if ja: d['ja']=ja
    if ko: d['ko']=ko
    return d

world=[]
def add(date,kind,title,body=None,bands=None,chars=None,src='Z1',precision=None,era=None):
    e={'id':'w%03d'%(len(world)+1),'date':date,'kind':kind,'title':title,'bands':bands or [],'chars':chars or [],'src':src,
       'precision':precision or ('day' if re.match(r'^\d{4}-\d{2}-\d{2}$',date) else ('year' if re.match(r'^\d{4}$',date) else 'range'))}
    if body: e['body']=body
    if era: e['era']=era
    world.append(e)

# ---- 纪年锚定 (front matter of the Zhihu article) ----
add('ANCHOR-1','anchor',L('物理时间纪年法：动画第二季第一集的日历','The physical-calendar anchor: the wall calendar in S2E1','物理時間紀年法：アニメ2期1話のカレンダー','물리적 연대법: 애니 2기 1화의 달력'),
    L('二战之后至本世纪末，能与这张日历对得上的年份有 1946、1957、1963、1968、1974、1985、1991、1996、2002、2013、2019、2024、2030、2041、2047、2052、2058、2069、2075、2080、2086、2097。第二季几乎一定发生在其中之一。',
      'Years between the end of WWII and the end of this century whose calendars match: 1946, 1957, 1963, 1968, 1974, 1985, 1991, 1996, 2002, 2013, 2019, 2024, 2030, 2041, 2047, 2052, 2058, 2069, 2075, 2080, 2086, 2097.',
      '第二次世界大戦後から今世紀末までで、このカレンダーと一致する年は 1946, 1957, ... 2097。2期はこの中のどこか。',
      '제2차 세계대전 이후 금세기 말까지 이 달력과 맞는 해: 1946, 1957 … 2097.'),precision='note')
add('ANCHOR-2','anchor',L('第三年 Pastel*Palettes 活动剧情里的 2017.1.31 海报','The 2017.1.31 poster in the third-year Pastel*Palettes event story','第三年 Pastel＊Palettes イベントの 2017.1.31 ポスター','3년차 Pastel＊Palettes 이벤트의 2017.1.31 포스터'),
    L('剧情第三年初，经纪公司里还贴着 2017.1.31 的演出海报，且不褪色不卷边不皱 —— 距离 2017 年不会太远，且几乎一定在 2017 之后。由此可把邦历元年严格锁定在 2018 年。',None,None,None),precision='note')
add('ANCHOR-3','anchor',L('剧场版《BanG Dream! Poppin\u0027Dream》的关岛演唱会日期','The Guam concert date in BanG Dream! Poppin\u0027Dream','劇場版「BanG Dream! Poppin\u0027Dream」のグアム公演の日付','극장판 BanG Dream! Poppin\u0027Dream 괌 공연 날짜'),
    L('第一个完全不依赖推导的严格锚点：关岛演唱会在次年 1 月 19 日，画面上的 2019 年即第三季、香澄念高二的一年。年份锚定至此终结。',None,None,None),precision='note')

# ---- 出生：知乎给出年份的 46 人 ----
BORN={'zh':'出生','en':'born','ja':'誕生','ko':'탄생'}
for m in members:
    if not m['by'] or not m['bd']: continue
    d='%d-%s'%(m['by'],m['bd'])
    t={k:(m['name'][k]+' '+(v if k=='en' else '')) for k,v in []}
    title={}
    for k in ['zh','zht','ja','en','ko']:
        nk={'zh':'zh','zht':'zht','ja':'ja','en':'en','ko':'ko'}[k]
        nm=m['name'][nk] or m['name']['en']
        sep={'zh':' ','zht':' ','ja':' ','en':'  ','ko':' '}[k]
        verb={'zh':'出生','zht':'出生','ja':'誕生','en':'is born','ko':'탄생'}[k]
        title[k]=(nm+sep+verb) if k!='en' else (verb.replace('is born','Born: ')+nm)
    add(d,'birth',title,bands=[m['band']],chars=[m['id']],src=m['src'])

# ---- 叙事事件 ----
E=[
 ('2008-01-14','story','若叶睦三岁生日宴上，母亲森美奈美发现睦的严重精神分裂与多重人格，却把它解释为「天生演技超群的怪物」，没有带她就医。',None,['ave-mujica'],['wakaba-mutsumi']),
 ('2008','story','至早在 2008 年，白鹭千圣以童星身份出道；羽丘女子学园戏剧部建部。',None,['pastel-palettes'],['shirasagi-chisato']),
 ('~2010','era','白鹭千圣与濑田薰相识。2013 年时薰还是身高 150cm、怕东西就躲到千圣身后的小软妹；初中加入戏剧部后变得浮夸「油腻」，千圣对此产生隔阂。',None,['pastel-palettes','hello-happy-world'],['shirasagi-chisato','seta-kaoru']),
 ('~2010','era','凑友希那与今井莉莎作为邻居相识；两人在公园堆沙堡、唱歌，凑父弹吉他伴奏。友希那拿着玩具话筒，莉莎从手鼓换成贝斯。',None,['roselia'],['minato-yukina','imai-lisa']),
 ('~2012','era','凑父的乐队出道后被经纪公司乱改曲子；他拒绝玷污 FUTURE WORLD FES 的梦想舞台，乐队拒绝参演后解散。友希那决定代父亲完成登上那个舞台的理想。',None,['roselia'],['minato-yukina']),
 ('~2010','era','弦卷心与夏洛特·露易丝·三园相识。后来心留在日本、夏洛特去了法国，心嘱托她「到法国也要为世界带来笑容」。',None,['hello-happy-world'],['tsurumaki-kokoro']),
 ('~2012','era','市谷有咲、花园多惠、和奏瑞依在同一所音乐学校分别学钢琴、吉他、歌唱；大厅里有粉红色的猫玩偶，多惠把它认成兔子。有咲把星星贴纸贴满了通往流星堂的小巷。',None,['poppin-party','raise-a-suilen'],['ichigaya-arisa','hanazono-tae','wakana-rei']),
 ('2012~2013','era','约在 2012 年底到 2013 年初，瑞依因唱法奇怪在公园哭泣，多惠安慰她，两人常一起唱歌成为挚友；有咲只是像路人一样与瑞依打过照面。',None,['poppin-party','raise-a-suilen'],['hanazono-tae','wakana-rei','ichigaya-arisa']),
 ('~2013','era','瑞依随家人搬走前与多惠合唱许多歌，最后一首是《我不能哭我不能哭》；多惠跑去自动贩卖机买温热蜜瓜汽水当「特产」。她们约定有一天再见、一起唱歌。此后瑞依开始练贝斯。',None,['poppin-party','raise-a-suilen'],['wakana-rei','hanazono-tae']),
 ('~2010','era','美竹兰、青叶摩卡、上原绯玛丽、羽泽鸫、宇田川巴几人成了无话不谈的好友；巴有时会带妹妹亚子来玩。年幼的佐藤益木曾在公园里见到这群快乐的女孩。',None,['afterglow','roselia','raise-a-suilen'],['mitake-ran','aoba-moca','uehara-himari','hazawa-tsugumi','udagawa-tomoe','satou-masuki']),
 ('~2010','era','户山香澄与北泽育美在幼儿园相识 —— 不过香澄后来忘了这件事。牛込里美从关西老家来到东京。',None,['poppin-party','hello-happy-world'],['toyama-kasumi','kitazawa-hagumi','ushigome-rimi']),
 ('~2010','era','冰川纱夜与日菜的关系一天天僵化：纱夜曾替日菜吃掉胡萝卜，后来不管什么都日菜做得更好；纱夜苦练吉他仍被随手超越。',None,['roselia','pastel-palettes'],['hikawa-sayo','hikawa-hina']),
 ('~2012','era','白金燐子与八潮瑠唯相识。燐子在大赛上紧张失常后放弃钢琴；瑠唯看到天赋绝佳的燐子都放弃了，也在失望中放弃小提琴。',None,['roselia','morfonica'],['shirokane-rinko','yashio-rui']),
 ('~2012','era','音乐世家出身的珠手知由随父母在国外念书；母亲是知名小提琴演奏家，知由器乐天赋极差，母亲的安慰反而让她更愤懑。',None,['raise-a-suilen'],['tamade-chiyu']),
 ('~2012','era','丰川祥子与若叶睦相识。',None,['ave-mujica'],['togawa-sakiko','wakaba-mutsumi']),
 ('~2013','era','三角初华在夏天结识来小豆岛避暑的丰川祥子；祥子离开那天初华发烧，面容相似的姐姐初音假装初华与祥子见面，并记住了祥子。',None,['ave-mujica'],['misumi-uika','togawa-sakiko']),
 ('2014','story','今井莉莎不再弹贝斯了。',None,['roselia'],['imai-lisa']),
 ('2014-12-03','story','至晚在这一天，花园多惠弄了一张护照，不知道做什么用 —— 大概是 12 岁生日礼物？',None,['poppin-party'],['hanazono-tae']),
 ('2015','story','一之濑素世的父母离婚，素世跟母亲生活，改随母姓为长崎素世。',None,['mygo'],['nagasaki-soyo']),
 ('2015','story','据友希那说，莉莎成天跑去海边玩。',None,['roselia'],['imai-lisa']),
 ('2016','band','春季，美竹兰升初二时没和其余四人分到同班。由羽泽鸫提议、上原绯玛丽拍板并自荐队长，Afterglow 成立：Vo./副Gt. 美竹兰、主音Gt. 青叶摩卡、Ba. 上原绯玛丽、Dr. 宇田川巴、Key. 羽泽鸫。',None,['afterglow'],['mitake-ran','aoba-moca','uehara-himari','udagawa-tomoe','hazawa-tsugumi']),
 ('2016','story','丸山彩在偶像组合 Marmalade（尤其是 Center 位步美）激励下加入艺人经纪公司，成为偶像练习生。Marmalade 成员：步美、美春、奈绪。',None,['pastel-palettes'],['maruyama-aya']),
 ('2017-04-03','story','至晚在 2017 学年开始之前，在网游《Neo Fantasy Online》里相遇的宇田川亚子与白金燐子约定面基，两人在现实中相识。',None,['roselia'],['udagawa-ako','shirokane-rinko']),
 ('2017-04-03','story','亚子找到燐子，祝贺燐子入学高中。冰川双子选择了不同的高中：日菜入学羽丘女子学园，纱夜「逃」到花咲川女子学园。美竹兰又没和 Afterglow 其余几人分到同班。',None,['roselia','pastel-palettes','afterglow'],['hikawa-sayo','hikawa-hina','mitake-ran']),
 ('2017','band','最晚在 2017 年，Glitter*Green 结成：主唱/吉他牛込百合、贝斯鹈泽莉依、键盘鳄部七菜与二十骑雏子。',None,[],[]),
 ('2017','story','春季，小学六年级的要乐奈烦躁于学校课程、多次逃课回外祖母都筑诗船的公寓；她中意老店长的旧吉他，去过 Space 见过 DISRUPTION 与 Glitter*Green，升初中时毫不犹豫选了效果器作礼物。',None,['mygo'],['kaname-raana']),
 ('2017','band','花咲川初中部的海野夏希、山吹沙绫与外校的森文华、川端真结组成 CHiSPA。1st live 中沙绫母亲突然病重，沙绫含泪离场、谢绝挽留退团，鼓手后由大湖里实替补。',None,['poppin-party'],['yamabuki-saaya']),
 ('2017','story','秋天，珠手知由孤身回到日本，就读塞洛西亚女子国际学校，为自己取艺名「CHU²」。',None,['raise-a-suilen'],['tamade-chiyu']),
 ('2016~2018','story','就读月之森女子学园的广町七深曾因天赋过人被排挤，为交到朋友决定隐藏锋芒、做一个普通的人。',None,['morfonica'],['hiromachi-nanami']),
 ('2018','story','FUTURE WORLD FES 预选赛开始报名。',None,['roselia'],[]),
 ('2018','story','至晚在 2018 年 4 月之前，今井莉莎在羽丘舞蹈部结识宇田川亚子，亚子很受这位前辈照顾。',None,['roselia'],['imai-lisa','udagawa-ako']),
 ('2018-04-02','story','户山香澄入学花咲川女子学园高中一年级 A 组，找教室途中初识山吹沙绫；自我介绍说想追求「闪闪发光 心动不已」的东西。同班还有花园多惠、牛込里美、若宫伊芙、北泽育美。',None,['poppin-party','hello-happy-world','pastel-palettes'],['toyama-kasumi','yamabuki-saaya','hanazono-tae','ushigome-rimi','wakamiya-eve','kitazawa-hagumi']),
 ('2018-04-02','story','同日，美竹兰又又没和 Afterglow 其余四人分到同班 —— 这三年里她慢慢近视了。（小朋友们要注意保护眼睛哦。）',None,['afterglow'],['mitake-ran']),
 ('2018-04-02','story','同日，要乐奈入学花咲川初中一年级却没参加入学典礼，偷跑回家找到外祖母年轻时的吉他，以「自己长大了」为由插上效果器演奏了一天。老店长做主把吉他送给她。',None,['mygo'],['kaname-raana']),
 ('2018-04-02','story','同日，鳄部七菜正式上任花咲川女子学园学生会会长；同年羽丘学生会长没有名字，只有一张脸。',None,[],[]),
 ('2018-04-02','story','同日清晨，今井莉莎独自去羽丘，没有和业已孤僻的凑友希那作伴；傍晚莉莎陪友希那回家，提出去饰品店被拒 —— 友希那的主要任务是赶紧找到乐队同伴。',None,['roselia'],['imai-lisa','minato-yukina']),
 ('2018-04-02','band','同日傍晚，友希那在 live house CiRCLE 遇到冰川纱夜的乐队；纱夜指责成员不认真、当场退出。友希那拦住她，邀她看自己的独唱。纱夜、亚子、燐子三人被震撼，连怕生的燐子都忘了恐惧。纱夜同意加入；亚子拦住下台的友希那想加入，被冷漠拒绝。',None,['roselia'],['minato-yukina','hikawa-sayo','udagawa-ako','shirokane-rinko']),
]
# localized titles for a few milestone world events
I18N_W={
 '2016|band|Afterglow':{'en':'Afterglow is formed','ja':'Afterglow 結成','ko':'Afterglow 결성'},
 '2017|band|CHiSPA':{'en':'CHiSPA forms, and Sāya leaves','ja':'CHiSPA 結成、沙綾が脱退','ko':'CHiSPA 결성, 사야 탈퇴'},
 '2018-04-02|band|CiRCLE':{'en':'Yukina meets Sayo at CiRCLE — the start of Roselia','ja':'CiRCLE で友希那と紗夜が出会う','ko':'CiRCLE에서 유키나와 사요의 만남'},
}
for date,kind,zh,bands_,chars_,b,cs in [(x[0],x[1],x[2],None,None,x[3],x[4]) for x in E]:
    pass
for date,kind,zh,_,bands_,chars_ in [(x[0],x[1],x[2],x[3],x[4],x[5]) for x in E]:
    t=L(zh)
    for key,v in I18N_W.items():
        kd,kk,kw=key.split('|')
        if date==kd and kind==kk and kw in zh: t.update(v)
    add(date,kind,t,bands=bands_,chars=chars_,precision='day' if re.match(r'^\d{4}-\d{2}-\d{2}$',date) else ('year' if re.match(r'^\d{4}$',date) else 'range'))

# ---- 现实世界 ----
KIND=[('live',r'LIVE|ライブ|演唱|公演|フェス|Fes|FESTIVAL|出演'),('anime',r'动画|アニメ|放送|开播|剧场版|映画|TV动画'),('game',r'手游|游戏|ガルパ|配信|上线|App|版本'),('release',r'单曲|专辑|发售|発売|CD|Blu-ray|BD|OP|ED'),('announce',r'发表|发表会|决定|公开|公布|发表|開設|开设|宣布')]
def guess_kind(t):
    for k,p in KIND:
        if re.search(p,t,re.I): return k
    return 'other'
BANDKEYS={
 'poppin-party':r"Poppin|ポッピン|ポピパ|户山香澄|爱美|香澄|有咲|沙绫|里美|多惠|PopiV",
 'roselia':r'Roselia|ロゼリア|友希那|纱夜|莉莎|燐子|亚子|湊 友希那',
 'afterglow':r'Afterglow|アフターグロウ|美竹兰|蘭',
 'pastel-palettes':r'Pastel|パステル|Pastel\*|丸山彩|千圣|日菜|麻弥|伊芙',
 'hello-happy-world':r'Happy World|ハロー|ハッピーワールド|弦卷|心|[Mm]ichelle|ミッシェル',
 'raise-a-suilen':r'RAISE A SUILEN|RAS|レイヤ|CHU|チュチュ|The Third|THE THIRD',
 'morfonica':r'Morfonica|モルフォニカ|七深|真白|透子|瑠唯|筑紫',
 'mygo':r'MyGO|マイゴ|迷子集会|灯|爱音|素世|立希|乐奈',
 'ave-mujica':r'Ave Mujica|アベムジカ|颂乐人偶|祥子|初华|若麦|海铃',
 'yumemita':r'ゆめ|夢限大|MewType|みゅーたいぷ',
 'millsage':r'millsage',
 'ikka-dumb-rock':r'Dumb Rock|一家',
}
def bands_in(t):
    return [k for k,p in BANDKEYS.items() if re.search(p,t,re.I)]

MAJOR={
 '2014-12-08':('First project images appear in Monthly Bushiroad','月刊ブシロードに企画の画像が初掲載','월간 부시로드에 기획 이미지 첫 게재'),
 '2015-01-08':('BanG_Dream! [Star Beat] manga begins serialization','漫画「BanG_Dream![星の鼓動]」連載開始','만화 BanG_Dream![별의 고동] 연재 시작'),
 '2015-02-28':('Aimi announces the band at her solo live — later "Bandori no Hi"','愛美のソロライブでバンド結成を発表（後の「バンドリの日」）','아이미 솔로 라이브에서 밴드 결성 발표'),
 '2015-04-18':('The very first concert; Nishimoto & Itō announced','初のライブ、西本りみ・伊藤彩沙が発表','첫 라이브, 니시모토·이토 발표'),
 '2015-05-08':('The band is named Poppin\u0027Party','バンド名「Poppin\u0027Party」発表','밴드명 Poppin\u0027Party 발표'),
 '2016-02-24':('Debut single "Yes! BanG_Dream!" released','デビューシングル「Yes! BanG_Dream!」発売','데뷔 싱글 Yes! BanG_Dream! 발매'),
 '2016-04-24':('1st LIVE Sprin\u0027PARTY 2016! — first in-character live','1st LIVE Sprin\u0027PARTY 2016!（初のキャラクターLIVE）','1st LIVE Sprin\u0027PARTY 2016!'),
 '2016-07-07':('TV anime adaptation announced','TVアニメ化決定','TV 애니화 결정'),
 '2016-09-15':('Mobile game announced at Tokyo Game Show','東京ゲームショウで手游化を発表','도쿄 게임쇼에서 모바일 게임 발표'),
 '2017-03-16':('Girls Band Party! launches','ガールズバンドパーティ! 配信開始','걸즈 밴드 파티! 서비스 시작'),
 '2017-04-19':('Roselia debut single "BLACK SHOUT"','Roselia 1st Single「BLACK SHOUT」','Roselia 1st Single BLACK SHOUT'),
 '2018-07-17':('The Third (β) renamed RAISE A SUILEN','THE THIRD(β)がRAISE A SUILENに改名','THE THIRD(β) → RAISE A SUILEN'),
 '2018-12-12':('Triple single release: Kizuna Music / BRAVE JEWEL / R・I・O・T','3枚同時発売：キズナミュージック♪ / BRAVE JEWEL / R・I・O・T','3장 동시 발매'),
 '2020-01-23':('BanG Dream! 3rd Season airs','アニメ3rd Season 放送開始','애니 3rd Season 방송 시작'),
 '2020-03-16':('Morfonica revealed on GBP 3rd anniversary','ガルパ3周年でMorfonica発表','가루파 3주년에 Morfonica 발표'),
 '2023-06-29':('BanG Dream! It\u0027s MyGO!!!!! premieres','「BanG Dream! It\u0027s MyGO!!!!!」放送開始','BanG Dream! It\u0027s MyGO!!!!! 방송 시작'),
 '2025-01-02':('BanG Dream! Ave Mujica premieres','「BanG Dream! Ave Mujica」放送開始','BanG Dream! Ave Mujica 방송 시작'),
}
real=[]
for e in moe:
    d='%04d-%02d-%02d'%(e['year'],e['month'],e['day'])
    t=L(e['text'])
    if d in MAJOR:
        en,ja,ko=MAJOR[d]; t.update({'en':en,'ja':ja,'ko':ko})
    real.append({'id':'r%03d'%(len(real)+1),'date':d,'kind':guess_kind(e['text']),'title':t,'bands':bands_in(e['text']),'src':'M1'})

# curated 2026 events (sources: news + bandori.fans)
EXTRA=[
 ('2026-01-12','announce','新春大发表会 2026：公布新手游《BanG Dream! Our Notes》，MyGO!!!!!、Ave Mujica、梦限大 MewType 与两支新团 millsage、一家 Dumb Rock! 加入；GBP 保留 7 支经典团，形成双线运营。',['mygo','ave-mujica','yumemita','millsage','ikka-dumb-rock'],'N1+N2+N3','New mobile game Our Notes announced; GBP / Our Notes split','新ゲーム「Our Notes」発表、新旧2ライン体制へ','신작 Our Notes 발표, 양 라인 체제로'),
 ('2026-02-28','live','「BanG Dream! 10th Anniversary LIVE「In the name of BanG Dream!」」举办。',['poppin-party','roselia','raise-a-suilen','morfonica','mygo','ave-mujica'],'B1','10th Anniversary LIVE "In the name of BanG Dream!"','10周年LIVE「In the name of BanG Dream!」','10주년 LIVE'),
 ('2026-03-01','live','MyGO!!!!!×Ave Mujica ツーマンライブ「"moment / memory"」于 K-Arena 横滨举办；millsage、一家 Dumb Rock! 三位声优以开场嘉宾身份首次登台。',['mygo','ave-mujica','millsage','ikka-dumb-rock'],'N2+B1','MyGO!!!!!×Ave Mujica "moment / memory" at K-Arena Yokohama','Kアリーナ横浜で「moment / memory」','K아레나 요코하마 "moment / memory"'),
 ('2026-04-12','live','BanG Dream! Special LIVE in TAIPEI DAY2：Poppin\u0027Party×Roselia「DREAMS GO ON」。',['poppin-party','roselia'],'B1','Special LIVE in TAIPEI DAY2','台北 Special LIVE DAY2','타이베이 Special LIVE DAY2'),
 ('2026-05-03','live','Poppin\u0027Party×Roselia 合同ライブ「DREAMS GO ON」。',['poppin-party','roselia'],'B1','Poppin\u0027Party×Roselia "DREAMS GO ON"','合同ライブ「DREAMS GO ON」','합동 라이브 DREAMS GO ON'),
 ('2026-07-18','live','MyGO!!!!! 9th LIVE「つなぎ目の向こうに」，一家 Dumb Rock! 相关出演。',['mygo','ikka-dumb-rock'],'B1','MyGO!!!!! 9th LIVE','MyGO!!!!! 9th LIVE','MyGO!!!!! 9th LIVE'),
 ('2026-07-04','live','梦限大みゅーたいぷ 47 都道府县制霸之旅「スーパーポジション」冲绳公演。',['yumemita'],'B1','Mugendai MewType 47-prefecture tour, Okinawa','47都道府県制覇の旅・沖縄','47도도부현 제패之旅 오키나와'),
 ('2026-08-22','live','TV 动画「バンドリ! ゆめ∞みた」放送纪念免费 LIVE「新宿着陸計画」DAY1。',['yumemita'],'B1','Free live "Shinjuku Landing Plan" DAY1','「新宿着陸計画」DAY1','신주쿠 착륙 계획 DAY1'),
 ('2026-09-25','live','TV 动画「バンドリ! ゆめ∞みた」放送纪念免费 LIVE「新宿着陸計画」DAY2。',['yumemita'],'B1','Free live "Shinjuku Landing Plan" DAY2','「新宿着陸計画」DAY2','신주쿠 착륙 계획 DAY2'),
 ('2026-09-30','release','一家 Dumb Rock! 1st Single「ピースフル・ピーシーズ!」、millsage「鳴らす」「カーネーションの咲く日に」等发行。',['ikka-dumb-rock','millsage'],'B1','New-generation first singles released','新世代の1stシングル発売','신세대 1st 싱글 발매'),
 ('2026-10-10','live','BanG Dream! 13th☆LIVE DAY1：Poppin\u0027Party「Now Roading♪♪」。',['poppin-party'],'B1','13th☆LIVE DAY1: Poppin\u0027Party "Now Roading"','13th☆LIVE DAY1','13th☆LIVE DAY1'),
 ('2026-10-11','live','BanG Dream! 13th☆LIVE DAY2：梦限大みゅーたいぷ「DIMENSIONAL OVERLAP」。',['yumemita'],'B1','13th☆LIVE DAY2: Mugendai MewType','13th☆LIVE DAY2','13th☆LIVE DAY2'),
 ('2026-10-16','anime','剧场版「BanG Dream! Ave Mujica prima aurora」上映（萌娘百科记载）。',['ave-mujica'],'M2+N4','Ave Mujica prima aurora film','劇場版 prima aurora','극장판 prima aurora'),
 ('2026-12-09','release','「BanG Dream! 10th Anniversary LIVE」Blu-ray 发售。',['poppin-party'],'B1','10th Anniversary LIVE Blu-ray released','10周年LIVE Blu-ray 発売','10주년 LIVE Blu-ray 발매'),
 ('2026-12-12','live','一家 Dumb Rock! 1st GIG「ピース&グルーヴ」于 duo MUSIC EXCHANGE 开演（开场 17:00 / 开演 18:00 JST）。',['ikka-dumb-rock'],'B2+B3','Ikka Dumb Rock! 1st GIG "Peace & Groove"','一家Dumb Rock! 1st GIG','잇카 덤 록 1st GIG'),
]
for d,k,zh,bs,src,en,ja,ko in EXTRA:
    t=L(zh,en,ja,ko)
    real.append({'id':'r%03d'%(len(real)+1),'date':d,'kind':k,'title':t,'bands':bs,'src':src})

real.sort(key=lambda x:x['date'])
for i,e in enumerate(real): e['id']='r%03d'%(i+1)
def wsort(e):
    d=e['date']
    if e['precision']=='note': return '0000'+d
    m=re.search(r'(\d{4})',d)
    n=m.group(1) if m else '9999'
    if d.startswith('~'): return n+'~0'
    if '~' in d: return n+'~1'
    return n+'-'+d[5:] if len(d)>4 else n+'-00-00'
world.sort(key=wsort)
for e in world: e['sort']=wsort(e)
for i,e in enumerate(world): e['id']='w%03d'%(i+1)

with open('assets/data/timeline.js','w',encoding='utf-8') as f:
    f.write('/* world events: Zhihu chronicle; real events: Moegirl chronicle + news + bandori.fans */\nwindow.BC_DATA = window.BC_DATA || {};\n')
    f.write('BC_DATA.worldEvents = %s;\n'%json.dumps(world,ensure_ascii=False,separators=(',',':')))
    f.write('BC_DATA.realEvents = %s;\n'%json.dumps(real,ensure_ascii=False,separators=(',',':')))
print('timeline.js',os.path.getsize('assets/data/timeline.js'),'world',len(world),'real',len(real))
