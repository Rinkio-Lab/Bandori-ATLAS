# -*- coding: utf-8 -*-
# === 脚本说明 ===
# 用法：在项目根目录运行 python scripts/gen_logos.py
# 输出：assets/img/logos/*.svg（12 团字标，用作乐队名图像替代）
# 无外部依赖；需要重绘字标时运行
# ================
"""Generate typographic wordmark SVGs used as band-name image substitutes."""
import os
HALO='#f7f3e9'
BANDS = [
 # slug, text, color, font, weight, size, spacing, extra decorations
 ('poppin-party',"Poppin'Party",'#FF3377','Arial Rounded MT Bold, Trebuchet MS, sans-serif','bold',38,'0','star'),
 ('afterglow','AFTERGLOW','#EE3344','Arial Narrow, Impact, sans-serif','bold',44,'3','slash'),
 ('pastel-palettes','Pastel✱Palettes','#22BB99','Trebuchet MS, sans-serif','bold',31,'0','dots'),
 ('roselia','ROSELIA','#3344AA','Georgia, Times New Roman, serif','bold',42,'6','rose'),
 ('hello-happy-world','Hello, Happy World!','#E0A800','Trebuchet MS, sans-serif','bold',29,'0','sun'),
 ('raise-a-suilen','RAISE A SUILEN','#00BBBB','Arial, Helvetica, sans-serif','bold',34,'1','bars'),
 ('morfonica','Morfonica','#2299EE','Georgia, Times New Roman, serif','normal',40,'2','diamond'),
 ('mygo','MyGO!!!!!','#3388BB','Arial Black, Arial, sans-serif','bold',40,'0','under'),
 ('ave-mujica','Ave Mujica','#881144','Georgia, Times New Roman, serif','normal',40,'3','moon'),
 ('yumemita','夢限大 みゅーたいぷ','#FF7788','Yu Gothic, Meiryo, MS Gothic, sans-serif','bold',29,'1','infty'),
 ('millsage','millsage','#AA22EE','Georgia, Times New Roman, serif','normal',44,'1','rules'),
 ('ikka-dumb-rock','一家 Dumb Rock!','#EE9922','Arial Black, Trebuchet MS, sans-serif','bold',33,'0','bolt'),
]
W,H=420,72
def deco(kind,c):
    if kind=='star': return f'<path d="M210 7 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="{c}" opacity=".85"/>'
    if kind=='slash': return f'<path d="M18 60 L402 12" stroke="{c}" stroke-width="1.2" opacity=".45"/>'
    if kind=='dots': return ''.join(f'<circle cx="{x}" cy="64" r="2.1" fill="{c}" opacity=".7"/>' for x in range(30,391,20))
    if kind=='rose': return f'<text x="210" y="20" font-size="17" text-anchor="middle" fill="{c}" opacity=".8">&#10086;</text><path d="M40 55 H380" stroke="{c}" stroke-width="1" opacity=".4"/>'
    if kind=='sun': return f'<circle cx="210" cy="36" r="31" fill="none" stroke="{c}" stroke-width="1" opacity=".25" stroke-dasharray="2 5"/>'
    if kind=='bars': return f'<path d="M22 12 H72 M348 60 H398" stroke="{c}" stroke-width="3" opacity=".65"/>'
    if kind=='diamond': return f'<path d="M210 6 l7 7 -7 7 -7 -7z" fill="{c}" opacity=".7"/>'
    if kind=='under': return f'<path d="M26 64 H394" stroke="{c}" stroke-width="4" opacity=".55"/>'
    if kind=='moon': return f'<path d="M210 8 a10 10 0 1 0 8 16 a12 12 0 1 1 -8 -16z" fill="{c}" opacity=".75"/>'
    if kind=='infty': return f'<text x="210" y="18" font-size="18" text-anchor="middle" fill="{c}" opacity=".7">&#8734;</text>'
    if kind=='rules': return f'<path d="M20 14 H400 M20 62 H400" stroke="{c}" stroke-width="1" opacity=".5"/>'
    if kind=='bolt': return f'<path d="M398 8 l-9 15 h7 l-10 17" fill="none" stroke="{c}" stroke-width="2" opacity=".7"/>'
    return ''
for slug,text,color,font,weight,size,sp,kind in BANDS:
    safe=text.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{safe}">
<title>{safe}</title>
{deco(kind,color)}
<text x="{W/2}" y="47" text-anchor="middle" font-family="{font}" font-weight="{weight}" font-size="{size}" letter-spacing="{sp}" fill="{color}" stroke="{HALO}" stroke-width="3.4" paint-order="stroke" stroke-linejoin="round">{safe}</text>
</svg>'''
    open(f'assets/img/logos/{slug}.svg','w',encoding='utf-8').write(svg)
    print(slug,text)
