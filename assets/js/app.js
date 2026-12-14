// الواجهة العامة — موقع جيوتايدو
const $ = s => document.querySelector(s);
const D = {site:{settings:{},sections:[]}, media:[]};
Object.keys(COLS).forEach(k=>D[k]=[]);
const T_ = {
  home:['الرئيسية','Home'],federation:['الاتحاد','Federation'],org:['الهيكل التنظيمي','Organization'],news:['الأخبار','News'],
  championships:['البطولات','Championships'],results:['النتائج والتصنيف','Results & Rankings'],national:['المنتخب الوطني','National Team'],
  players:['اللاعبون','Athletes'],clubs:['الأندية','Clubs'],coaches:['المدربون','Coaches'],referees:['الحكام','Referees'],
  media:['المركز الإعلامي','Media Center'],albums:['ألبومات الصور','Photo Albums'],announcements:['الإعلانات الرسمية','Announcements'],
  documents:['الوثائق الرسمية','Official Documents'],verify:['التحقق','Verification'],vMember:['التحقق من العضوية','Verify Membership'],
  vCert:['التحقق من الشهادات','Verify Certificate'],contact:['تواصل معنا','Contact'],links:['روابط','Links'],rights:['جميع الحقوق محفوظة','All rights reserved'],
  more:['عرض الكل ←','View all →'],read:['اقرأ المزيد','Read more'],latest:['آخر الأخبار','Latest News'],upcoming:['البطولات القادمة','Upcoming Championships'],
  past:['البطولات السابقة','Past Championships'],achv:['أحدث الإنجازات','Latest Achievements'],about:['تعرّف على الاتحاد','About the Federation'],
  sPlayers:['لاعب مسجل','Registered athletes'],sClubs:['نادٍ منتسب','Affiliated clubs'],sCoaches:['مدرب معتمد','Certified coaches'],
  sRefs:['حكم مسجل','Registered referees'],sChamps:['بطولة منظمة','Championships'],sGovs:['محافظة','Governorates'],
  days:['يوم','days'],hours:['ساعة','hours'],mins:['دقيقة','min'],secs:['ثانية','sec'],nextChamp:['البطولة القادمة','Next championship'],
  search:['بحث','Search'],empty:['لا يوجد محتوى بعد','No content yet'],medalTable:['جدول الميداليات','Medal Table'],
  partners:['الشركاء والرعاة','Partners & Sponsors'],breaking:['عاجل','Breaking'],pres:['كلمة رئيس الاتحاد','President\'s Message'],
  share:['مشاركة','Share'],gallery:['معرض الصور','Gallery'],all:['الكل','All'],send:['إرسال','Send'],pages:['عن الجيوتايدو','About Jiyutaido'],
};
const t = k => (T_[k]||[k,k])[LANG==='en'?1:0];

async function load(){
  const get = async p => { try{ const r=await fetch(`data/${p}.json?v=${Date.now()}`); return r.ok? r.json() : null }catch{ return null } };
  const keys=['site','media',...Object.keys(COLS)];
  const res=await Promise.all(keys.map(get));
  keys.forEach((k,i)=>{ if(res[i]) D[k]=res[i] });
  for(const k of Object.keys(COLS)){ D[k]=(D[k]||[]).filter(x=>!x.hidden); const s=COLS[k].sort; D[k].sort((a,b)=> s ? (new Date(b[s]||0)-new Date(a[s]||0)) : ((a.order??999)-(b.order??999))); }
  D.news.sort((a,b)=>(!!b.pinned-!!a.pinned)||(new Date(b.date||0)-new Date(a.date||0)));
  D.media=(D.media||[]).filter(m=>!m.hidden).sort((a,b)=>(b.featured-a.featured)||(new Date(b.createdAt)-new Date(a.createdAt)));
  (D.site.sections||[]).sort((a,b)=>(a.order??99)-(b.order??99));
  chrome(); route();
}
const S = () => D.site.settings||{};
const today = () => new Date(new Date().toDateString());

/* ---------- الإطار العام ---------- */
function chrome(){
  const s=S();
  document.documentElement.lang=LANG; document.documentElement.dir=LANG==='en'?'ltr':'rtl';
  $('#langBtn').textContent=LANG==='en'?'ع':'EN';
  if(s.logo){ $('#logo').src=s.logo; $('#fLogo').src=s.logo; }
  $('#bName').textContent=LANG==='en'?(s.nameEn||'JIYUTAIDO'):(s.nameAr||'جيوتايدو'); $('#bEn').textContent=LANG==='en'?(s.orgEn||''):(s.nameEn||'');
  const org=LANG==='en'?(s.orgEn||s.orgAr):s.orgAr;
  $('#fName').textContent=org; $('#cName').textContent=org; $('#yr').textContent=new Date().getFullYear();
  $('#fAbout').textContent=(L(s,'about')||'').slice(0,170);
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  const pg=g=>D.pages.filter(p=>p.group===g).map(p=>[`#/page/${p.id}`,L(p,'title')]);
  const secs=(D.site.sections||[]).map(x=>[`#/s/${x.id}`,x.title]);
  const NAV=[['#/',t('home')],
    [null,t('federation'),[...pg('عن الاتحاد'),['#/federation',t('org')],['#/documents',t('documents')],['#/announcements',t('announcements')]]],
    ['#/news',t('news')],
    [null,t('championships'),[['#/championships',t('championships')],['#/results',t('results')]]],
    ['#/national',t('national')],
    [null,t('players'),[['#/register','📝 التسجيل الأونلاين'],['#/players',t('players')],['#/clubs',t('clubs')],['#/coaches',t('coaches')],['#/referees',t('referees')]]],
    [null,t('media'),[['#/media',t('albums')],...secs]],
    ...(pg('عن الجيوتايدو').length?[[null,t('pages'),pg('عن الجيوتايدو')]]:[]),
    [null,t('verify'),[['#/verify',t('vMember')],['#/cert',t('vCert')]]],
    ['#/contact',t('contact')]];
  $('#nav').innerHTML=NAV.map(([h,l,sub])=>sub?`<div class="dd"><a href="${sub[0]?.[0]||'#/'}">${esc(l)}</a><div class="dd-menu">${sub.map(([h2,l2])=>`<a href="${h2}">${esc(l2)}</a>`).join('')}</div></div>`:`<a href="${h}">${esc(l)}</a>`).join('');
  $('#fLinks').innerHTML=[['#/news',t('news')],['#/championships',t('championships')],['#/national',t('national')],['#/players',t('players')],['#/clubs',t('clubs')],['#/media',t('media')]].map(([h,l])=>`<a href="${h}">${l}</a>`).join('');
  const c=s.contact||{};
  $('#fContact').innerHTML=[c.phone&&`<a href="tel:${esc(c.phone)}" dir="ltr">📞 ${esc(c.phone)}</a>`,c.email&&`<a href="mailto:${esc(c.email)}">✉️ ${esc(c.email)}</a>`,c.address&&`<p>📍 ${esc(c.address)}</p>`].filter(Boolean).join('');
  $('#fSocial').innerHTML=socialLinks(s.social);
  if(c.whatsapp){ $('#wa').href='https://wa.me/'+c.whatsapp.replace(/\D/g,''); $('#wa').style.display='grid'; }
  const tk=D.announcements.filter(a=>a.ticker&&(!a.expires||new Date(a.expires)>=today()));
  $('#ticker').innerHTML=tk.length?`<div class="ticker"><b>${t('breaking')}</b><div style="overflow:hidden;flex:1"><span class="tk">${tk.map(a=>`<a href="#/announcements">● ${esc(a.title)}</a>`).join('')}</span></div></div>`:'';
}
function toggleLang(){ LANG=LANG==='en'?'ar':'en'; localStorage.setItem('jt_lang',LANG); chrome(); route(); }
function toggleTheme(){ const n=document.documentElement.dataset.theme==='light'?'dark':'light'; document.documentElement.dataset.theme=n; localStorage.setItem('jt_theme',n); }

