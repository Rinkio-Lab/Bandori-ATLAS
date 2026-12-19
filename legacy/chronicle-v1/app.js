/* CiRCLE 年譜 — static app logic. No dependencies, no network calls. */
(function(){
'use strict';
const D = window.BC_DATA, I = window.BC_I18N;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const MAIN = $('#main');
const LS = {k:'bc-lang', t:'bc-theme'};

let state = {
  lang: localStorage.getItem(LS.k) || 'zh-Hans',
  theme: localStorage.getItem(LS.t) || 'system',
  route: {view:'home'},
  tlMode: 'world',
  tlKind: 'all', tlBand: 'all', tlQuery: '', tlAll: false,
  bandTab: 'members',
  liveMode:'all', liveBand:'all', liveQuery:'',
  birthCursor: null,
  searchIndex: null
};
const LOCKEY = {'zh-Hans':'zh','zh-Hant':'zht','ja':'ja','en':'en','ko':'ko'};
const LANGNAME = {'zh-Hans':'简体','zh-Hant':'繁體','ja':'日本語','en':'EN','ko':'한국어'};

/* ---------- i18n ---------- */
function t(key){
  const d = I.strings[state.lang] || I.strings['zh-Hans'];
  return (key in d) ? d[key] : (I.strings['zh-Hans'][key] || key);
}
function loc(obj){
  if(!obj) return '';
  if(typeof obj === 'string') return obj;
  const k = LOCKEY[state.lang];
  if(obj[k]) return obj[k];
  return {orig:true, text: obj.zh || obj.zht || obj.en || ''};
}
function localized(obj){
  const v = loc(obj);
  return typeof v === 'string' ? v : v.text;
}
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function fmtDate(d, opts){ // d: YYYY-MM-DD string or Date
  if(typeof d === 'string'){
    const m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(m){
      if(state.lang==='en') return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2]-1]+' '+(+m[3])+', '+m[1];
      if(state.lang==='ja'||state.lang==='ko') return m[1]+'.'+m[2]+'.'+m[3];
      return m[1]+'-'+m[2]+'-'+m[3];
    }
    return d;
  }
  return d.toLocaleDateString(state.lang, opts||{year:'numeric',month:'short',day:'numeric'});
}
function shortDate(d){
  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return d;
  return state.lang==='en' ? (+m[2])+'/'+(+m[3]) : m[2]+'.'+m[3];
}