/* ---------- مكونات ---------- */
const empty = (x=t('empty')) => `<div class="empty">${x}</div>`;
const head = (title,sub='',link='') => `<div class="head"><div><h2>${esc(title)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>${link?`<a class="btn sm" href="${link}">${t('more')}</a>`:''}</div>`;
const page = (inner) => `<section class="block"><div class="container">${inner}</div></section>`;
const crumb = (...a) => `<div class="crumb"><a href="#/">${t('home')}</a> / ${a.map(([h,l])=>h?`<a href="${h}">${esc(l)}</a>`:esc(l)).join(' / ')}</div>`;
const statusPill = s => s?`<span class="pill ${/معتمد|فعّالة|صالحة|مفتوح/.test(s)?'green':/موقوف|ملغاة|منتهية/.test(s)?'red':''}">${esc(s)}</span>`:'';
const bg = (v,f='assets/img/logo-256.png') => `background-image:url('${esc(imgThumb(v)||f)}')`;

function newsCard(n){ return `<a class="ncard" href="#/news/${n.id}"><div class="im" style="${bg(n.cover||ytThumb(n.video))}"></div><div class="bd">${n.category?`<span class="pill" style="align-self:flex-start">${esc(n.category)}</span>`:''}<h3>${n.pinned?'📌 ':''}${esc(L(n,'title'))}</h3><p>${esc(n.summary||'')}</p><div class="meta">${fmtDate(n.date)}</div></div></a>`; }
function champCard(c){ return `<a class="ncard" href="#/championships/${c.id}"><div class="im" style="${bg(c.poster)}"></div><div class="bd"><div style="display:flex;gap:6px;flex-wrap:wrap">${c.status?`<span class="pill ${c.status==='التسجيل مفتوح'?'gold':''}">${esc(c.status)}</span>`:''}${c.level?`<span class="pill">${esc(c.level)}</span>`:''}</div><h3>${esc(L(c,'title'))}</h3><div class="meta">📅 ${fmtDate(c.date)} ${c.location?' · 📍 '+esc(c.location):''}</div>${c.deadline&&new Date(c.deadline)>=today()?`<div class="meta">⏳ آخر موعد للتسجيل: ${fmtDate(c.deadline)}</div>`:''}${(c.categories||[]).length?`<p>${c.categories.slice(0,4).map(esc).join(' · ')}</p>`:''}</div></a>`; }
function playerCard(p){ return `<a class="player" href="#/players/${p.id}"><div class="ph" style="${bg(p.photo)}"><div class="belt" style="background:${beltBg(p)}"></div></div><div class="body"><h3>${esc(LANG==='en'&&p.nameEn?p.nameEn:p.name)}</h3><div class="belt-pill"><i style="background:${beltBg(p)}"></i>${esc(p.beltColor||'')} ${p.beltRank?'· '+esc(p.beltRank):''}</div>${p.club?`<div class="meta">${esc(p.club)}${p.governorate?' · '+esc(p.governorate):''}</div>`:''}${playerMedals(p).total?`<div class="medals mt" style="margin-top:6px">${medalsHTML(playerMedals(p))}</div>`:''}</div></a>`; }
function personCard(p,href){ return `<a class="person" href="${href}"><div class="av" style="${bg(p.photo)}"></div><h4>${esc(p.name)}</h4><p>${esc(p.role||p.rank||p.level||p.club||'')}</p>${p.status?statusPill(p.status):''}</a>`; }
function shareBar(title){ const u=encodeURIComponent(location.href), tx=encodeURIComponent(title); return `<div class="share"><b style="align-self:center">${t('share')}:</b><a class="btn sm" target="_blank" href="https://wa.me/?text=${tx}%20${u}">واتساب</a><a class="btn sm" target="_blank" href="https://www.facebook.com/sharer/sharer.php?u=${u}">فيسبوك</a><a class="btn sm" target="_blank" href="https://t.me/share/url?url=${u}&text=${tx}">تيليغرام</a><a class="btn sm" target="_blank" href="https://twitter.com/intent/tweet?url=${u}&text=${tx}">X</a><button class="btn sm" onclick="navigator.clipboard.writeText(location.href);this.textContent='✓ تم النسخ'">نسخ الرابط</button></div>`; }
function galleryHTML(arr){ return (arr||[]).length?`<div class="gal">${arr.map(i=>`<img src="${esc(imgThumb(i))}" data-full="${esc(imgSrc(i))}" loading="lazy" alt="">`).join('')}</div>`:''; }
function videoHTML(u){ const e=ytEmbed(u); return u?(e?`<iframe src="${e}" style="width:100%;aspect-ratio:16/9;border:0;border-radius:var(--radius)" allowfullscreen></iframe>`:`<video src="${esc(u)}" controls style="width:100%;border-radius:var(--radius)"></video>`):''; }

/* ---------- الميداليات والتصنيف ---------- */
function allResults(year){
  const out=[];
  D.championships.forEach(c=>{ if(year&&String(new Date(c.date).getFullYear())!==String(year)) return; parseResults(c.results).forEach(r=>out.push({...r,champ:c})); });
  return out;
}
const norm = s => (s||'').replace(/\s+/g,' ').trim();
function tally(rows,key){
  const m={};
  rows.forEach(r=>{ const k=norm(key(r)); if(!k) return; m[k]=m[k]||{name:k,gold:0,silver:0,bronze:0}; m[k][r.medal]++; });
  return Object.values(m).map(x=>({...x,total:x.gold+x.silver+x.bronze,pts:x.gold*3+x.silver*2+x.bronze})).sort((a,b)=>b.gold-a.gold||b.silver-a.silver||b.bronze-a.bronze);
}
function playerMedals(p){ const r=allResults().filter(x=>norm(x.name)===norm(p.name)); return {gold:r.filter(x=>x.medal==='gold').length,silver:r.filter(x=>x.medal==='silver').length,bronze:r.filter(x=>x.medal==='bronze').length,total:r.length,rows:r}; }
const medalsHTML = m => `<span>🥇 ${m.gold}</span><span>🥈 ${m.silver}</span><span>🥉 ${m.bronze}</span>`;
function medalTable(rows,label,link){
  if(!rows.length) return empty('لا توجد نتائج مسجلة بعد');
  return `<div class="tblw"><table class="tbl"><thead><tr><th>#</th><th>${label}</th><th>🥇</th><th>🥈</th><th>🥉</th><th>المجموع</th><th>النقاط</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${link?link(r):esc(r.name)}</td><td>${r.gold}</td><td>${r.silver}</td><td>${r.bronze}</td><td><b>${r.total}</b></td><td>${r.pts}</td></tr>`).join('')}</tbody></table></div><p class="help muted" style="font-size:.8rem;margin-top:6px">الترتيب حسب الذهب ثم الفضة ثم البرونز. النقاط: ذهبية 3، فضية 2، برونزية 1.</p>`;
}
const playerLink = name => { const p=D.players.find(x=>norm(x.name)===norm(name)); return p?`<a href="#/players/${p.id}" style="color:var(--gold)">${esc(name)}</a>`:esc(name); };

/* ---------- الصفحات ---------- */
const R = {};
R[''] = () => {
  const s=S();
  const next=D.championships.filter(c=>c.date&&new Date(c.date)>=today()).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const govs=new Set([...D.players,...D.clubs].map(x=>x.governorate).filter(Boolean));
  const pres=D.board.find(b=>b.group==='رئاسة الاتحاد'&&b.message);
  const lastRes=D.championships.filter(c=>parseResults(c.results).length).slice(0,1)[0];
  const ann=D.announcements.filter(a=>!a.expires||new Date(a.expires)>=today()).slice(0,4);
  const nat=D.players.filter(p=>p.national);
  setTimeout(()=>countdown(next[0]));
  return `<section class="hero">${s.heroImage?`<div class="hero-bg" style="background-image:url('${esc(s.heroImage)}')"></div>`:''}
    <div class="hero-inner container"><img class="hero-logo" src="${esc(s.logo||'assets/img/logo-256.png')}" alt=""><h1>${esc(LANG==='en'?(s.heroTitleEn||s.orgEn):(s.heroTitle||s.orgAr))}</h1><p>${esc(LANG==='en'?(s.heroSubEn||''):(s.heroSub||''))}</p>
    <div class="btns"><a class="btn primary" href="${D.pages[0]?'#/page/'+D.pages[0].id:'#/federation'}">${t('about')}</a><a class="btn" href="#/news">${t('latest')}</a><a class="btn" href="#/championships">${t('championships')}</a></div>
    ${next[0]?`<div class="mt"><div class="muted" style="margin-top:26px">${t('nextChamp')}: <b style="color:var(--text)">${esc(L(next[0],'title'))}</b></div><div class="cd" id="cd"></div></div>`:''}</div></section>
    <div class="container"><div class="stats">
      ${[[D.players.length,'sPlayers','#/players'],[D.clubs.length,'sClubs','#/clubs'],[D.coaches.length,'sCoaches','#/coaches'],[D.referees.length,'sRefs','#/referees'],[D.championships.length,'sChamps','#/championships'],[govs.size,'sGovs','#/clubs']].map(([n,k,h])=>`<a class="stat" href="${h}"><b data-count="${n}">0</b><span>${t(k)}</span></a>`).join('')}
    </div></div>
    ${D.news.length?page(head(t('latest'),'','#/news')+`<div class="grid3">${D.news.slice(0,6).map(newsCard).join('')}</div>`):''}
    ${next.length?page(head(t('upcoming'),'','#/championships')+`<div class="grid3">${next.slice(0,3).map(champCard).join('')}</div>`):''}
    ${pres?page(`<div class="pres"><div class="av" style="${bg(pres.photo)}"></div><div><h2 style="margin-bottom:6px">${t('pres')}</h2><div class="muted">${esc(pres.name)} — ${esc(pres.role)}</div><p class="prose mt" style="white-space:pre-line">${esc(pres.message)}</p><a class="btn sm mt" href="#/person/${pres.id}">${t('read')}</a></div></div>`):''}
    ${nat.length?page(head(t('national'),'','#/national')+`<div class="players">${nat.slice(0,4).map(playerCard).join('')}</div>`):''}
    ${lastRes?page(head(t('achv'),L(lastRes,'title'),`#/championships/${lastRes.id}`)+medalTable(tally(parseResults(lastRes.results),r=>r.club),'النادي')):''}
    ${ann.length?page(head(t('announcements'),'','#/announcements')+`<div style="display:grid;gap:12px">${ann.map(annHTML).join('')}</div>`):''}
    ${D.albums.length?page(head(t('albums'),'','#/media')+`<div class="grid3">${D.albums.slice(0,3).map(albumCard).join('')}</div>`):''}
    ${D.media.length?page(head(t('gallery'))+gallery(D.media.slice(0,9),false)):''}
    ${D.partners.length?page(head(t('partners'))+`<div class="partners">${D.partners.map(p=>`<a href="${esc(p.url||'#')}" target="_blank" rel="noopener" title="${esc(p.name)}"><img src="${esc(imgSrc(p.logo))}" alt="${esc(p.name)}"></a>`).join('')}</div>`):''}`;
};
function countdown(c){
  const el=$('#cd'); if(!el||!c) return;
  const tick=()=>{ const d=new Date(c.date)-new Date(); if(d<0||!document.body.contains(el)) return; const x=[Math.floor(d/864e5),Math.floor(d/36e5)%24,Math.floor(d/6e4)%60,Math.floor(d/1e3)%60];
    el.innerHTML=x.map((v,i)=>`<div><b>${v}</b><span>${t(['days','hours','mins','secs'][i])}</span></div>`).join(''); setTimeout(tick,1000); };
  tick();
}
const annHTML = a => { const d=a.date?new Date(a.date):null; return `<div class="ann"><div class="dt">${d?`<b>${d.getDate()}</b><small class="muted">${d.toLocaleDateString(LANG==='en'?'en':'ar-IQ',{month:'short'})}</small>`:'📢'}</div><div style="flex:1">${a.type?`<span class="pill">${esc(a.type)}</span> `:''}<h3 style="display:inline">${esc(a.title)}</h3><div class="prose" style="font-size:.95rem;margin-top:6px">${md(a.body)}</div>${a.link?`<a class="btn sm" href="${esc(a.link)}" target="_blank">فتح الرابط</a>`:''}</div></div>`; };
const albumCard = a => `<a class="ncard" href="#/album/${a.id}"><div class="im" style="${bg(a.images?.[0])}"></div><div class="bd"><h3>${esc(a.title)}</h3><div class="meta">📷 ${(a.images||[]).length} · ${fmtDate(a.date)}</div></div></a>`;

R['news'] = () => {
  const cats=[...new Set(D.news.map(n=>n.category).filter(Boolean))];
  setTimeout(()=>filterChips('#nc','#nl',D.news,'category',newsCard,'grid3'));
  return page(crumb(['',t('news')])+head(t('news'))+`<div class="tabs" id="nc"><span class="chip on" data-v="">${t('all')}</span>${cats.map(c=>`<span class="chip" data-v="${esc(c)}">${esc(c)}</span>`).join('')}</div><div id="nl"></div>`);
};
function filterChips(chips,list,arr,key,card,cls){
  const draw=v=>{ const l=arr.filter(x=>!v||x[key]===v); $(list).innerHTML=l.length?`<div class="${cls}">${l.map(card).join('')}</div>`:empty(); reveal(); };
  document.querySelectorAll(chips+' .chip').forEach(c=>c.onclick=()=>{ document.querySelectorAll(chips+' .chip').forEach(x=>x.classList.remove('on')); c.classList.add('on'); draw(c.dataset.v); });
  draw('');
}
R['news/'] = id => {
  const n=D.news.find(x=>x.id===id); if(!n) return notFound();
  setMeta(L(n,'title'),n.summary,imgSrc(n.cover));
  return page(`<article class="article">${crumb(['#/news',t('news')],['',L(n,'title')])}${n.category?`<span class="pill">${esc(n.category)}</span>`:''}<h1 style="font-size:clamp(1.6rem,4vw,2.4rem);line-height:1.4;margin-top:8px">${esc(L(n,'title'))}</h1><div class="meta">${fmtDate(n.date)}</div>
  ${n.cover?`<img class="cover" src="${esc(imgSrc(n.cover))}" alt="">`:''}${n.summary?`<p class="muted" style="font-size:1.15rem;margin:12px 0">${esc(n.summary)}</p>`:''}<div class="prose">${md(L(n,'body'))}</div>${videoHTML(n.video)}${n.gallery?.length?`<h3 class="mt">${t('gallery')}</h3>`+galleryHTML(n.gallery):''}${shareBar(L(n,'title'))}
  ${D.news.filter(x=>x.id!==id).length?`<h3 class="mt" style="margin-bottom:14px">أخبار أخرى</h3><div class="grid3">${D.news.filter(x=>x.id!==id).slice(0,3).map(newsCard).join('')}</div>`:''}</article>`);
};
R['announcements'] = () => page(crumb(['',t('announcements')])+head(t('announcements'))+(D.announcements.length?`<div style="display:grid;gap:12px">${D.announcements.map(annHTML).join('')}</div>`:empty()));
R['championships'] = () => {
  const up=D.championships.filter(c=>c.status!=='منتهية'&&(!c.date||new Date(c.endDate||c.date)>=today())).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const past=D.championships.filter(c=>!up.includes(c));
  return page(crumb(['',t('championships')])+head(t('upcoming'))+(up.length?`<div class="grid3">${up.map(champCard).join('')}</div>`:empty('لا توجد بطولات قادمة حالياً'))+`<div class="mt" style="margin-top:50px">${head(t('past'),'','#/results')}</div>`+(past.length?`<div class="grid3">${past.map(champCard).join('')}</div>`:empty()));
};
R['championships/'] = id => {
  const c=D.championships.find(x=>x.id===id); if(!c) return notFound();
  setMeta(L(c,'title'),c.location,imgSrc(c.poster));
  const res=parseResults(c.results);
  const byCat={}; res.forEach(r=>(byCat[r.cat||'—']=byCat[r.cat||'—']||[]).push(r));
  return page(crumb(['#/championships',t('championships')],['',L(c,'title')])+`<div class="profile"><div>${c.poster?`<img src="${esc(imgSrc(c.poster))}" style="border-radius:var(--radius);width:100%" alt="">`:`<div class="ph" style="${bg('')}"></div>`}</div><div>
  <div style="display:flex;gap:6px">${c.status?`<span class="pill gold">${esc(c.status)}</span>`:''}${c.level?`<span class="pill">${esc(c.level)}</span>`:''}</div><h1 style="font-size:2rem;margin:8px 0">${esc(L(c,'title'))}</h1>
  <div class="kv">${[['📅 التاريخ',fmtDate(c.date)+(c.endDate?' — '+fmtDate(c.endDate):'')],['📍 المكان',[c.location,c.governorate].filter(Boolean).join('، ')],['⏳ آخر موعد للتسجيل',fmtDate(c.deadline)],['🏅 عدد الفائزين',res.length||'']].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div>
  ${(c.categories||[]).length?`<h3>الفئات</h3><div class="socials">${c.categories.map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div>`:''}
  ${c.regLink&&c.status!=='منتهية'?`<a class="btn primary mt" href="${esc(c.regLink)}" target="_blank">التسجيل في البطولة</a>`:''}
  <div class="prose mt">${md(L(c,'body'))}</div>${shareBar(L(c,'title'))}</div></div>
  ${res.length?`<div class="mt" style="margin-top:40px">${head('النتائج')}${Object.entries(byCat).map(([cat,rows])=>`<h3 style="margin:18px 0 8px">${esc(cat)}</h3><div class="tblw"><table class="tbl"><tbody>${rows.sort((a,b)=>['gold','silver','bronze'].indexOf(a.medal)-['gold','silver','bronze'].indexOf(b.medal)).map(r=>`<tr><td style="width:50px;font-size:1.4rem">${MEDAL[r.medal]}</td><td>${playerLink(r.name)}</td><td class="muted">${esc(r.club)}</td></tr>`).join('')}</tbody></table></div>`).join('')}
  <div style="margin-top:30px">${head(t('medalTable')+' — الأندية')}${medalTable(tally(res,r=>r.club),'النادي')}</div></div>`:''}
  ${videoHTML(c.video)}${c.gallery?.length?`<div class="mt">${head(t('gallery'))}${galleryHTML(c.gallery)}</div>`:''}`);
};
R['results'] = () => {
  const years=[...new Set(D.championships.map(c=>c.date&&new Date(c.date).getFullYear()).filter(Boolean))].sort((a,b)=>b-a);
  setTimeout(()=>{ const draw=()=>{ const y=$('#ry').value, tab=document.querySelector('#rt .chip.on').dataset.v, rows=allResults(y);
    const govOf=n=>{ const p=D.players.find(x=>norm(x.name)===norm(n)); return p?.governorate; };
    const clubGov=c=>D.clubs.find(x=>norm(x.name)===norm(c))?.governorate;
    $('#rb').innerHTML= tab==='players'?medalTable(tally(rows,r=>r.name),'اللاعب',r=>playerLink(r.name)) : tab==='clubs'?medalTable(tally(rows,r=>r.club),'النادي',r=>{const c=D.clubs.find(x=>norm(x.name)===r.name);return c?`<a href="#/clubs/${c.id}" style="color:var(--gold)">${esc(r.name)}</a>`:esc(r.name)}) : medalTable(tally(rows,r=>govOf(r.name)||clubGov(r.club)),'المحافظة'); };
    $('#ry').onchange=draw; document.querySelectorAll('#rt .chip').forEach(c=>c.onclick=()=>{document.querySelectorAll('#rt .chip').forEach(x=>x.classList.remove('on'));c.classList.add('on');draw()}); draw(); });
  return page(crumb(['',t('results')])+head(t('results'),'التصنيف محسوب تلقائياً من نتائج البطولات المسجلة')+`<div class="chips"><div class="tabs" id="rt" style="margin:0"><span class="chip on" data-v="players">اللاعبون</span><span class="chip" data-v="clubs">الأندية</span><span class="chip" data-v="govs">المحافظات</span></div><select id="ry" class="search" style="max-width:160px"><option value="">كل السنوات</option>${years.map(y=>`<option>${y}</option>`).join('')}</select></div><div id="rb"></div>`);
};
R['national'] = () => {
  const nat=D.players.filter(p=>p.national), staff=D.coaches.filter(c=>c.national);
  const ach=allResults().filter(r=>nat.some(p=>norm(p.name)===norm(r.name))&&/عربية|آسيوية|دولية|عالمية/.test(r.champ.level||''));
  return page(crumb(['',t('national')])+`<div style="text-align:center;margin-bottom:30px"><div style="font-size:3rem">🇮🇶</div><h1>${t('national')}</h1><p class="muted">${esc(S().nationalIntro||'المنتخب الوطني العراقي للجيوتايدو')}</p></div>`
   +head('اللاعبون')+(nat.length?`<div class="players">${nat.map(playerCard).join('')}</div>`:empty('لم يُعلن عن تشكيلة المنتخب بعد'))
   +(staff.length?`<div style="margin-top:40px">${head('الكادر الفني')}<div class="grid4">${staff.map(c=>personCard(c,`#/coaches`)).join('')}</div></div>`:'')
   +(ach.length?`<div style="margin-top:40px">${head('الإنجازات الدولية')}<div class="tblw"><table class="tbl"><tbody>${ach.map(r=>`<tr><td>${MEDAL[r.medal]}</td><td>${playerLink(r.name)}</td><td>${esc(L(r.champ,'title'))}</td><td class="muted">${esc(r.cat)}</td></tr>`).join('')}</tbody></table></div></div>`:''));
};
R['players'] = () => {
  const opts=k=>[...new Set(D.players.map(p=>p[k]).filter(Boolean))].map(v=>`<option>${esc(v)}</option>`).join('');
  setTimeout(()=>{ const draw=()=>{ const q=$('#pq').value.trim().toLowerCase(), f={club:$('#fc').value,governorate:$('#fg').value,beltColor:$('#fb').value,weight:$('#fw').value};
    const l=D.players.filter(p=>(!q||[p.name,p.nameEn,p.club,p.memberId].join(' ').toLowerCase().includes(q))&&Object.entries(f).every(([k,v])=>!v||p[k]===v));
    $('#pl').innerHTML=l.length?`<div class="players">${l.map(playerCard).join('')}</div>`:empty('لا يوجد لاعبون مطابقون'); reveal(); };
    document.querySelectorAll('#pf input,#pf select').forEach(e=>e.oninput=draw); draw(); });
  return page(crumb(['',t('players')])+head(t('players'),`${D.players.length} لاعب مسجل`)+`<div class="chips" id="pf"><input class="search" id="pq" placeholder="ابحث بالاسم أو رقم العضوية..."><select class="search" id="fc" style="max-width:180px"><option value="">كل الأندية</option>${opts('club')}</select><select class="search" id="fg" style="max-width:160px"><option value="">كل المحافظات</option>${opts('governorate')}</select><select class="search" id="fb" style="max-width:150px"><option value="">كل الأحزمة</option>${opts('beltColor')}</select><select class="search" id="fw" style="max-width:150px"><option value="">كل الأوزان</option>${opts('weight')}</select></div><div id="pl"></div>`);
};
R['players/'] = id => {
  const p=D.players.find(x=>x.id===id); if(!p) return notFound();
  setMeta(p.name,`${p.beltColor||''} ${p.club||''}`,imgSrc(p.photo));
  const m=playerMedals(p);
  return page(crumb(['#/players',t('players')],['',p.name])+`<div class="profile"><div><div class="ph" style="${bg(p.photo)}"><div class="belt" style="background:${beltBg(p)};height:16px"></div></div><a class="btn mt" style="width:100%;justify-content:center" href="#/card/${p.id}">🪪 بطاقة العضوية</a></div><div>
  ${p.national?'<span class="pill gold">🇮🇶 المنتخب الوطني</span>':''}<h1 style="font-size:2.2rem;margin:6px 0 0">${esc(p.name)}</h1>${p.nameEn?`<div class="muted" dir="ltr" style="text-align:start">${esc(p.nameEn)}</div>`:''}
  <div class="belt-pill" style="margin:12px 0;font-size:1rem"><i style="background:${beltBg(p)};width:40px;height:14px"></i>${esc(p.beltColor||'')} ${p.beltRank?'— '+esc(p.beltRank):''}</div>
  <div class="kv">${[['رقم العضوية',p.memberId],['النادي',p.club],['المدرب',p.coach],['المحافظة',p.governorate],['الفئة الوزنية',p.weight],['الفئة العمرية',p.age]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div>
  ${m.total?`<div class="medals" style="font-size:1.3rem;margin:10px 0">${medalsHTML(m)}</div>`:''}
  ${p.bio?`<p class="prose" style="white-space:pre-line">${esc(p.bio)}</p>`:''}
  ${(p.skills||[]).length?`<h3 class="mt">المهارات</h3><div class="socials">${p.skills.map(s=>`<span class="pill">${esc(s)}</span>`).join('')}</div>`:''}
  ${(p.championships||[]).length||m.rows.length?`<h3 class="mt">البطولات والإنجازات</h3><ul class="list">${m.rows.map(r=>`<li>${MEDAL[r.medal]} <a href="#/championships/${r.champ.id}">${esc(L(r.champ,'title'))}</a> ${r.cat?'— '+esc(r.cat):''}</li>`).join('')}${(p.championships||[]).map(c=>`<li>🏅 ${esc(c)}</li>`).join('')}</ul>`:''}
  <div class="socials mt">${socialLinks(p.social)}</div>${shareBar(p.name)}</div></div>`);
};
R['card/'] = id => {
  const p=D.players.find(x=>x.id===id); if(!p) return notFound(); const s=S();
  setTimeout(()=>{ const box=$('#qr'); const url=location.href.split('#')[0]+'#/verify/'+encodeURIComponent(p.memberId||p.id);
    const q=qrcode(0,'M'); q.addData(url); q.make(); box.innerHTML=q.createImgTag(5,2); });
  return page(crumb(['#/players/'+p.id,p.name],['','بطاقة العضوية'])+`<div class="printable"><div class="idcard"><div class="top"><img src="${esc(s.logo||'assets/img/logo-256.png')}" alt=""><div><b>${esc(s.orgAr||'')}</b><small>${esc((s.orgEn||'').toUpperCase())}</small></div><span style="margin-inline-start:auto;font-size:.7rem;opacity:.7">بطاقة عضوية</span></div>
  <div class="mid"><div class="ph" style="${bg(p.photo)}"></div><div><h3>${esc(p.name)}</h3>${p.nameEn?`<div dir="ltr" style="text-align:start">${esc(p.nameEn)}</div>`:''}<div>🆔 <b>${esc(p.memberId||p.id)}</b></div><div>🏟️ ${esc(p.club||'—')}</div><div>🥋 ${esc(p.beltColor||'')} ${esc(p.beltRank||'')}</div><div>📅 صالحة حتى: ${p.membershipExpiry?fmtDate(p.membershipExpiry):'—'}</div></div><div class="qr" id="qr"></div></div><div class="bot"></div></div></div>
  <div class="btns mt"><button class="btn primary" onclick="print()">🖨️ طباعة / حفظ PDF</button><a class="btn" href="#/verify/${encodeURIComponent(p.memberId||p.id)}">صفحة التحقق</a></div><p class="muted" style="text-align:center;font-size:.85rem;margin-top:10px">رمز QR يفتح صفحة تحقق عامة لا تعرض أي بيانات خاصة.</p>`);
};
R['verify'] = () => page(`<div class="verify"><div style="font-size:3rem">🪪</div><h1>${t('vMember')}</h1><p class="muted">أدخل رقم العضوية أو امسح رمز QR الموجود على البطاقة</p><form class="form mt" style="margin:20px auto" onsubmit="location.hash='#/verify/'+encodeURIComponent(this.q.value.trim());return false"><input name="q" placeholder="مثال: IJF-2026-0001" required dir="ltr"><button class="btn primary" style="justify-content:center">تحقق</button></form></div>`);
R['verify/'] = id => {
  const p=D.players.find(x=>x.memberId===id||x.id===id);
  const valid=p&&(p.status||'فعّالة')==='فعّالة'&&(!p.membershipExpiry||new Date(p.membershipExpiry)>=today());
  return page(`<div class="verify"><h1>${t('vMember')}</h1>${p?`<div class="vres ${valid?'ok':'bad'}"><div style="display:flex;gap:16px;align-items:center"><div class="person" style="padding:0;border:0;background:none"><div class="av" style="${bg(p.photo)};width:90px;height:90px;margin:0"></div></div><div><h2>${esc(p.name)}</h2><div class="muted">${esc(p.memberId||'')}</div><div style="font-size:1.2rem;margin-top:6px">${valid?'✅ عضوية سارية':'⚠️ العضوية غير سارية'}</div></div></div>
  <div class="kv">${[['النادي',p.club],['الحزام',[p.beltColor,p.beltRank].filter(Boolean).join(' ')],['الحالة',p.status||'فعّالة'],['تنتهي في',fmtDate(p.membershipExpiry)]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div></div>`:`<div class="vres bad">❌ لا توجد عضوية بهذا الرقم: <b dir="ltr">${esc(id)}</b></div>`}<a class="btn mt" href="#/verify">تحقق من رقم آخر</a></div>`);
};
R['cert'] = () => page(`<div class="verify"><div style="font-size:3rem">🎓</div><h1>${t('vCert')}</h1><p class="muted">أدخل رقم الشهادة للتأكد من أنها صادرة رسمياً عن الاتحاد</p><form class="form" style="margin:20px auto" onsubmit="location.hash='#/cert/'+encodeURIComponent(this.q.value.trim());return false"><input name="q" placeholder="رقم الشهادة" required dir="ltr"><button class="btn primary" style="justify-content:center">تحقق</button></form></div>`);
R['cert/'] = no => {
  const c=D.certificates.find(x=>norm(x.number).toLowerCase()===norm(no).toLowerCase());
  const ok=c&&(c.status||'صالحة')==='صالحة'&&(!c.expiry||new Date(c.expiry)>=today());
  return page(`<div class="verify"><h1>${t('vCert')}</h1>${c?`<div class="vres ${ok?'ok':'bad'}"><div style="font-size:1.3rem">${ok?'✅ شهادة صحيحة وسارية':'⚠️ الشهادة '+esc(c.status||'منتهية')}</div><div class="kv">${[['رقم الشهادة',c.number],['حامل الشهادة',c.holder],['النوع',c.type],['التفاصيل',c.detail],['الجهة المصدرة',S().orgAr],['تاريخ الإصدار',fmtDate(c.issueDate)],['تاريخ الانتهاء',fmtDate(c.expiry)]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div></div>`:`<div class="vres bad">❌ لا توجد شهادة مسجلة بهذا الرقم. قد تكون الشهادة غير صادرة عن الاتحاد.</div>`}<a class="btn mt" href="#/cert">تحقق من شهادة أخرى</a></div>`);
};
R['clubs'] = () => page(crumb(['',t('clubs')])+head(t('clubs'),`${D.clubs.length} نادٍ`)+(D.clubs.length?`<div class="grid4">${D.clubs.map(c=>`<a class="person" href="#/clubs/${c.id}"><div class="av" style="${bg(c.logo)};border-radius:20px;background-size:contain;background-repeat:no-repeat"></div><h4>${esc(c.name)}</h4><p>${esc(c.governorate||'')}</p><p>👥 ${D.players.filter(p=>norm(p.club)===norm(c.name)).length} لاعب</p>${statusPill(c.status)}</a>`).join('')}</div>`:empty()));
R['clubs/'] = id => {
  const c=D.clubs.find(x=>x.id===id); if(!c) return notFound();
  const pl=D.players.filter(p=>norm(p.club)===norm(c.name)), rows=allResults().filter(r=>norm(r.club)===norm(c.name));
  const m={gold:rows.filter(r=>r.medal==='gold').length,silver:rows.filter(r=>r.medal==='silver').length,bronze:rows.filter(r=>r.medal==='bronze').length};
  return page(crumb(['#/clubs',t('clubs')],['',c.name])+`<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">${c.logo?`<img src="${esc(imgSrc(c.logo))}" style="width:120px;height:120px;object-fit:contain" alt="">`:''}<div><h1>${esc(c.name)}</h1>${statusPill(c.status)}<div class="medals mt" style="font-size:1.2rem">${medalsHTML(m)}</div></div></div>
  <div class="kv">${[['المحافظة',c.governorate],['العنوان',c.address],['المدرب الرئيسي',c.coach],['الهاتف',c.phone],['عدد اللاعبين',pl.length]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div>
  ${c.desc?`<p class="prose" style="white-space:pre-line">${esc(c.desc)}</p>`:''}<div class="socials">${socialLinks(c.social)}</div>
  ${pl.length?`<div class="mt" style="margin-top:30px">${head('لاعبو النادي')}<div class="players">${pl.map(playerCard).join('')}</div></div>`:''}${c.photos?.length?`<div style="margin-top:30px">${head(t('gallery'))}${galleryHTML(c.photos)}</div>`:''}`);
};
const peopleList = (k,extra) => () => page(crumb(['',t(k)])+head(t(k))+(D[k].length?`<div class="grid4">${D[k].map(p=>`<div class="person" data-pop="${k}:${p.id}"><div class="av" style="${bg(p.photo)}"></div><h4>${esc(p.name)}</h4><p>${esc(extra(p))}</p>${statusPill(p.status)}</div>`).join('')}</div>`:empty()));
R['coaches'] = peopleList('coaches',p=>[p.rank,p.club].filter(Boolean).join(' · '));
R['referees'] = peopleList('referees',p=>[p.level,p.category].filter(Boolean).join(' · '));
function personPop(k,id){
  const p=D[k].find(x=>x.id===id); if(!p) return;
  const rows = k==='coaches'?[['النادي',p.club],['الدرجة',p.rank],['سنوات الخبرة',p.years],['المحافظة',p.governorate],['الاعتماد',p.status]]:[['الفئة',p.category],['المستوى',p.level],['تاريخ الاعتماد',fmtDate(p.certDate)],['المحافظة',p.governorate],['الاعتماد',p.status]];
  const lists = k==='coaches'?[['المؤهلات',p.quals]]:[['الدورات',p.courses],['البطولات',p.tournaments]];
  openModal(`<div class="pgrid"><div class="ph" style="${bg(p.photo)}"></div><div class="body"><h2>${esc(p.name)}</h2><div class="kv">${rows.filter(x=>x[1]).map(([a,b])=>`<div><small>${a}</small>${esc(b)}</div>`).join('')}</div>${lists.filter(x=>x[1]?.length).map(([a,b])=>`<h4>${a}</h4><ul class="list">${b.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</div></div>`);
}
R['federation'] = () => {
  const groups=[...new Set(COLS.board.fields.find(f=>f[0]==='group')[4])];
  const pres=D.board.filter(b=>b.group==='رئاسة الاتحاد');
  return page(crumb(['',t('org')])+head(t('org'))+(D.board.length?`<div class="org">${groups.map(g=>{const l=D.board.filter(b=>(b.group||'الهيئة الإدارية')===g); return l.length?`<h3>${esc(g)}</h3><div class="grid4">${l.map(b=>personCard(b,`#/person/${b.id}`)).join('')}</div>`:''}).join('')}</div>`:empty('تُضاف أسماء الهيئة الإدارية واللجان من لوحة الإدارة بعد اعتمادها رسمياً')));
};
R['person/'] = id => { const b=D.board.find(x=>x.id===id); if(!b) return notFound(); return page(crumb(['#/federation',t('org')],['',b.name])+`<div class="pres" style="align-items:start"><div class="av" style="${bg(b.photo)}"></div><div><h1>${esc(b.name)}</h1><div class="pill gold">${esc(b.role)}</div> <span class="muted">${esc(b.group||'')}</span>${b.message?`<blockquote class="prose mt" style="border-inline-start:4px solid var(--gold);padding-inline-start:16px;white-space:pre-line">${esc(b.message)}</blockquote>`:''}<div class="prose mt">${md(b.bio)}</div>${b.email?`<a class="btn sm" href="mailto:${esc(b.email)}">✉️ ${esc(b.email)}</a>`:''}</div></div>`); };
R['page/'] = id => { const p=D.pages.find(x=>x.id===id); if(!p) return notFound(); setMeta(L(p,'title')); return page(`<article class="article">${crumb(['',p.group||''],['',L(p,'title')])}<h1 style="font-size:clamp(1.8rem,4vw,2.6rem)">${esc(L(p,'title'))}</h1>${p.cover?`<img class="cover" src="${esc(imgSrc(p.cover))}" alt="">`:''}<div class="prose">${md(L(p,'body'))||'<p class="muted">المحتوى قيد الإعداد ويخضع لاعتماد اللجنة المختصة.</p>'}</div>${galleryHTML(p.images)}</article>`); };
R['documents'] = () => {
  const cats=[...new Set(D.documents.map(d=>d.category).filter(Boolean))];
  const card=d=>`<div class="doc"><div class="ic">📄</div><div><b>${esc(d.title)}</b><div class="meta">${esc(d.category||'')} · ${fmtDate(d.date)}</div>${d.desc?`<div class="muted" style="font-size:.88rem">${esc(d.desc)}</div>`:''}</div>${d.file?`<a class="btn sm primary" href="${esc(d.file)}" target="_blank" download>تحميل</a>`:''}</div>`;
  setTimeout(()=>filterChips('#dc','#dl',D.documents,'category',card,'grid-docs'));
  return page(crumb(['',t('documents')])+head(t('documents'))+`<div class="tabs" id="dc"><span class="chip on" data-v="">${t('all')}</span>${cats.map(c=>`<span class="chip" data-v="${esc(c)}">${esc(c)}</span>`).join('')}</div><div id="dl"></div><style>.grid-docs{display:grid;gap:10px}</style>`);
};
R['media'] = () => page(crumb(['',t('media')])+head(t('albums'))+(D.albums.length?`<div class="grid3">${D.albums.map(albumCard).join('')}</div>`:empty())+(D.site.sections||[]).map(s=>{const l=D.media.filter(m=>m.section===s.id);return l.length?`<div style="margin-top:50px">${head(s.title,s.desc,'#/s/'+s.id)}${gallery(l.slice(0,6),false)}</div>`:''}).join(''));
R['album/'] = id => { const a=D.albums.find(x=>x.id===id); if(!a) return notFound(); return page(crumb(['#/media',t('albums')],['',a.title])+head(a.title,fmtDate(a.date))+(a.desc?`<p class="prose">${esc(a.desc)}</p>`:'')+galleryHTML(a.images)+shareBar(a.title)); };
R['s/'] = id => { const sec=(D.site.sections||[]).find(x=>x.id===id); if(!sec) return notFound(); return page(crumb(['#/media',t('media')],['',sec.title])+head(sec.title,sec.desc)+gallery(D.media.filter(m=>m.section===sec.id),true)); };
R['contact'] = () => {
  const s=S(), c=s.contact||{};
  return page(crumb(['',t('contact')])+head(t('contact'))+`<div class="profile" style="grid-template-columns:1fr 1fr"><div>
  <form class="form" id="cf" onsubmit="return sendContact(event)"><input name="name" placeholder="الاسم الكامل" required><input name="email" type="email" placeholder="البريد الإلكتروني" required dir="ltr"><input name="phone" placeholder="رقم الهاتف" dir="ltr"><input name="subject" placeholder="الموضوع" required><textarea name="message" placeholder="رسالتك" required></textarea><input name="_gotcha" style="display:none" tabindex="-1" autocomplete="off"><button class="btn primary" style="justify-content:center">${t('send')}</button><p id="cfm" class="muted"></p></form></div>
  <div><div class="kv" style="grid-template-columns:1fr">${[['📞 الهاتف',c.phone],['💬 واتساب',c.whatsapp],['✉️ البريد الرسمي',c.email],['📍 العنوان',c.address]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small><span dir="auto">${esc(v)}</span></div>`).join('')}</div><div class="socials">${socialLinks(s.social)}</div>
  ${s.mapEmbed?`<iframe src="${esc(s.mapEmbed)}" style="width:100%;height:300px;border:0;border-radius:var(--radius);margin-top:16px" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`:''}</div></div>`);
};
async function sendContact(e){
  e.preventDefault(); const f=e.target, s=S(), msg=$('#cfm'); if(f._gotcha.value) return false;
  const data=Object.fromEntries(new FormData(f)); delete data._gotcha;
  if(SB().url&&SB().key){ msg.textContent='جارِ الإرسال...'; try{ await sbInsert('contact_messages',data); msg.textContent='✅ تم إرسال رسالتك، سنرد عليك قريباً.'; f.reset(); }catch{ msg.textContent='تعذر الإرسال، حاول عبر واتساب.'; } }
  else if(s.formEndpoint){
    msg.textContent='جارِ الإرسال...';
    try{ const r=await fetch(s.formEndpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(data)}); if(!r.ok) throw 0; msg.textContent='✅ تم إرسال رسالتك، سنرد عليك قريباً.'; f.reset(); }
    catch{ msg.textContent='تعذر الإرسال، حاول عبر واتساب أو البريد.'; }
  } else {
    const body=`الاسم: ${data.name}\nالبريد: ${data.email}\nالهاتف: ${data.phone}\n\n${data.message}`;
    const wa=(s.contact?.whatsapp||'').replace(/\D/g,'');
    if(wa) open(`https://wa.me/${wa}?text=${encodeURIComponent(data.subject+'\n'+body)}`,'_blank');
    else if(s.contact?.email) location.href=`mailto:${s.contact.email}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
    else msg.textContent='لم تُضبط وسيلة استقبال الرسائل بعد.';
  }
  return false;
}
R['search'] = () => {
  setTimeout(()=>{ const i=$('#sq'); i.focus(); i.oninput=()=>{ const q=i.value.trim().toLowerCase(); if(q.length<2){ $('#sr').innerHTML=''; return; }
    const hit=(o,ks)=>ks.some(k=>String(o[k]||'').toLowerCase().includes(q));
    const groups=[['news','الأخبار',D.news.filter(x=>hit(x,['title','summary','body'])),x=>[`#/news/${x.id}`,x.title]],['championships','البطولات',D.championships.filter(x=>hit(x,['title','location','results'])),x=>[`#/championships/${x.id}`,x.title]],
      ['players','اللاعبون',D.players.filter(x=>hit(x,['name','nameEn','club','memberId'])),x=>[`#/players/${x.id}`,x.name+' — '+(x.club||'')]],['clubs','الأندية',D.clubs.filter(x=>hit(x,['name','governorate'])),x=>[`#/clubs/${x.id}`,x.name]],
      ['pages','الصفحات',D.pages.filter(x=>hit(x,['title','body'])),x=>[`#/page/${x.id}`,x.title]],['documents','الوثائق',D.documents.filter(x=>hit(x,['title','desc'])),x=>[x.file||'#/documents',x.title]],
      ['board','الهيكل التنظيمي',D.board.filter(x=>hit(x,['name','role'])),x=>[`#/person/${x.id}`,x.name+' — '+x.role]]];
    $('#sr').innerHTML=groups.filter(g=>g[2].length).map(([,l,a,f])=>`<h3 class="mt">${l}</h3><ul class="list">${a.slice(0,8).map(x=>{const [h,tx]=f(x);return `<li><a href="${esc(h)}">${esc(tx)}</a></li>`}).join('')}</ul>`).join('')||empty('لا توجد نتائج'); }; });
  return page(head(t('search'))+`<input id="sq" class="search" style="max-width:none;width:100%;font-size:1.1rem;padding:16px 22px" placeholder="ابحث في الأخبار، البطولات، اللاعبين، الأندية..."><div id="sr"></div>`);
};