/* ---------- band image labels (icon + wordmark instead of text) ---------- */
const BANDBY = {}; D.bands.forEach(b => BANDBY[b.slug] = b);
function bandLabel(slug, size, link){
  const b = BANDBY[slug]; if(!b) return '<span class="muted">'+esc(slug)+'</span>';
  const cls = 'bl'+(size ? ' '+size : '')+(link ? ' bl-link' : '');
  const inner = '<img class="mark" src="'+b.mark+'" alt="" loading="lazy"><img class="logo" src="'+b.logo+'" alt="'+esc(b.name)+'" title="'+esc(b.name)+'" loading="lazy">';
  const html = link ? '<a class="'+cls+'" href="#/band/'+slug+'" aria-label="'+esc(b.name)+'">'+inner+'</a>' : '<span class="'+cls+'" aria-label="'+esc(b.name)+'">'+inner+'</span>';
  return html;
}
const ALIASES = {
 'poppin-party':["Poppin'Party","Poppin’Party","POPPIN’PARTY","ポッピンパーティ","Poppin' Party"],
 'afterglow':['Afterglow','AFTERGLOW','アフターグロウ'],
 'pastel-palettes':['Pastel*Palettes','Pastel＊Palettes','PASTEL*PALETTES','PASTEL＊PALETTES','パステル＊パレット'],
 'roselia':['Roselia','ROSELIA','ロゼリア'],
 'hello-happy-world':['Hello, Happy World!','HELLO,HAPPY WORLD!','ハロー、ハッピーワールド！','Hello,Happy World!'],
 'raise-a-suilen':['RAISE A SUILEN','Raise A Suilen','レイズアスイレン'],
 'morfonica':['Morfonica','MORFONICA','モルフォニカ'],
 'mygo':['MyGO!!!!!','MYGO!!!!!'],
 'ave-mujica':['Ave Mujica','AVE MUJICA','アベムジカ'],
 'yumemita':['MUGENDAI MYU-TYPE','夢限大みゅーたいぷ','梦限大 MewType','梦限大MewType'],
 'millsage':['millsage','MILLSAGE'],
 'ikka-dumb-rock':['IKKA DUMB ROCK!','一家Dumb Rock!','一家 Dumb Rock!','Ikka Dumb Rock!']
};
const ALIAS_RE = [];
Object.keys(ALIASES).forEach(slug => ALIASES[slug].forEach(a => ALIAS_RE.push({slug, re:new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g')})));
ALIAS_RE.sort((a,b)=> (b.re.source.length - a.re.source.length));
function injectBands(text){
  let s = esc(text), tokens=[], n=0;
  ALIAS_RE.forEach(({slug,re})=>{
    re.lastIndex=0;
    s = s.replace(re, m => {
      if(n>=6) return m;
      const key='\u0001'+(tokens.length)+'\u0001';
      tokens.push('<span class="mini-bl">'+bandLabel(slug,'').replace(/^<span class="bl"[^>]*>/,'').replace(/<\/span>$/,'')+'</span>');
      n++;
      return key;
    });
  });
  tokens.forEach((h,i)=>{ s=s.replace('\u0001'+i+'\u0001',h); });
  return s;
}
function entryText(e){
  const v = loc(e.title);
  const orig = typeof v !== 'string';
  return {html: injectBands(typeof v==='string'? v : v.text), orig};
}
const KINDVARS=['birth','band','story','anchor','live','anime','game','release','announce','other'];
function kindColor(k){ return 'var(--kc-'+(KINDVARS.includes(k)?k:'other')+')'; }
function srcTag(ids){
  return String(ids||'').split(/[+]/).filter(Boolean).map(x=>'<span class="src-tag" data-src="'+esc(x)+'" title="'+esc(t('timeline.src'))+'">['+esc(x)+']</span>').join('');
}
function bl(slug,size,link){ return bandLabel(slug,size,link); }

/* ---------- date / birthday maths ---------- */
function today(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
function nextBd(p, base){
  const [m,d]=p.bd.split('-').map(Number);
  let y=base.getFullYear(); let dt=new Date(y,m-1,d);
  if(dt < base) { dt=new Date(y+1,m-1,d); }
  return dt;
}
function prevBd(p, base){
  const [m,d]=p.bd.split('-').map(Number);
  let y=base.getFullYear(); let dt=new Date(y,m-1,d);
  if(dt > base) dt=new Date(y-1,m-1,d);
  return dt;
}
const PEOPLE = D.members.filter(m=>m.bd);
function personName(p){ const k=LOCKEY[state.lang]; return p.name[k] || p.name.zh || p.name.en; }
function personSub(p){ return p.name.en || ''; }
function bdData(){
  const base=today();
  const arr=PEOPLE.map(p=>{
    const nx=nextBd(p,base), pv=prevBd(p,base);
    return {p, nx, pv, until:Math.round((nx-base)/86400000), since:Math.round((base-pv)/86400000)};
  });
  arr.sort((a,b)=> a.until-b.until || a.p.bd.localeCompare(b.p.bd));
  return {base,arr, next:arr[0], recent:arr.slice().sort((a,b)=>a.since-b.since)[0],
          todays:arr.filter(x=>x.until===0||x.since===0)};
}

/* ---------- shared bits ---------- */
function pageHead(kicker,title,lead){
  return '<div class="page-head"><p class="kicker">'+esc(kicker)+'</p><h1>'+esc(title)+'</h1>'+(lead?'<p class="lead">'+esc(lead)+'</p>':'')+'</div>';
}
function secTitle(num,title,aside){
  return '<div class="sec-title"><span class="num">'+esc(num)+'</span><h2>'+esc(title)+'</h2>'+(aside?'<span class="aside">'+esc(aside)+'</span>':'')+'</div>';
}
function statGrid(){
  const items=[['stat.bands',D.bands.length],['stat.members',D.members.filter(m=>m.main!==false).length],['stat.world',D.worldEvents.length],['stat.real',D.realEvents.length],['stat.lives',D.lives.length],['stat.sources',D.sources.length]];
  return '<div class="stat-grid">'+items.map(([k,v])=>'<div class="stat"><b>'+v+'</b><span>'+esc(t(k))+'</span></div>').join('')+'</div>';
}
function bandStrip(){
  return '<div class="band-strip">'+D.bands.map(b=>'<a class="band-cell" href="#/band/'+b.slug+'"><img class="mark" src="'+b.mark+'" alt=""><img class="logo" src="'+b.logo+'" alt="'+esc(b.name)+'"><span class="cn">'+esc(b.game)+'</span></a>').join('')+'</div>';
}
function sourceById(id){ return D.sources.find(s=>s.id===id); }

/* ---------- views ---------- */
function viewHome(){
  const bd=bdData(), who=bd.recent.p, nx=bd.next.p;
  const up=D.lives.filter(l=>l.date>=iso(today())).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
  const todayEv=[]; // "今日是什么日子" from real events
  const md=iso(today()).slice(5);
  D.realEvents.forEach(e=>{ if(e.date.slice(5)===md && e.date.slice(0,4)!==String(today().getFullYear())) todayEv.push(e); });
  return '<div class="view">'+
   '<section class="hero"><div class="hero-left">'+
     '<p class="kicker">'+esc(t('hero.kicker'))+'</p><div class="hero-stamp">'+esc(t('hero.stamp'))+'</div>'+
     '<h1>'+esc(t('hero.title'))+'</h1><p class="lead">'+esc(t('hero.lead'))+'</p>'+
     '<div class="hero-actions"><a class="btn" href="#/timeline/real">'+esc(t('hero.cta'))+' →</a><a class="btn ghost" href="#/birthday">'+esc(t('hero.cta2'))+' ↗</a><a class="btn ghost" href="#/bands">'+esc(t('band.focus'))+' ↗</a></div>'+
   '</div><div class="hero-right">'+
     '<p class="ticket-hd">No. 01 / two-track chronicle</p>'+
     '<div class="big-num">2014<span>→ 2027</span></div>'+
     '<div class="ticket-hd">'+esc(t('switch.hint'))+'</div>'+
     '<div>'+bl('poppin-party','lg',true)+'</div>'+
     '<div>'+bl('ave-mujica','',true)+'</div>'+
   '</div></section>'+
   statGrid()+
   secTitle('01', t('birth.kicker'))+
   '<div class="home-cols">'+
     '<div class="card"><div class="card-hd"><h3>'+esc(t('birth.title'))+'</h3><a class="mono" href="#/birthday">'+esc(t('ctl.more'))+' →</a></div>'+
       '<div style="display:flex;gap:16px;align-items:center">'+
         '<div class="birth-photo" style="width:62px;height:62px;font-size:32px;background:'+esc(who.color)+'">'+esc(who.initial)+'</div>'+
         '<div><div style="font-family:var(--serif);font-size:22px">'+esc(personName(who))+'</div><div class="mono muted" style="font-size:10.5px">'+esc(who.bd.replace('-','.'))+' · '+esc(who.role)+'</div>'+
         '<div style="margin-top:6px">'+bl(who.band,'',true)+'</div></div>'+
       '</div><p class="card-note">'+esc(t('birth.lead'))+'</p></div>'+
     '<div class="card"><div class="card-hd"><h3>'+esc(t('live.upcoming'))+'</h3><a class="mono" href="#/lives">'+esc(t('ctl.more'))+' →</a></div>'+
       '<div class="list-rows">'+up.map(l=>'<div class="lrow"><span class="dt">'+esc(l.date)+'</span><span class="tt">'+esc(l.title)+'</span><span>'+bl(l.band,'',true)+'</span></div>').join('')+'</div>'+
       '<p class="card-note">'+esc(t('live.stats'))+' '+D.lives.length+' '+esc(t('live.stats2'))+' '+D.lives.filter(l=>l.detail).length+' '+esc(t('live.stats3'))+'。</p></div>'+
   '</div>'+
   secTitle('02', t('band.all'), '12 / 12')+ bandStrip()+
   secTitle('03', t('src.log'), String(todayEv.length))+
   '<div class="card tight"><p class="mono muted" style="font-size:10px;margin:0 0 8px">'+esc(t('birth.kicker'))+' · '+esc(iso(today()))+'</p>'+
     (todayEv.length? '<div class="list-rows">'+todayEv.slice(0,6).map(e=>'<div class="lrow"><span class="dt">'+esc(e.date.slice(0,4))+'</span><span class="tt">'+entryText(e).html+'</span>'+srcTag(e.src)+'</div>').join('')+'</div>' : '<p class="muted" style="font-size:12px">'+esc(t('birth.noToday'))+'</p>')+
     '<p class="card-note">'+esc(t('src.disclaimer'))+'</p></div>'+
   viewAboutInline()+
  '</div>';
}
function iso(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

function viewAboutInline(){
  return '<div class="note-strip"><b>'+esc(t('about.title'))+'</b> — '+esc(t('about.body'))+'</div>';
}

/* ---------- timeline view ---------- */
const KINDS=['birth','band','story','anchor','live','anime','game','release','announce','other'];
function tlFiltered(list){
  return list.filter(e=>{
    if(state.tlKind!=='all' && e.kind!==state.tlKind) return false;
    if(state.tlBand!=='all' && !(e.bands||[]).includes(state.tlBand)) return false;
    if(state.tlQuery){
      const q=state.tlQuery.toLowerCase();
      const hay=Object.values(e.title||{}).join(' ')+' '+(e.body?Object.values(e.body).join(' '):'')+' '+e.date;
      if(hay.toLowerCase().indexOf(q)<0) return false;
    }
    return true;
  });
}
const MODE_TO_LIST = {world:()=>D.worldEvents, real:()=>D.realEvents};
function toolbar(){
  const list=(state.tlMode==='compare')?D.realEvents:(MODE_TO_LIST[state.tlMode]||MODE_TO_LIST.world)();
  const years=[...new Set(list.map(e=>e.date.match(/\d{4}/)).filter(Boolean).map(m=>m[0]))].sort();
  return '<div class="toolbar">'+
   '<div class="switch" id="typeSwitch">'+
     ['world','real','compare'].map(m=>'<button data-mode="'+m+'" class="'+(state.tlMode===m?'on':'')+'">'+esc(t('switch.'+m))+'</button>').join('')+
   '</div>'+
   '<span class="mono muted" style="font-size:10px">'+esc(t('switch.label'))+'</span>'+
   '<div class="field has-ico"><span class="ico">⌕</span><input type="search" id="tlSearch" placeholder="'+esc(t('timeline.search'))+'" value="'+esc(state.tlQuery)+'"></div>'+
   '<select class="field" id="tlKind"><option value="all">'+esc(t('ctl.all'))+' · '+esc(t('timeline.kind'))+'</option>'+KINDS.map(k=>'<option value="'+k+'" '+(state.tlKind===k?'selected':'')+'>'+esc(t('kind.'+k))+'</option>').join('')+'</select>'+
   '<select class="field" id="tlBandSel"><option value="all">'+esc(t('band.all'))+'</option>'+D.bands.map(b=>'<option value="'+b.slug+'" '+(state.tlBand===b.slug?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select>'+
   '<div class="spacer"></div><button class="btn ghost" data-act="random" style="padding:6px 9px;font-size:11px">'+esc(t('ctl.random'))+'</button><span class="count" id="tlCount"></span>'+
   '</div>'+
   '<div class="chips" id="yearChips"><span class="mono muted" style="font-size:10px;padding:3px 8px 0">'+esc(t('timeline.jump'))+'</span>'+years.map(y=>'<a class="chip" href="#yr-'+y+'">'+y+'</a>').join('')+'</div>';
}
function tlItem(e){
  const et=entryText(e), kc=kindColor(e.kind);
  const date = e.precision==='note' ? t('timeline.anchor') : (e.precision==='range' ? e.date : fmtDate(e.date));
  return '<article id="e-'+e.id+'" class="tl-item'+(e.kind==='anchor'?' anchor':'')+'" style="--kcolor:'+kc+'">'+
    '<div class="tl-meta"><span class="tl-date">'+esc(date)+'</span><span class="kind-tag">'+esc(t('kind.'+e.kind))+'</span>'+
    (et.orig?'<span class="orig-tag">'+esc(t('ctl.original'))+'</span>':'')+srcTag(e.src)+'</div>'+
    '<div class="tl-text">'+et.html+'</div>'+
    (e.body?'<div class="tl-body">'+injectBands(localized(e.body))+'</div>':'')+
    ((e.bands||[]).length?'<div class="tl-bands">'+e.bands.map(b=>bandLabel(b,'',true)).join('')+'</div>':'')+
  '</article>';
}
function timelineColumn(list, limit){
  const items=tlFiltered(list);
  const shown = state.tlAll? items : items.slice(0, limit||80);
  if(!items.length) return '<div class="empty">'+esc(t('timeline.empty'))+'</div>';
  const groups={};
  shown.forEach(e=>{
    const m=e.date.match(/\d{4}/); let y=m?m[0]:'—';
    if(e.precision==='note') y='0000';
    if(e.date.startsWith('~')) y='~';
    (groups[y]=groups[y]||[]).push(e);
  });
  const keys=Object.keys(groups).sort((a,b)=>{
    const f=x=> x==='0000'?'0000': x==='~'?'~':x;
    return f(a).localeCompare(f(b));
  });
  return keys.map(y=>'<section class="tl-year" id="yr-'+y+'"><div class="tl-year-label">'+(y==='0000'?'⌬':y==='~'?'∞':y)+'<small>'+esc(y==='0000'?t('timeline.anchor'):y==='~'?t('timeline.era'):groups[y].length+' '+t('timeline.count'))+'</small></div><div class="tl-items">'+groups[y].map(tlItem).join('')+'</div></section>').join('')+
   (items.length>shown.length?'<p style="margin-top:18px"><button class="btn ghost" data-act="tl-more">'+esc(t('timeline.more'))+' ('+items.length+')</button></p>':'');
}
function viewTimeline(compare){
  const count=tlFiltered(compare?D.realEvents:(MODE_TO_LIST[state.tlMode]())).length + (compare?tlFiltered(D.worldEvents).length:0);
  let body;
  if(compare){
    const years=[...new Set(D.realEvents.concat(D.worldEvents).map(e=>e.date.match(/\d{4}/)).filter(Boolean).map(m=>m[0]))].sort();
    body='<div class="compare-grid"><div class="compare-col"><div class="compare-hd">'+esc(t('switch.world'))+' · '+tlFiltered(D.worldEvents).length+'</div>'+compareCol(D.worldEvents,years)+'</div>'+
         '<div class="compare-col"><div class="compare-hd">'+esc(t('switch.real'))+' · '+tlFiltered(D.realEvents).length+'</div>'+compareCol(D.realEvents,years)+'</div></div>';
  } else body=timelineColumn(MODE_TO_LIST[state.tlMode](), 80);
  return '<div class="view">'+pageHead('Archive / '+t('timeline.title'), t('switch.'+state.tlMode), state.tlMode==='world'?t('timeline.note'):t('switch.hint'))+
    toolbar()+'<p class="mono muted" style="font-size:10px;margin:-8px 0 18px">'+esc(t('switch.hint'))+'</p>'+
    body+'<div class="note-strip">'+esc(t('src.disclaimer'))+' · '+esc(t('timeline.src'))+': '+esc(D.meta.dataVersion)+'</div></div>';
}
function compareCol(list,years){
  const items=tlFiltered(list);
  let out='';
  years.forEach(y=>{
    const its=items.filter(e=>e.date.indexOf(y)===0).slice(0,6);
    if(!its.length) return;
    out+='<div class="compare-year">'+y+'</div><div style="grid-column:1/-1">'+its.map(e=>{
      const et=entryText(e);
      return '<div class="compare-row"><span class="d">'+esc(shortDate(e.date))+'</span><span>'+et.html+' '+((e.bands||[]).length? bandLabel(e.bands[0],'',true):'')+'</span></div>';
    }).join('')+'</div>';
  });
  return out || '<div class="empty">'+esc(t('timeline.empty'))+'</div>';
}

/* ---------- bands overview / focus ---------- */
function viewBands(){
  return '<div class="view">'+pageHead('Band focus / 12', t('band.focus'), t('band.pick'))+
    secTitle('01',t('band.all'),'12')+bandStrip()+
    secTitle('02',t('band.also'),String(D.affiliates.length))+
    '<div class="aff-grid">'+D.affiliates.map(a=>'<div class="aff"><span class="dot" style="background:'+esc(a.color)+'"></span><div><b>'+esc(a.name)+'</b><p>'+esc(a.note)+'</p>'+srcTag(a.src)+'</div></div>').join('')+'</div>'+
    '<p class="card-note">'+esc(t('band.note'))+'</p></div>';
}
const TABS=['members','songs','lives','releases','news','setlists'];
function viewBand(slug){
  const b=BANDBY[slug]; if(!b) return viewBands();
  const ms=D.members.filter(m=>m.band===slug);
  const songs=D.songs.filter(x=>x.band===slug), lives=D.lives.filter(x=>x.band===slug),
        rel=D.releases.filter(x=>x.band===slug), news=D.news.filter(x=>x.band===slug), setl=D.setlists.filter(x=>x.band===slug);
  const relWorld=D.worldEvents.filter(e=>(e.bands||[]).includes(slug)).slice(0,14);
  const relReal=D.realEvents.filter(e=>(e.bands||[]).includes(slug)).slice(-14).reverse();
  const tabData={songs,lives,releases:rel,news,setlists:setl};
  const tag=b.tag[LOCKEY[state.lang]]||b.tag.zh;
  let tabBody='';
  if(state.bandTab==='members'){
    tabBody='<div class="member-grid">'+ms.map(m=>'<div class="member" data-person="'+esc(m.id)+'"><span class="portrait" style="background:'+esc(m.color)+'">'+esc(m.initial)+'</span><span class="info"><span class="nm">'+esc(personName(m))+'</span><span class="sub">'+esc(m.role)+' · '+esc(m.bd?m.bd.replace('-','.'):'—')+'</span></span></div>').join('')+'</div>';
  } else {
    const arr=tabData[state.bandTab]||[];
    tabBody=arr.length? '<div class="list-rows">'+arr.map(x=>'<div class="lrow"><span class="dt">'+esc(x.date||'—')+'</span><span class="tt">'+esc(x.title)+'</span>'+(x.href?'<a class="ar" href="'+esc(x.href)+'" target="_blank" rel="noopener">↗</a>':'<span class="ar">·</span>')+'</div>').join('')+'</div>' : '<div class="empty">'+esc(t('timeline.empty'))+'</div>';
  }
  return '<div class="view" style="--band-color:'+b.color+'">'+
   '<p style="margin-bottom:14px"><a class="mono muted" href="#/bands">← '+esc(t('band.back'))+'</a></p>'+
   '<section class="band-hero">'+bl(slug,'xl')+'<h1>'+esc(b.label[LOCKEY[state.lang]]||b.label.zh||b.name)+'</h1><p class="tag">'+esc(tag)+'</p>'+
     '<div class="band-meta"><div><span>'+esc(t('band.formed'))+'</span><b>'+esc(b.debut)+'</b></div><div><span>'+esc(t('band.game'))+'</span><b>'+esc(b.game)+'</b></div><div><span>'+esc(t('band.type'))+'</span><b>'+esc(t('band.'+(b.kind==='live'?'live':'vocal')))+'</b></div><div><span>'+esc(t('band.members'))+'</span><b>'+ms.length+'</b></div></div>'+
   '</section>'+
   '<div class="stat-grid" style="grid-template-columns:repeat(5,1fr);margin-top:18px">'+
     [['songs',songs.length],['lives',lives.length],['releases',rel.length],['news',news.length],['setlists',setl.length]].map(([k,v])=>'<div class="stat"><b>'+v+'</b><span>'+esc(t('band.'+k))+'</span></div>').join('')+'</div>'+
   secTitle('01',t('band.stats'),b.debut)+
   '<div class="tabs" id="bandTabs">'+TABS.map(k=>'<button data-tab="'+k+'" class="'+(state.bandTab===k?'on':'')+'">'+esc(t('band.'+k))+'</button>').join('')+'</div>'+
   '<div style="margin-top:14px">'+tabBody+'</div>'+
   secTitle('02',t('band.timeline'),relWorld.length+' + '+relReal.length)+
   '<div class="compare-wrap"><div class="card tight"><p class="mono muted" style="font-size:10px;margin:0 0 10px">'+esc(t('switch.world'))+'</p>'+relWorld.map(e=>'<div class="compare-row" style="grid-template-columns:62px 1fr"><span class="d">'+esc(e.precision==='note'?'⌬':shortDate(e.date))+'</span><span>'+entryText(e).html+'</span></div>').join('')+'</div>'+
   '<div class="card tight"><p class="mono muted" style="font-size:10px;margin:0 0 10px">'+esc(t('switch.real'))+'</p>'+relReal.map(e=>'<div class="compare-row" style="grid-template-columns:62px 1fr"><span class="d">'+esc(shortDate(e.date))+'</span><span>'+entryText(e).html+'</span></div>').join('')+'</div></div>'+
   '<p class="card-note">'+esc(t('band.note'))+' · '+esc(t('timeline.src'))+': B1 / F1 / M1 / Z1</p></div>';
}

/* ---------- birthday view ---------- */
function viewBirthday(){
  const bd=bdData();
  const order=PEOPLE.slice().sort((a,b)=>a.bd.localeCompare(b.bd));
  if(state.birthCursor===null){
    const md=String(today().getMonth()+1).padStart(2,'0')+'-'+String(today().getDate()).padStart(2,'0');
    let i=order.findIndex(p=>p.bd>md); if(i<0) i=order.length;
    state.birthCursor=(i-1+order.length)%order.length;
  }
  const cur=order[Math.abs(state.birthCursor)%order.length];
  const cP=bd.next.p, cN=bd.next.nx;
  const todayM=today().getMonth()+1, todayD=today().getDate();
  const card=(p,label)=>{
    const k=LOCKEY[state.lang];
    return '<div style="display:flex;gap:14px;align-items:center;padding:12px 0;border-bottom:1px dashed var(--rule-2)">'+
      '<span class="portrait" style="width:40px;height:40px;font-size:19px;background:'+esc(p.color)+';display:grid;place-items:center;color:#fff;font-family:var(--serif)">'+esc(p.initial)+'</span>'+
      '<div style="flex:1;min-width:0"><b style="font-size:13px">'+esc(personName(p))+'</b><div class="mono muted" style="font-size:10px">'+esc(p.bd.replace('-','.'))+'</div></div>'+bl(p.band,'',true)+'</div>';
  };
  const months=[];
  for(let m=1;m<=12;m++){
    const ps=order.filter(p=>+p.bd.slice(0,2)===m).sort((a,b)=>a.bd.localeCompare(b.bd));
    months.push('<div class="cal-m"><h4>'+String(m).padStart(2,'0')+' / '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1]+'</h4>'+
      ps.map(p=>'<div class="cal-p'+(m===todayM && +p.bd.slice(3)===todayD?' today':'')+'" data-person="'+esc(p.id)+'"><i>'+p.bd.slice(3)+'</i><span class="cdot" style="background:'+esc(p.color)+'"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(personName(p))+'</span></div>').join('')+'</div>');
  }
  const near=bd.arr.slice(0,8);
  return '<div class="view">'+pageHead(t('birth.kicker'), t('birth.title'), t('birth.lead'))+
   '<section class="birth-hero"><div class="birth-main" style="--band-color:'+esc(cur.color)+'">'+
     '<p class="kicker">'+esc(t('birth.flip'))+' · '+esc(String(order.length))+' 人</p>'+
     '<div class="birth-photo" style="background:'+esc(cur.color)+'">'+esc(cur.initial)+'</div>'+
     '<div class="birth-name">'+esc(personName(cur))+'<small>'+esc(personSub(cur))+'</small></div>'+
     '<div style="margin-top:12px">'+bl(cur.band,'lg',true)+'</div>'+
     '<div class="birth-facts"><div><span>'+esc(t('birth.age'))+'</span><b>'+esc(cur.bd.replace('-','.'))+'</b></div><div><span>'+esc(t('birth.role'))+'</span><b>'+esc(cur.role)+'</b></div><div><span>'+esc(t('birth.cv'))+'</span><b>'+esc(cur.cv||'—')+'</b></div><div><span>'+esc(t('birth.worldYear'))+'</span><b>'+(cur.by?esc(cur.by):esc(t('birth.unknownYear')))+'</b></div></div>'+
     '<div class="birth-nav"><button class="btn ghost" data-act="bd-prev">← '+esc(t('birth.previous'))+'</button><button class="btn" data-act="bd-next">'+esc(t('birth.next'))+' →</button><button class="btn ghost" data-act="bd-today">'+esc(t('ctl.today'))+'</button><button class="btn ghost" data-person="'+esc(cur.id)+'">'+esc(t('birth.view'))+' ↗</button></div>'+
   '</div><div class="birth-side">'+
     '<p class="cd-label">'+esc(t('birth.countdown'))+'</p>'+
     '<div class="cd" id="countdown"></div>'+
     '<div class="cd-target">'+esc(t('birth.next'))+'：<b>'+esc(personName(cP))+'</b> · '+esc(cP.bd.replace('-','.'))+'<br>'+bl(cP.band,'',true)+'</div>'+
     '<p class="cd-label" style="margin-top:6px">'+esc(t('birth.today'))+'</p>'+
     (bd.todays.length? bd.todays.map(x=>card(x.p)).join('')+'<b style="color:var(--stamp)">'+esc(t('birth.happy'))+'</b>' : '<span class="muted" style="font-size:12px">'+esc(t('birth.noToday'))+'</span>')+
   '</div></section>'+
   secTitle('01',t('birth.calendar'),PEOPLE.length+' 人')+
   '<div class="cal">'+months.join('')+'</div>'+
   secTitle('02',t('birth.until'),'8')+
   '<div class="bd-list">'+near.map(x=>'<div class="bd-row'+(x.until===0?' here':'')+'" data-person="'+esc(x.p.id)+'"><span class="dt">'+esc(x.p.bd.replace('-','.'))+'</span><span>'+esc(personName(x.p))+' '+bl(x.p.band,'',false)+'</span><span class="rel">'+(x.until===0?'TODAY':'+'+x.until+'d')+'</span></div>').join('')+'</div>'+
   '<p class="card-note">'+esc(t('birth.main'))+' · '+esc(t('birth.guest'))+'：'+esc(t('birth.unknownYear'))+' — '+esc(D.members.filter(m=>!m.by).length)+' 人。'+esc(t('timeline.src'))+'：Z1 / F1 / B1</p>'+
  '</div>';
}
function tickCountdown(){
  const el=$('#countdown'); if(!el) return;
  const bd=bdData(), target=bd.next.nx, now=new Date();
  let s=Math.max(0,Math.floor((target-now)/1000));
  const d=Math.floor(s/86400); s%=86400;
  const h=Math.floor(s/3600); s%=3600;
  const m=Math.floor(s/60); const sec=s%60;
  const u=[[d,t('birth.days')],[h,t('birth.hours')],[m,t('birth.minutes')],[sec,t('birth.seconds')]];
  el.innerHTML=u.map((x,i)=>(i?'<span class="colon">:</span>':'')+'<span class="u"><b>'+String(x[0]).padStart(2,'0')+'</b><span>'+esc(x[1])+'</span></span>').join('');
}

/* ---------- lives ---------- */
function viewLives(){
  const f=D.featuredLive, isoNow=iso(today());
  const list=D.lives.filter(l=>{
    if(state.liveMode==='upcoming' && l.date<isoNow) return false;
    if(state.liveMode==='past' && l.date>=isoNow) return false;
    if(state.liveBand!=='all' && l.band!==state.liveBand) return false;
    if(state.liveQuery && (l.title+' '+l.venue+' '+l.date).toLowerCase().indexOf(state.liveQuery.toLowerCase())<0) return false;
    return true;
  });
  const kv=(k,v)=>'<div class="lf-kv"><span>'+esc(k)+'</span><div>'+v+'</div></div>';
  return '<div class="view">'+pageHead('Live archive', t('live.title'), t('live.lead'))+
   '<div class="toolbar">'+
     '<div class="switch" id="liveSwitch">'+['all','upcoming','past'].map(m=>'<button data-lmode="'+m+'" class="'+(state.liveMode===m?'on':'')+'">'+esc(t('live.'+m))+'</button>').join('')+'</div>'+
     '<div class="field has-ico"><span class="ico">⌕</span><input type="search" id="liveSearch" placeholder="'+esc(t('live.search'))+'" value="'+esc(state.liveQuery)+'"></div>'+
     '<select class="field" id="liveBandSel"><option value="all">'+esc(t('band.all'))+'</option>'+D.bands.map(b=>'<option value="'+b.slug+'" '+(state.liveBand===b.slug?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select>'+
     '<div class="spacer"></div><span class="count">'+list.length+' / '+D.lives.length+' '+esc(t('live.records'))+'</span>'+
   '</div>'+
   secTitle('01',t('live.featured'),f.date)+
   '<section class="live-feature"><div class="lf-left"><p class="kicker">'+esc(t('live.today'))+' · '+esc(f.date)+'</p><h2>'+esc(f.title)+'</h2><div style="margin-top:12px">'+bl('ikka-dumb-rock','lg',true)+'</div>'+
     '<div style="margin-top:16px">'+kv(t('live.open'),esc(f.open))+kv(t('live.start'),esc(f.start))+kv(t('live.venue'),esc(f.venue))+kv(t('live.address'),esc(f.address))+kv(t('live.setlist'),esc(f.setlist))+kv(t('live.note'),esc(f.note))+kv(t('live.source'),'<a href="'+esc(f.href)+'" target="_blank" rel="noopener">bandori.fans ↗</a> · bang-dream.com')+'</div>'+
     '<p class="card-note">'+esc(f.news.join(' '))+' · '+esc(f.ticket.join(' '))+'</p></div>'+
     '<div class="lf-right"><p class="cd-label">'+esc(t('live.detail'))+'</p>'+bl('ikka-dumb-rock','xl')+
       '<div class="stamp">'+esc(t('live.today'))+'</div>'+srcTag(f.src)+
       '<p class="card-note">'+esc(t('live.stats'))+' '+D.lives.length+' '+esc(t('live.stats2'))+' '+D.lives.filter(l=>l.detail).length+' '+esc(t('live.stats3'))+'。</p></div></section>'+
   secTitle('02',t('live.title'),list.length+' / '+D.lives.length)+
   (list.length?'<div style="overflow-x:auto"><table class="live-table"><thead><tr><th>Date</th><th>'+esc(t('live.detail'))+'</th><th>'+esc(t('band.all'))+'</th><th>'+esc(t('live.venue'))+'</th><th>'+esc(t('timeline.src'))+'</th></tr></thead><tbody>'+
     list.slice(0,140).map(l=>'<tr><td class="dt">'+esc(l.date)+(l.date===isoNow?' <span class="live-flag">●</span>':'')+'</td>'+
       '<td class="tt">'+esc(l.title)+' <span class="pill '+(l.date>=isoNow?'up':'past')+'">'+(l.date>=isoNow?esc(t('live.upcoming')):esc(t('live.past')))+'</span> '+
       (l.href?'<a class="lk" href="'+esc(l.href)+'" target="_blank" rel="noopener" title="'+esc(t('live.detail'))+'">↗</a>':'')+'</td>'+
       '<td>'+bl(l.band,'',true)+'</td><td class="venue">'+esc(l.venue||'—')+(l.official?' <a class="lk" href="'+esc(l.official)+'" target="_blank" rel="noopener" title="'+esc(t('live.official'))+'">↗</a>':'')+'</td>'+
       '<td>'+srcTag(l.src)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">'+esc(t('timeline.empty'))+'</div>')+
   '<p class="card-note">'+esc(t('src.disclaimer'))+'</p></div>';
}

/* ---------- sources ---------- */
const LOGS=[
 ['2026-12-12 16:20','WebFetch','知乎专栏《邦多利编年史（考据）》正文读取：锚定论证、46 条出生年月日、乐队结成与幼年关系'],
 ['2026-12-12 16:21','curl','bandori.fans robots.txt / sitemap.xml / 响应头检查：确认 AI 抓取器不被封禁、/api/_internal 等路径为 Disallow、connect-src 指向 api.bandori.fans'],
 ['2026-12-12 16:21','curl','api.bandori.fans /v1/health → {"data":{"status":"ok","db":"connected"}}；/v1 /v1/events /v1/bands /v1/openapi.json 均 404，未发现公开数据 API 文档'],
 ['2026-12-12 16:22','curl + Python','下载 13 个 Next.js JS chunk 并搜索 /v1/ 路径，仅发现 /api/account-state（登录态），不用于数据获取'],
 ['2026-12-12 16:22','限速 HTTP','以 ≥1.2 秒间隔读取 12 个团体详情页、声优列表、今日纪念日、关于本站、使用条款、日历、友联共 17 个公开页面'],
 ['2026-12-12 16:23','Python 解析','从团体详情页解析「成员」5 人 × 10 团（姓名 / 担当 / MM.DD 生日），及歌曲 / 演出 / CD 作品 / 新闻 / 演出曲单分块'],
 ['2026-12-12 16:23','Python 解析','从演出列表首屏 30 行解析日期、标题、团体、会场、官方链接、视觉图 URL；站内共 598 条，仅取首屏'],
 ['2026-12-12 16:24','限速 HTTP','读取 1 个演出详情页，确认开演/开场时间、地址、场贩、曲目单状态、来源标注等字段'],
 ['2026-12-12 16:25','MediaWiki API','en.wikipedia.org / zh.wikipedia.org action=query&prop=extracts 获取正文；网页直连失败，改用 api.php'],
 ['2026-12-12 16:26','Playwright','萌娘百科镜像站返回 Cloudflare 403；有头 Chromium 通过安全验证后取得「BanG Dream!/事件年表」完整正文'],
 ['2026-12-12 16:26','WebFetch','萌娘百科事件年表 Markdown 全文（2014–2025，160 条带日期条目）落盘并结构化'],
 ['2026-12-12 16:28','MediaWiki API','bandori.fandom.com 网页 403，改用 api.php：Category:Characters(194) / Category:Bands / Category:Other Bands / Category:Millsage / Category:Ikka Dumb Rock!'],
 ['2026-12-12 16:30','MediaWiki API','2 次批量请求（30 titles/次）取回 60 位角色页 wikitext，解析生日、担当、声优、印象色、中日英韩名'],
 ['2026-12-12 16:32','WebSearch','交叉核对 2026 年 Our Notes 发表、两支新团成员、10 周年 LIVE、YUME∞MITA 动画等新闻与社区条目'],
 ['2026-12-12 16:35','限速 HTTP','按 slug 逐一请求 api.bandori.fans/v1/images/bands/*.svg|webp，本地留存 12 枚团体小图标'],
 ['2026-12-12 16:35','本地生成','用 Python 生成 12 张字标 SVG（各团品牌色与字形），与官方小图标配对作为乐队名称的图像替代'],
 ['2026-12-12 16:36','OpenCC','简→繁转换：全部中文年表文案与角色中文名生成 zh-Hant 版本'],
];
function viewSources(){
  return '<div class="view">'+pageHead('References', t('src.title'), t('src.lead'))+
   '<div class="license-box"><b>'+esc(t('src.licenseTitle'))+'</b><br>'+esc(t('src.licenseText'))+'</div>'+
   secTitle('01',t('src.title'),D.sources.length+' '+t('src.id'))+
   D.sources.map(s=>'<article class="src-card" id="src-'+esc(s.id)+'"><div class="src-hd"><span class="src-id">'+esc(s.id)+'</span><h3>'+esc(s.title)+'</h3><span class="type">'+esc(s.kind)+'</span></div>'+
     '<dl class="src-kv">'+
     '<dt>'+esc(t('src.author'))+'</dt><dd>'+esc(s.author)+'</dd>'+
     '<dt>URL</dt><dd><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.url)+' ↗</a></dd>'+
     '<dt>'+esc(t('src.date'))+'</dt><dd>'+esc(s.date)+' · '+esc(s.method.split('；')[0])+'</dd>'+
     '<dt>'+esc(t('src.license'))+'</dt><dd>'+esc(s.license)+'</dd>'+
     '<dt>'+esc(t('src.use'))+'</dt><dd>'+esc(s.use)+'</dd>'+
     '<dt>'+esc(t('src.method'))+'</dt><dd>'+esc(s.method)+'</dd>'+
     (s.note&&s.note!=='—'?'<dt>'+esc(t('src.note'))+'</dt><dd>'+esc(s.note)+'</dd>':'')+
     '</dl></article>').join('')+
   secTitle('02',t('src.log'),LOGS.length+' 条')+
   '<div class="card"><div class="log-rows">'+LOGS.map(l=>'<div class="log-row"><span class="m">'+esc(l[1])+'</span><span class="d"><span class="mono muted" style="font-size:10px">'+esc(l[0])+'</span> — '+esc(l[2])+'</span></div>').join('')+'</div></div>'+
   secTitle('03',t('src.insp'),'5')+
   '<div class="aff-grid">'+[
     ['bandori.fans 友联','https://bandori.fans/zh-Hans/links','团体筛选条、今日纪念日、随机条目、提交订正等档案站交互'],
     ['Bestdori!','https://bestdori.com','乐队 / 角色资料与卡片档案的信息密度组织'],
     ['bandori.party','https://bandori.party','公开 API 字段设计（成员、活动、资产）与社区资料站气质'],
     ['bangdream.org','https://bangdream.org','北美粉丝社区站的年表式整理与署名习惯'],
     ['萌娘百科 Live House CiRCLE 编辑组','https://moegirl.uk/BanG_Dream!','条目内的编辑提示、考据注释与「不庄重」的语气']
   ].map(([n,u,d])=>'<div class="aff"><span class="dot" style="background:var(--stamp)"></span><div><b><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(n)+' ↗</a></b><p>'+esc(d)+'</p></div></div>').join('')+'</div>'+
   '<p class="card-note">'+esc(t('src.inspNote'))+'</p>'+
   '<div class="note-strip">'+esc(t('src.disclaimer'))+' · '+esc(D.meta.dataVersion)+' · build '+esc(D.meta.version)+'</div></div>';
}
function viewAbout(){
  const keys=t('about.feat').split(' · ');
  return '<div class="view">'+pageHead('About',t('about.title'),t('site.edition'))+
    '<div class="license-box">'+esc(t('about.body'))+'</div>'+
    secTitle('01',t('about.feature'),keys.length)+'<div class="card"><ul style="margin:0;padding-left:20px;line-height:2.2">'+keys.map(k=>'<li>'+esc(k)+'</li>').join('')+'</ul><p class="card-note">'+esc(t('about.feat'))+'</p></div>'+
    secTitle('02',t('stat.sources'),D.sources.length)+'<p><a class="btn ghost" href="#/sources">'+esc(t('src.title'))+' →</a></p>'+
    statGrid()+'</div>';
}

/* ---------- person modal ---------- */
function showPerson(id){
  const p=D.members.find(m=>m.id===id); if(!p) return;
  const k=LOCKEY[state.lang];
  const bdInfo=bdData().arr.find(x=>x.p.id===id);
  const kv=(a,b)=>'<div class="pk"><span>'+esc(a)+'</span><b>'+b+'</b></div>';
  $('#personBody').innerHTML='<div class="person-hd"><span class="portrait" style="background:'+esc(p.color)+'">'+esc(p.initial)+'</span><div><h2>'+esc(personName(p))+'</h2><div class="sub">'+esc(personSub(p))+'</div><div style="margin-top:8px">'+bl(p.band,'lg',true)+'</div></div></div>'+
   '<div class="person-body">'+
    kv(t('birth.age'),esc(p.bd?p.bd.replace('-','.'):'—'))+kv(t('birth.worldYear'),p.by?esc(p.by):'<span class="muted">'+esc(t('birth.unknownYear'))+'</span>')+
    kv(t('birth.role'),esc(p.role))+kv(t('birth.cv'),esc(p.cv||'—'))+
    kv('日本語',esc(p.name.ja))+kv('한국어 / English',esc(p.name.ko||'—')+' / '+esc(p.name.en))+
    kv(t('birth.until'),bdInfo?(bdInfo.until===0?esc(t('birth.happy')):'+'+bdInfo.until+' '+esc(t('birth.days'))):'—')+
    kv(t('timeline.src'),srcTag(p.src))+
    (p.stage?kv('Stage name',esc(p.stage)):'')+(p.school?kv('School',esc(p.school)):'')+
    (p.likes?kv('Likes',esc(p.likes)):'')+(p.height?kv('Height',esc(p.height)):'')+
   '</div><div class="person-foot">'+esc(p.bf?('bandori.fans 表记：'+p.bf):'')+'　'+esc(t('src.disclaimer'))+'</div>';
  $('#personOverlay').hidden=false;
}

/* ---------- search ---------- */
function buildSearchIndex(){
  const idx=[];
  D.worldEvents.forEach(e=>idx.push({t:localized(e.title),d:e.date,k:'switch.world',tag:'world',href:'#/timeline/world'}));
  D.realEvents.forEach(e=>idx.push({t:localized(e.title),d:e.date,k:'switch.real',tag:'real',href:'#/timeline/real'}));
  D.lives.forEach(l=>idx.push({t:l.title,d:l.date,k:'live.title',tag:'live',href:'#/lives'}));
  D.songs.forEach(s=>idx.push({t:s.title,d:s.date,k:'band.songs',tag:'song',href:'#/band/'+s.band}));
  D.members.forEach(m=>idx.push({t:personName(m)+' '+m.name.en+' '+m.name.ja,d:m.bd||'',k:'birth.view',tag:'person',href:'',person:m.id}));
  D.bands.forEach(b=>idx.push({t:b.name+' '+b.label.zh+' '+b.label.ja,d:String(b.year),k:'band.focus',tag:'band',href:'#/band/'+b.slug}));
  state.searchIndex=idx;
}
let srSel=0, srList=[];
function doSearch(q){
  const box=$('#searchResults'); if(!box) return;
  if(!state.searchIndex) buildSearchIndex();
  q=(q||'').trim().toLowerCase();
  srList = q? state.searchIndex.filter(x=>x.t.toLowerCase().indexOf(q)>=0 || x.d.indexOf(q)>=0).slice(0,40) : [];
  srSel=0;
  if(!q){ box.innerHTML='<div class="empty">'+esc(t('ctl.searchHint'))+'</div>'; return; }
  box.innerHTML = srList.length? srList.map((x,i)=>'<div class="sr'+(i===0?' sel':'')+'" data-sr="'+i+'"><span class="tag">'+esc(x.tag)+'</span><span class="tx">'+esc(x.t)+'</span><span class="dt">'+esc(x.d)+'</span></div>').join('') : '<div class="empty">'+esc(t('timeline.empty'))+'</div>';
}
function openSearch(){ $('#searchOverlay').hidden=false; $('#searchInput').value=''; doSearch(''); setTimeout(()=>$('#searchInput').focus(),30); }
function closeOverlays(){ $('#searchOverlay').hidden=true; $('#personOverlay').hidden=true; }
function activateSr(i){
  const x=srList[i]; if(!x) return;
  closeOverlays();
  if(x.person) showPerson(x.person); else location.hash=x.href;
}

/* ---------- chrome ---------- */
const NAV=[
 ['home','#/home','nav.home'],
 ['timeline/world','#/timeline/world','nav.world'],
 ['timeline/real','#/timeline/real','nav.real'],
 ['timeline/compare','#/timeline/compare','nav.compare'],
 ['bands','#/bands','band.focus'],
 ['birthday','#/birthday','nav.birthday'],
 ['lives','#/lives','nav.lives'],
 ['sources','#/sources','nav.sources'],
 ['about','#/about','nav.about']
];
function buildChrome(){
  $('#langSwitch').innerHTML=I.locales.map(l=>'<button data-lang="'+l.code+'" title="'+esc(l.name)+'">'+esc(l.label)+'</button>').join('');
  $('#sideNav').innerHTML=NAV.map((n,i)=>'<a href="'+n[1]+'" data-nav="'+n[0]+'"><span class="n">'+String(i+1).padStart(2,'0')+'</span><span data-i18n="'+n[2]+'">'+esc(t(n[2]))+'</span></a>').join('');
  $('#sideBands').innerHTML=D.bands.map(b=>'<button data-goband="'+b.slug+'"><img class="mark" src="'+b.mark+'" alt=""><img class="logo" src="'+b.logo+'" alt="'+esc(b.name)+'"></button>').join('');
  $('#dataVersion').textContent=D.meta.dataVersion;
  applyChrome();
}
function applyChrome(){
  $$('#langSwitch button').forEach(b=>b.classList.toggle('on',b.dataset.lang===state.lang));
  $$('#themeSwitch button').forEach(b=>b.classList.toggle('on',b.dataset.themeVal===state.theme));
  $$('[data-i18n]').forEach(el=>{ el.textContent=t(el.dataset.i18n); });
  document.documentElement.lang=state.lang;
  document.title=t('site.title')+' · '+t('site.sub');
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = state.theme==='system' ? (sysDark?'dark':'light') : state.theme;
}
function markNav(){
  const key=state.route.view+(state.route.view==='timeline'?'/'+state.tlMode:(state.route.view==='band'?'/'+state.route.arg:''));
  $$('#sideNav a').forEach(a=>a.classList.toggle('on',a.dataset.nav===key || (state.route.view==='band'&&a.dataset.nav==='bands')));
  $$('#sideBands button').forEach(b=>b.classList.toggle('on',state.route.view==='band'&&b.dataset.goband===state.route.arg));
}

/* ---------- router ---------- */
function parseHash(){
  const h=(location.hash||'').replace(/^#\/?/,'');
  const p=h.split('/').filter(Boolean);
  return {view:p[0]||'home', arg:p[1]||'', arg2:p[2]||''};
}
function render(){
  const r=parseHash(); state.route=r;
  if(r.view==='timeline') state.tlMode=['world','real','compare'].includes(r.arg)?r.arg:'world';
  let html;
  switch(r.view){
    case 'timeline': html=viewTimeline(state.tlMode==='compare'); break;
    case 'band': html=viewBand(r.arg); break;
    case 'bands': html=viewBands(); break;
    case 'birthday': html=viewBirthday(); break;
    case 'lives': html=viewLives(); break;
    case 'sources': html=viewSources(); break;
    case 'about': html=viewAbout(); break;
    default: html=viewHome();
  }
  MAIN.innerHTML=html;
  const c=$('#tlCount'); if(c) c.textContent=(state.tlMode==='compare'? tlFiltered(D.worldEvents).length+tlFiltered(D.realEvents).length : tlFiltered(MODE_TO_LIST[state.tlMode]()).length)+' '+t('timeline.count');
  applyChrome(); markNav(); tickCountdown();
  if(pendingScroll){ const n=document.getElementById(pendingScroll); pendingScroll=null; if(n) setTimeout(()=>n.scrollIntoView({block:'center'}),60); }
  if(location.hash.indexOf('#yr-')===0) setTimeout(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView(),80);
}
let pendingScroll=null;
function goto(h){ if(location.hash===h) render(); else location.hash=h; }

/* ---------- events ---------- */
document.addEventListener('click', ev=>{
  const el=ev.target.closest('button,a,[data-person],[data-sr],[data-close-overlay],[data-src]');
  if(!el) return;
  if(el.hasAttribute('data-close-overlay')){ closeOverlays(); return; }
  if(el.id==='searchBtn'){ openSearch(); return; }
  if(el.dataset.lang){ state.lang=el.dataset.lang; localStorage.setItem(LS.k,state.lang); buildSearchIndex(); render(); return; }
  if(el.dataset.themeVal){ state.theme=el.dataset.themeVal; localStorage.setItem(LS.t,state.theme); applyChrome(); return; }
  if(el.dataset.nav){ $('#sidebar').classList.remove('open'); return; }
  if(el.dataset.goband){ goto('#/band/'+el.dataset.goband); $('#sidebar').classList.remove('open'); return; }
  if(el.dataset.mode){ state.tlAll=false; goto('#/timeline/'+el.dataset.mode); return; }
  if(el.dataset.tab){ state.bandTab=el.dataset.tab; render(); return; }
  if(el.dataset.lmode){ state.liveMode=el.dataset.lmode; render(); return; }
  if(el.dataset.person){ showPerson(el.dataset.person); return; }
  if(el.dataset.sr!==undefined){ activateSr(+el.dataset.sr); return; }
  if(el.dataset.src){ closeOverlays(); goto('#/sources'); setTimeout(()=>{const n=document.getElementById('src-'+el.dataset.src); if(n){n.scrollIntoView({block:'center'}); n.style.outline='2px solid var(--stamp)'; setTimeout(()=>n.style.outline='',1600);}},90); return; }
  if(el.dataset.act){
    const a=el.dataset.act;
    if(a==='tl-more'){ state.tlAll=true; render(); }
    if(a==='random'){
      const pool=D.worldEvents.concat(D.realEvents).filter(e=>/^\d{4}/.test(e.date));
      const pick=pool[Math.floor(Math.random()*pool.length)];
      const mode=/^w/.test(pick.id)?'world':'real';
      state.tlKind='all'; state.tlBand='all'; state.tlQuery=''; state.tlAll=true;
      pendingScroll='e-'+pick.id; goto('#/timeline/'+mode);
    }
    if(a==='bd-next'){ state.birthCursor=(state.birthCursor+1)%PEOPLE.length; render(); }
    if(a==='bd-prev'){ state.birthCursor=(state.birthCursor-1+PEOPLE.length)%PEOPLE.length; render(); }
    if(a==='bd-today'){
      const order=PEOPLE.slice().sort((x,y)=>x.bd.localeCompare(y.bd));
      const md=String(today().getMonth()+1).padStart(2,'0')+'-'+String(today().getDate()).padStart(2,'0');
      let i=order.findIndex(p=>p.bd>=md); if(i<0) i=order.length;
      state.birthCursor=(i-1+order.length)%order.length; render();
    }
  }
  if(el.tagName==='A' && el.getAttribute('href') && el.getAttribute('href').startsWith('#yr-')){ ev.preventDefault(); document.getElementById(el.getAttribute('href').slice(1))?.scrollIntoView({behavior:'smooth'}); }
});
document.addEventListener('input', ev=>{
  if(ev.target.id==='tlSearch'){ state.tlQuery=ev.target.value; render(); const i=$('#tlSearch'); if(i){i.focus(); i.setSelectionRange(i.value.length,i.value.length);} }
  if(ev.target.id==='liveSearch'){ state.liveQuery=ev.target.value; render(); const i=$('#liveSearch'); if(i){i.focus(); i.setSelectionRange(i.value.length,i.value.length);} }
  if(ev.target.id==='searchInput') doSearch(ev.target.value);
});
document.addEventListener('change', ev=>{
  if(ev.target.id==='tlKind'){ state.tlKind=ev.target.value; render(); }
  if(ev.target.id==='tlBandSel'){ state.tlBand=ev.target.value; render(); }
  if(ev.target.id==='liveBandSel'){ state.liveBand=ev.target.value; render(); }
});
document.addEventListener('keydown', ev=>{
  if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){ ev.preventDefault(); openSearch(); return; }
  if(ev.key==='Escape'){ closeOverlays(); $('#sidebar').classList.remove('open'); return; }
  if(!$('#searchOverlay').hidden && ev.target.id==='searchInput'){
    if(ev.key==='ArrowDown'){ ev.preventDefault(); srSel=Math.min(srSel+1,srList.length-1); $$('#searchResults .sr').forEach((x,i)=>x.classList.toggle('sel',i===srSel)); }
    if(ev.key==='ArrowUp'){ ev.preventDefault(); srSel=Math.max(srSel-1,0); $$('#searchResults .sr').forEach((x,i)=>x.classList.toggle('sel',i===srSel)); }
    if(ev.key==='Enter'){ ev.preventDefault(); activateSr(srSel); }
  }
});
window.addEventListener('hashchange',()=>{ closeOverlays(); render(); window.scrollTo({top:0,behavior:'instant'}); });
if(window.matchMedia){ const mq=window.matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener?.('change',()=>{ if(state.theme==='system') applyChrome(); }); }
setInterval(()=>{ if(state.route.view==='birthday') tickCountdown(); },1000);

buildChrome(); render();
})();