/* ---------- التسجيل الأونلاين (Supabase) ---------- */
const SB = () => ({url:(S().supabaseUrl||'').replace(/\/$/,''), key:S().supabaseAnonKey||''});
async function sbInsert(table,row){ const {url,key}=SB(); const r=await fetch(`${url}/rest/v1/${table}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(row)}); if(!r.ok) throw new Error((await r.text()).slice(0,200)); }
async function sbUpload(path,file){ const {url,key}=SB(); const r=await fetch(`${url}/storage/v1/object/applications/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':file.type||'application/octet-stream'},body:file}); if(!r.ok) throw new Error('تعذر رفع الملف'); return path; }
R['register'] = () => {
  const on=SB().url&&SB().key, clubs=D.clubs.map(c=>`<option value="${esc(c.name)}">`).join('');
  if(!on) return page(head('التسجيل الأونلاين')+empty('التسجيل الأونلاين غير مفعّل بعد.'));
  return page(crumb(['','التسجيل'])+head('التسجيل الأونلاين','يُراجع الطلب من إدارة الاتحاد، وبعد الموافقة يحصل اللاعب على رقم عضوية وبطاقة رقمية')+`
  <form class="form" style="max-width:760px" onsubmit="return submitApp(event)">
   <div class="kv" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin:0">
    <label>نوع الطلب<select name="kind" required><option value="player">تسجيل لاعب جديد</option><option value="renewal">تجديد عضوية لاعب</option><option value="coach">تسجيل مدرب</option><option value="referee">تسجيل حكم</option><option value="club">تسجيل نادٍ / أكاديمية</option></select></label>
    <label>الاسم الكامل (عربي) *<input name="full_name" required></label>
    <label>الاسم بالإنجليزي<input name="full_name_en" dir="ltr"></label>
    <label>تاريخ الميلاد<input name="dob" type="date"></label>
    <label>الجنس<select name="gender"><option value="">—</option><option>ذكر</option><option>أنثى</option></select></label>
    <label>المحافظة<select name="governorate"><option value="">—</option>${GOVS.map(g=>`<option>${g}</option>`).join('')}</select></label>
    <label>رقم الهاتف *<input name="phone" required dir="ltr"></label>
    <label>البريد الإلكتروني<input name="email" type="email" dir="ltr"></label>
    <label>النادي<input name="club_name" list="clubsdl"><datalist id="clubsdl">${clubs}</datalist></label>
    <label>لون الحزام<select name="belt_color"><option value="">—</option>${Object.keys(BELTS).map(b=>`<option>${b}</option>`).join('')}</select></label>
    <label>مرتبة الحزام<input name="belt_rank" placeholder="مثال: كيو 3"></label>
    <label>الفئة الوزنية<input name="weight"></label>
   </div>
   <label>صورة شخصية واضحة *<input type="file" name="photo" accept="image/*" required></label>
   <label>المستمسكات (هوية، شهادة حزام...)<input type="file" name="docs" multiple accept="image/*,.pdf"></label>
   <label>ملاحظات<textarea name="notes"></textarea></label>
   <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" required style="width:auto"> أقر بصحة المعلومات وأوافق على استخدامها لأغراض العضوية في الاتحاد</label>
   <input name="_hp" style="display:none" tabindex="-1" autocomplete="off">
   <button class="btn primary" style="justify-content:center">إرسال الطلب</button><p id="regMsg" class="muted"></p>
  </form>`);
};
async function submitApp(e){
  e.preventDefault(); const f=e.target, m=$('#regMsg'), b=f.querySelector('button'); if(f._hp.value) return false;
  const fd=new FormData(f), photo=fd.get('photo'), docs=fd.getAll('docs').filter(x=>x.size);
  if(photo.size>8e6) { m.textContent='الصورة أكبر من 8MB'; return false; }
  b.disabled=true; m.textContent='جارِ الإرسال...';
  try{
    const id=crypto.randomUUID(), ext=x=>(x.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'');
    const photo_path=await sbUpload(`${id}/photo.${ext(photo)}`,photo);
    const documents=[]; for(let i=0;i<docs.length;i++) documents.push(await sbUpload(`${id}/doc-${i}.${ext(docs[i])}`,docs[i]));
    const row={id,photo_path,documents}; ['kind','full_name','full_name_en','dob','gender','governorate','phone','email','club_name','belt_color','belt_rank','weight','notes'].forEach(k=>{ const v=(fd.get(k)||'').trim(); if(v) row[k]=v; });
    await sbInsert('applications',row);
    f.reset(); m.innerHTML=`✅ تم استلام طلبك بنجاح. رقم الطلب: <b dir="ltr">${id.slice(0,8).toUpperCase()}</b> — سيتواصل معك الاتحاد بعد المراجعة.`;
  }catch(err){ m.textContent='❌ تعذر الإرسال: '+err.message; }
  b.disabled=false; return false;
}

const notFound = () => page(empty('الصفحة غير موجودة')+`<div style="text-align:center" class="mt"><a class="btn" href="#/">${t('home')}</a></div>`);

/* ---------- معرض الوسائط العام ---------- */
function cardHTML(it){
  const sec=(D.site.sections||[]).find(x=>x.id===it.section);
  const thumb=it.thumb||ytThumb(it.url)||(it.type==='image'?it.src:'');
  return `<article class="card" data-id="${it.id}"><div class="media" style="aspect-ratio:${it.w&&it.h?`${it.w}/${it.h}`:'16/9'}">${thumb?`<img src="${esc(thumb)}" loading="lazy" alt="${esc(it.title)}">`:''}${it.type==='video'?'<div class="play"><span>▶</span></div>':''}</div>
  <div class="body">${sec?`<span class="tag">${esc(sec.title)}</span>`:''}<h3>${esc(it.title)}</h3>${it.desc?`<p>${esc(it.desc)}</p>`:''}<div class="meta"><span>${fmtDate(it.createdAt)}</span>${it.featured?'<span style="color:var(--gold)">★</span>':''}</div></div></article>`;
}
function gallery(items, withFilter){
  const id='g'+Math.random().toString(36).slice(2,7);
  setTimeout(()=>{ const box=document.getElementById(id); if(!box) return; let cat='all',q='';
    const draw=()=>{ const l=items.filter(i=>(cat==='all'||i.type===cat)&&(!q||(i.title+' '+(i.desc||'')).includes(q))); box.querySelector('.masonry').innerHTML=l.map(cardHTML).join(''); box.querySelector('.none').innerHTML=l.length?'':empty(); reveal(); };
    box.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{box.querySelectorAll('.chip').forEach(x=>x.classList.remove('on'));c.classList.add('on');cat=c.dataset.c;draw()});
    const si=box.querySelector('.search'); if(si) si.oninput=()=>{q=si.value.trim();draw()}; draw(); });
  return `<div id="${id}">${withFilter?`<div class="chips"><span class="chip on" data-c="all">${t('all')}</span><span class="chip" data-c="image">صور</span><span class="chip" data-c="video">فيديو</span><input class="search" placeholder="${t('search')}..."></div>`:''}<div class="masonry"></div><div class="none"></div></div>`;
}
function mediaView(it){
  if(it.type==='video'){ const e=ytEmbed(it.url); if(e) return `<iframe src="${e}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`; return `<video src="${esc(it.url||it.src)}" poster="${esc(it.thumb||'')}" controls playsinline preload="metadata"></video>`; }
  return `<img src="${esc(it.src)}" alt="${esc(it.title)}">`;
}

/* ---------- التوجيه ---------- */
function setMeta(title,desc,img){ document.title=`${title} | ${S().nameAr||'جيوتايدو'}`; }
function route(){
  const h=decodeURIComponent(location.hash.replace(/^#\/?/,''));
  const [base,...rest]=h.split('/'); const arg=rest.join('/');
  document.title=`${S().nameAr||'جيوتايدو'} | ${S().orgAr||''}`;
  const fn = arg ? R[base+'/'] : R[base];
  $('#app').innerHTML = fn ? fn(arg) : notFound();
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#/'+h));
  $('.nav-links').classList.remove('open');
  scrollTo(0,0); setTimeout(()=>{ reveal(); counters(); });
}
const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target) } }),{threshold:.05});
function reveal(){ document.querySelectorAll('.card:not(.in),.player:not(.in)').forEach(el=>io.observe(el)) }
function counters(){ document.querySelectorAll('[data-count]').forEach(el=>{ const n=+el.dataset.count; let i=0; const st=Math.max(1,Math.ceil(n/40)); const f=()=>{ i=Math.min(n,i+st); el.textContent=i; if(i<n) requestAnimationFrame(f); }; f(); }); }

document.addEventListener('click',e=>{
  const c=e.target.closest('.card'); if(c){ const it=D.media.find(m=>m.id===c.dataset.id); if(it) openModal(`${mediaView(it)}<div class="body"><h2>${esc(it.title)}</h2><div class="meta">${fmtDate(it.createdAt)}</div><p style="white-space:pre-line;margin-top:10px">${esc(it.desc||'')}</p></div>`); }
  const g=e.target.closest('.gal img'); if(g){ openModal(`<img src="${esc(g.dataset.full)}" style="max-height:88vh" alt="">`); }
  const p=e.target.closest('[data-pop]'); if(p){ const [k,id]=p.dataset.pop.split(':'); personPop(k,id); }
});
function openModal(html){ $('#mbox').innerHTML=html; $('#modal').classList.add('open'); document.body.style.overflow='hidden' }
function closeModal(){ $('#modal').classList.remove('open'); $('#mbox').innerHTML=''; document.body.style.overflow='' }
addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal() });
addEventListener('scroll',()=>$('#totop').classList.toggle('show',scrollY>600),{passive:true});
addEventListener('hashchange',route);
if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
load();
