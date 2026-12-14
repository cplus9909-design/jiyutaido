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
  await mergeSystemPlayers();
  D.news.sort((a,b)=>(!!b.pinned-!!a.pinned)||(new Date(b.date||0)-new Date(a.date||0)));
  D.media=(D.media||[]).filter(m=>!m.hidden).sort((a,b)=>(b.featured-a.featured)||(new Date(b.createdAt)-new Date(a.createdAt)));
  (D.site.sections||[]).sort((a,b)=>(a.order??99)-(b.order??99));
  chrome(); route(); bell(); botInit();
}
const S = () => D.site.settings||{};
const today = () => new Date(new Date().toDateString());

/* ---------- ربط لاعبي نظام الأندية ---------- */
async function mergeSystemPlayers(){
  const s=D.site.settings||{}; if(!s.supabaseUrl||!s.supabaseAnonKey) return;
  try{
    const ctl=new AbortController(); setTimeout(()=>ctl.abort(),4000);
    const r=await fetch(`${s.supabaseUrl.replace(/\/$/,'')}/rest/v1/public_players?select=*&order=full_name`,{headers:{apikey:s.supabaseAnonKey,Authorization:`Bearer ${s.supabaseAnonKey}`},signal:ctl.signal});
    if(!r.ok) return; const rows=await r.json();
    for(const x of rows){
      const ex=D.players.find(p=>(p.memberId&&p.memberId===x.member_id)||norm(p.name)===norm(x.full_name));
      const mapped={memberId:x.member_id,name:x.full_name,nameEn:x.full_name_en,gender:x.gender,governorate:x.governorate,beltColor:x.belt_color,beltRank:x.belt_rank,rankNo:x.rank_no,weight:x.weight,age:x.age_category,coach:x.coach,photo:x.photo_url,national:x.national_team,membershipExpiry:x.membership_expiry,status:x.membership_status,club:x.club_name};
      if(ex){ for(const [k,v] of Object.entries(mapped)) if(v!=null&&v!==''&&(ex[k]==null||ex[k]===''||['beltColor','beltRank','rankNo','status','membershipExpiry'].includes(k))) ex[k]=v; }
      else D.players.push({id:'s-'+x.id,...mapped,fromSystem:true});
    }
    const r2=await fetch(`${s.supabaseUrl.replace(/\/$/,'')}/rest/v1/clubs?select=id,name,governorate,address,head_coach,phone,status&status=eq.${encodeURIComponent('معتمد')}`,{headers:{apikey:s.supabaseAnonKey,Authorization:`Bearer ${s.supabaseAnonKey}`}});
    if(r2.ok) for(const c of await r2.json()){ const ex=D.clubs.find(k=>norm(k.name)===norm(c.name)); if(ex){ ex.governorate=ex.governorate||c.governorate; ex.coach=ex.coach||c.head_coach; } else D.clubs.push({id:'s-'+c.id,name:c.name,governorate:c.governorate,address:c.address,coach:c.head_coach,phone:c.phone,status:c.status,fromSystem:true}); }
  }catch{}
}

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
    [null,t('federation'),[...pg('عن الاتحاد'),['#/history','🕰️ تاريخ الاتحاد'],['#/federation',t('org')],['#/documents',t('documents')],['#/announcements',t('announcements')]]],
    ['#/news',t('news')],
    [null,t('championships'),[['#/live','🔴 البطولات المباشرة'],['#/calendar','📅 تقويم الفعاليات'],['#/championships',t('championships')],['#/ranking','🏅 الترتيب الوطني'],['#/results',t('results')],['#/map','🗺️ خريطة المحافظات']]],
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
const bg = (v,f='assets/img/logo-256.png') => { const raw=imgThumb(v)||f; let abs=raw; try{ abs=new URL(raw,location.href).href; }catch{} const u=esc(abs); return `--img:url('${u}');background-image:url('${u}')`; };

function newsCard(n){ return `<a class="ncard" href="#/news/${n.id}"><div class="im" style="${bg(n.cover||ytThumb(n.video))}"></div><div class="bd">${n.category?`<span class="pill" style="align-self:flex-start">${esc(n.category)}</span>`:''}<h3>${n.pinned?'📌 ':''}${esc(L(n,'title'))}</h3><p>${esc(n.summary||'')}</p><div class="meta">${fmtDate(n.date)}</div></div></a>`; }
function champCard(c){ return `<a class="ncard" href="#/championships/${c.id}"><div class="im" style="${bg(c.poster)}"></div><div class="bd"><div style="display:flex;gap:6px;flex-wrap:wrap">${c.status?`<span class="pill ${c.status==='التسجيل مفتوح'?'gold':''}">${esc(c.status)}</span>`:''}${c.level?`<span class="pill">${esc(c.level)}</span>`:''}</div><h3>${esc(L(c,'title'))}</h3><div class="meta">📅 ${fmtDate(c.date)} ${c.location?' · 📍 '+esc(c.location):''}</div>${c.deadline&&new Date(c.deadline)>=today()?`<div class="meta">⏳ آخر موعد للتسجيل: ${fmtDate(c.deadline)}</div>`:''}${(c.categories||[]).length?`<p>${c.categories.slice(0,4).map(esc).join(' · ')}</p>`:''}</div></a>`; }
function playerCard(p){ return `<a class="player" href="#/players/${p.id}"><div class="ph" style="${bg(p.photo)}"><div class="belt" style="background:${beltBg(p)}"></div></div><div class="body"><h3>${esc(LANG==='en'&&p.nameEn?p.nameEn:p.name)}</h3><div class="belt-pill"><i style="background:${beltBg(p)}"></i>${esc(p.beltColor||'')} ${p.beltRank?'· '+esc(p.beltRank):''}</div>${p.club?`<div class="meta">${esc(p.club)}${p.governorate?' · '+esc(p.governorate):''}</div>`:''}${playerMedals(p).total?`<div class="medals mt" style="margin-top:6px">${medalsHTML(playerMedals(p))}</div>`:''}</div></a>`; }
function personCard(p,href){ return `<a class="person" href="${href}"><div class="av" style="${bg(p.photo)}"></div><h4>${esc(L(p,'name'))}</h4><p>${esc(L(p,'role')||p.rank||p.level||p.club||'')}</p>${p.status?statusPill(p.status):''}</a>`; }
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
  setTimeout(async()=>{ try{ if(!SB().url) return; const ev=await sbGet('live_events?status=eq.live&select=id,title&limit=1'); if(ev[0]&&$('#homeLive')) $('#homeLive').innerHTML=`<div class="container"><a class="livebanner" href="#/live/${ev[0].id}"><span class="pill red livepill">● مباشر الآن</span><b>${esc(ev[0].title)}</b><span>تابع النتائج لحظة بلحظة ←</span></a></div>`; }catch{} });
  return `<section class="hero">${s.heroVideo?`<video class="hero-vid" src="${esc(s.heroVideo)}" ${s.heroImage?`poster="${esc(s.heroImage)}"`:''} autoplay muted loop playsinline preload="metadata"></video>`:s.heroImage?`<div class="hero-bg" style="background-image:url('${esc(s.heroImage)}')"></div>`:''}
    <div class="hero-inner container"><img class="hero-logo" src="${esc(s.logo||'assets/img/logo-256.png')}" alt=""><h1>${esc(LANG==='en'?(s.heroTitleEn||s.orgEn):(s.heroTitle||s.orgAr))}</h1><p>${esc(LANG==='en'?(s.heroSubEn||''):(s.heroSub||''))}</p>
    <div class="btns"><a class="btn primary" href="${D.pages[0]?'#/page/'+D.pages[0].id:'#/federation'}">${t('about')}</a><a class="btn" href="#/news">${t('latest')}</a><a class="btn" href="#/championships">${t('championships')}</a></div>
    ${next[0]?`<div class="mt"><div class="muted" style="margin-top:26px">${t('nextChamp')}: <b style="color:var(--text)">${esc(L(next[0],'title'))}</b></div><div class="cd" id="cd"></div></div>`:''}</div></section>
    <div class="container"><div class="stats">
      ${[[D.players.length,'sPlayers','#/players'],[D.clubs.length,'sClubs','#/clubs'],[D.coaches.length,'sCoaches','#/coaches'],[D.referees.length,'sRefs','#/referees'],[D.championships.length,'sChamps','#/championships'],[govs.size,'sGovs','#/clubs']].map(([n,k,h])=>`<a class="stat" href="${h}"><b data-count="${n}">0</b><span>${t(k)}</span></a>`).join('')}
    </div></div>
    <div id="homeLive"></div>
    ${starsOfMonth()}
    ${D.news.length?page(head(t('latest'),'','#/news')+`<div class="grid3">${D.news.slice(0,6).map(newsCard).join('')}</div>`):''}
    ${next.length?page(head(t('upcoming'),'','#/championships')+`<div class="grid3">${next.slice(0,3).map(champCard).join('')}</div>`):''}
    ${pres?page(`<div class="pres"><div class="av" style="${bg(pres.photo)}"></div><div><h2 style="margin-bottom:6px">${t('pres')}</h2><div class="muted">${esc(pres.name)} — ${esc(pres.role)}</div><p class="prose mt" style="white-space:pre-line">${esc(L(pres,'message'))}</p><a class="btn sm mt" href="#/person/${pres.id}">${t('read')}</a></div></div>`):''}
    ${nat.length?page(head(t('national'),'','#/national')+`<div class="players">${nat.slice(0,4).map(playerCard).join('')}</div>`):''}
    ${lastRes?page(head(t('achv'),L(lastRes,'title'),`#/championships/${lastRes.id}`)+medalTable(tally(parseResults(lastRes.results),r=>r.club),'النادي')):''}
    ${ann.length?page(head(t('announcements'),'','#/announcements')+`<div style="display:grid;gap:12px">${ann.map(annHTML).join('')}</div>`):''}
    ${D.albums.length?page(head(t('albums'),'','#/media')+`<div class="grid3">${D.albums.slice(0,3).map(albumCard).join('')}</div>`):''}
    ${D.media.length?page(head(t('gallery'))+gallery(D.media.slice(0,9),false)):''}
    ${D.timeline.length?page(head('محطات من تاريخنا','','#/history')+`<div class="tlh">${[...D.timeline].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,4).map(x=>`<a href="#/history" class="tlh-i"><b>${new Date(x.date).getFullYear()}</b><span>${esc(L(x,'title'))}</span></a>`).join('')}</div>`):''}
    ${page(head('الجيوتايدو في المحافظات','','#/map')+hexMap('hxHome'))}
    ${D.partners.length?page(head(t('partners'))+`<div class="partners">${D.partners.map(p=>`<a href="${esc(p.url||'#')}" target="_blank" rel="noopener" title="${esc(p.name)}"><img src="${esc(imgSrc(p.logo))}" alt="${esc(p.name)}"></a>`).join('')}</div>`):''}`;
};
function countdown(c){
  const el=$('#cd'); if(!el||!c) return;
  const tick=()=>{ const d=new Date(c.date)-new Date(); if(d<0||!document.body.contains(el)) return; const x=[Math.floor(d/864e5),Math.floor(d/36e5)%24,Math.floor(d/6e4)%60,Math.floor(d/1e3)%60];
    el.innerHTML=x.map((v,i)=>`<div><b>${v}</b><span>${t(['days','hours','mins','secs'][i])}</span></div>`).join(''); setTimeout(tick,1000); };
  tick();
}
const annHTML = a => { const d=a.date?new Date(a.date):null; return `<div class="ann"><div class="dt">${d?`<b>${d.getDate()}</b><small class="muted">${d.toLocaleDateString(LANG==='en'?'en':'ar-IQ',{month:'short'})}</small>`:'📢'}</div><div style="flex:1">${a.type?`<span class="pill">${esc(a.type)}</span> `:''}<h3 style="display:inline">${esc(L(a,'title'))}</h3><div class="prose" style="font-size:.95rem;margin-top:6px">${md(L(a,'body'))}</div>${a.link?`<a class="btn sm" href="${esc(a.link)}" target="_blank">فتح الرابط</a>`:''}</div></div>`; };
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
  return page(crumb(['',t('national')])+`<div style="text-align:center;margin-bottom:30px"><div style="font-size:3rem">🇮🇶</div><h1>${t('national')}</h1><p class="muted">${esc(L(S(),'nationalIntro')||'المنتخب الوطني العراقي للجيوتايدو')}</p></div>`
   +head('اللاعبون')+(nat.length?`<div class="players">${nat.map(playerCard).join('')}</div>`:empty('لم يُعلن عن تشكيلة المنتخب بعد'))
   +(staff.length?`<div style="margin-top:40px">${head('الكادر الفني')}<div class="grid4">${staff.map(c=>personCard(c,`#/coaches`)).join('')}</div></div>`:'')
   +(ach.length?`<div style="margin-top:40px">${head('الإنجازات الدولية')}<div class="tblw"><table class="tbl"><tbody>${ach.map(r=>`<tr><td>${MEDAL[r.medal]}</td><td>${playerLink(r.name)}</td><td>${esc(L(r.champ,'title'))}</td><td class="muted">${esc(r.cat)}</td></tr>`).join('')}</tbody></table></div></div>`:''));
};
R['players'] = () => {
  const opts=k=>[...new Set(D.players.map(p=>p[k]).filter(Boolean))].map(v=>`<option>${esc(v)}</option>`).join('');
  setTimeout(()=>{ const draw=()=>{ const q=$('#pq').value.trim().toLowerCase(), f={club:$('#fc').value,governorate:$('#fg').value,beltColor:$('#fb').value,weight:$('#fw').value};
    const l=D.players.filter(p=>(!q||[p.name,p.nameEn,p.club,p.memberId].join(' ').toLowerCase().includes(q))&&Object.entries(f).every(([k,v])=>!v||p[k]===v));
    const fv=localStorage.getItem('jt_pv')==='fifa'; $('#pview').classList.toggle('on',fv); $('#pl').innerHTML=l.length?(fv?`<div class="fgridc">${l.map(p=>`<div>${fifaCard(p)}<a class="btn sm" style="margin:8px auto 0;display:flex;width:max-content" href="#/players/${p.id}">الملف الكامل</a></div>`).join('')}</div>`:`<div class="players">${l.map(playerCard).join('')}</div>`):empty('لا يوجد لاعبون مطابقون'); reveal(); };
    document.querySelectorAll('#pf input,#pf select').forEach(e=>e.oninput=draw); draw(); });
  return page(crumb(['',t('players')])+head(t('players'),`${D.players.length} لاعب مسجل`)+`<div class="chips" id="pf"><input class="search" id="pq" placeholder="ابحث بالاسم أو رقم العضوية..."><select class="search" id="fc" style="max-width:180px"><option value="">كل الأندية</option>${opts('club')}</select><select class="search" id="fg" style="max-width:160px"><option value="">كل المحافظات</option>${opts('governorate')}</select><select class="search" id="fb" style="max-width:150px"><option value="">كل الأحزمة</option>${opts('beltColor')}</select><select class="search" id="fw" style="max-width:150px"><option value="">كل الأوزان</option>${opts('weight')}</select><button class="chip" id="pview" onclick="localStorage.setItem('jt_pv',localStorage.getItem('jt_pv')==='fifa'?'':'fifa');route()">🃏 عرض البطاقات</button></div><div id="pl"></div>`);
};
R['players/'] = id => {
  const p=D.players.find(x=>x.id===id); if(!p) return notFound();
  setMeta(p.name,`${p.beltColor||''} ${p.club||''}`,imgSrc(p.photo));
  const m=playerMedals(p);
  return page(crumb(['#/players',t('players')],['',p.name])+`<div class="profile"><div>${fifaCard(p,true)}<a class="btn mt" style="width:100%;justify-content:center" href="#/card/${p.id}">🪪 بطاقة العضوية</a></div><div>
  ${p.national?'<span class="pill gold">🇮🇶 المنتخب الوطني</span>':''}<h1 style="font-size:2.2rem;margin:6px 0 0">${esc(p.name)}</h1>${p.nameEn?`<div class="muted" dir="ltr" style="text-align:start">${esc(p.nameEn)}</div>`:''}
  <div class="belt-pill" style="margin:12px 0;font-size:1rem"><i style="background:${beltBg(p)};width:40px;height:14px"></i>${esc(p.beltColor||'')} ${p.beltRank?'— '+esc(p.beltRank):''}</div>
  <div class="kv">${[['رقم العضوية',p.memberId],['رقم المرتبة',p.rankNo],['النادي',p.club],['المدرب',p.coach],['المحافظة',p.governorate],['الفئة الوزنية',p.weight],['الفئة العمرية',p.age]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div>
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
  const valid=p&&(!p.status||p.status==='فعّالة')&&(!p.membershipExpiry||new Date(p.membershipExpiry)>=today());
  return page(`<div class="verify"><h1>${t('vMember')}</h1>${p?`<div class="vres ${valid?'ok':'bad'}"><div style="display:flex;gap:16px;align-items:center"><div class="person" style="padding:0;border:0;background:none"><div class="av" style="${bg(p.photo)};width:90px;height:90px;margin:0"></div></div><div><h2>${esc(p.name)}</h2><div class="muted">${esc(p.memberId||'')}</div><div style="font-size:1.2rem;margin-top:6px">${valid?'✅ عضوية سارية':'⚠️ العضوية غير سارية'}</div></div></div>
  <div class="kv">${[['النادي',p.club],['الحزام',[p.beltColor,p.beltRank].filter(Boolean).join(' ')],['الحالة',p.status||'فعّالة'],['تنتهي في',fmtDate(p.membershipExpiry)]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div></div>`:`<div class="vres bad">❌ لا توجد عضوية بهذا الرقم: <b dir="ltr">${esc(id)}</b></div>`}<a class="btn mt" href="#/verify">تحقق من رقم آخر</a></div>`);
};
R['cert'] = () => page(`<div class="verify"><div style="font-size:3rem">🎓</div><h1>${t('vCert')}</h1><p class="muted">أدخل رقم الشهادة للتأكد من أنها صادرة رسمياً عن الاتحاد</p><form class="form" style="margin:20px auto" onsubmit="location.hash='#/cert/'+encodeURIComponent(this.q.value.trim());return false"><input name="q" placeholder="رقم الشهادة" required dir="ltr"><button class="btn primary" style="justify-content:center">تحقق</button></form></div>`);
R['cert/'] = no => {
  const c=D.certificates.find(x=>norm(x.number).toLowerCase()===norm(no).toLowerCase());
  const ok=c&&(c.status||'صالحة')==='صالحة'&&(!c.expiry||new Date(c.expiry)>=today());
  return page(`<div class="verify"><h1>${t('vCert')}</h1>${c?`<div class="vres ${ok?'ok':'bad'}"><div style="font-size:1.3rem">${ok?'✅ شهادة صحيحة وسارية':'⚠️ الشهادة '+esc(c.status||'منتهية')}</div><div class="kv">${[['رقم الشهادة',c.number],['حامل الشهادة',c.holder],['النوع',c.type],['التفاصيل',c.detail],['الجهة المصدرة',S().orgAr],['تاريخ الإصدار',fmtDate(c.issueDate)],['تاريخ الانتهاء',fmtDate(c.expiry)]].filter(x=>x[1]).map(([k,v])=>`<div><small>${k}</small>${esc(v)}</div>`).join('')}</div></div>`:`<div class="vres bad">❌ لا توجد شهادة مسجلة بهذا الرقم. قد تكون الشهادة غير صادرة عن الاتحاد.</div>`}<a class="btn mt" href="#/cert">تحقق من شهادة أخرى</a></div>`);
};
R['clubs'] = () => page(crumb(['',t('clubs')])+head(t('clubs'),`${D.clubs.length} نادٍ`)+(D.clubs.length?`<div class="grid4">${D.clubs.map(c=>`<a class="person" href="#/clubs/${c.id}"><div class="av" style="${bg(c.logo)};border-radius:20px;background-size:contain;background-repeat:no-repeat"></div><h4>${esc(L(c,'name'))}</h4><p>${esc(c.governorate||'')}</p><p>👥 ${D.players.filter(p=>norm(p.club)===norm(c.name)).length} لاعب</p>${statusPill(c.status)}</a>`).join('')}</div>`:empty()));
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
R['person/'] = id => { const b=D.board.find(x=>x.id===id); if(!b) return notFound(); return page(crumb(['#/federation',t('org')],['',b.name])+`<div class="pres" style="align-items:start"><div class="av" style="${bg(b.photo)}"></div><div><h1>${esc(L(b,'name'))}</h1><div class="pill gold">${esc(L(b,'role'))}</div> <span class="muted">${esc(b.group||'')}</span>${b.message?`<blockquote class="prose mt" style="border-inline-start:4px solid var(--gold);padding-inline-start:16px;white-space:pre-line">${esc(b.message)}</blockquote>`:''}<div class="prose mt">${md(L(b,'bio'))}</div>${b.email?`<a class="btn sm" href="mailto:${esc(b.email)}">✉️ ${esc(b.email)}</a>`:''}</div></div>`); };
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



/* ---------- بطاقة اللاعب بستايل الألعاب ---------- */
const BELT_LV={'أبيض':1,'أصفر':2,'برتقالي':3,'أخضر':4,'أزرق':5,'بني':6,'أحمر':7,'أسود':8,'أحمر وأسود':9,'أحمر وأبيض':10};
function pStats(p){
  const m=playerMedals(p), r=ranking().find(x=>norm(x.name)===norm(p.name));
  const bl=BELT_LV[p.beltColor]||0, dan=+(String(p.beltRank||'').match(/\d+/)||[0])[0];
  const exp=Math.min(99,40+bl*6+(/دان/.test(p.beltRank||'')?dan*3:0));
  const win=Math.min(99,45+m.gold*12+m.silver*7+m.bronze*4);
  const tech=Math.min(99,50+(p.skills||[]).length*6+bl*3);
  const intl=Math.min(99,40+m.rows.filter(x=>/عربية|آسيوية|دولية|عالمية/.test(x.champ.level||'')).length*15+(p.national?20:0));
  const ach=Math.min(99,40+(p.championships||[]).length*8+m.total*5);
  const ovr=Math.round((exp+win+tech+intl+ach)/5);
  return {ovr,exp,win,tech,intl,ach,rank:r?.rank,m};
}
function fifaCard(p,big){
  const s=pStats(p), tier=s.ovr>=85?'gold':s.ovr>=72?'silver':'bronze';
  return `<div class="fifa ${tier} ${big?'big':''}" onclick="this.classList.toggle('flip')"><div class="fi">
   <div class="ff front"><div class="fo"><b>${s.ovr}</b><span>${esc((p.weight||'').slice(0,8))}</span><img src="${esc(S().logo||'assets/img/logo-256.png')}" alt=""></div>
    <div class="fph" style="${bg(p.photo)}"></div><div class="fname">${esc(LANG==='en'&&p.nameEn?p.nameEn:p.name)}</div>
    <div class="fst">${[['خبرة',s.exp],['فوز',s.win],['تقنية',s.tech],['دولي',s.intl],['إنجاز',s.ach],['ترتيب',s.rank?'#'+s.rank:'—']].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
    <div class="fbelt" style="background:${beltBg(p)}"></div></div>
   <div class="ff back"><h4>${esc(p.name)}</h4><div class="muted">${esc(p.memberId||'')}</div><div class="medals" style="justify-content:center;font-size:1.2rem;margin:10px 0">${medalsHTML(s.m)}</div><div>${esc(p.club||'')}</div><div class="muted">${esc(p.beltColor||'')} ${esc(p.beltRank||'')}</div>${p.national?'<div class="pill gold" style="margin-top:8px">🇮🇶 المنتخب</div>':''}<small class="muted" style="margin-top:auto">اضغط للقلب</small></div></div></div>`;
}

/* ---------- الخط الزمني ---------- */
R['history'] = () => {
  const l=[...D.timeline].sort((a,b)=>new Date(a.date)-new Date(b.date));
  setTimeout(()=>{ const io2=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('in')),{threshold:.2}); document.querySelectorAll('.tl-item').forEach(x=>io2.observe(x)); });
  return page(crumb(['',t('federation')],['','تاريخ الاتحاد'])+head('تاريخ الاتحاد','محطات ومسيرة الجيوتايدو في العراق')+(l.length?`<div class="tl">${l.map((x,i)=>`<div class="tl-item ${i%2?'r':'l'} ${x.major?'major':''}"><div class="tl-dot"></div><div class="tl-card"><span class="tl-date">${new Date(x.date).getFullYear()} · ${fmtDate(x.date)}</span><h3>${esc(L(x,'title'))}</h3>${x.image?`<img src="${esc(imgSrc(x.image))}" alt="" loading="lazy">`:''}${x.desc?`<p>${esc(x.desc)}</p>`:''}</div></div>`).join('')}</div>`:empty('تُضاف محطات تاريخ الاتحاد من لوحة الإدارة ← تاريخ الاتحاد')));
};

/* ---------- خريطة العراق السداسية ---------- */
const HEX = [['دهوك',3,0],['نينوى',2,1],['أربيل',3,1],['السليمانية',4,1],['الأنبار',1,2],['صلاح الدين',2,2],['كركوك',3,2],['حلبجة',4,2],['ديالى',3,3],['بغداد',2,3],['كربلاء',1,4],['بابل',2,4],['واسط',3,4],['النجف',1,5],['القادسية',2,5],['ذي قار',3,5],['ميسان',4,4],['المثنى',2,6],['البصرة',4,5]];
function govStats(){
  const res=allResults(), m={};
  for(const [g] of HEX) m[g]={players:D.players.filter(p=>p.governorate===g),clubs:D.clubs.filter(c=>c.governorate===g),gold:0,silver:0,bronze:0};
  res.forEach(r=>{ const p=D.players.find(x=>norm(x.name)===norm(r.name)); const g=p?.governorate||D.clubs.find(c=>norm(c.name)===norm(r.club))?.governorate; if(g&&m[g]) m[g][r.medal]++; });
  return m;
}
function hexMap(id='hx'){
  const st=govStats(), max=Math.max(1,...Object.values(st).map(x=>x.players.length+x.clubs.length*3));
  const r=46, w=Math.sqrt(3)*r, h=1.5*r;
  const pts=(cx,cy)=>Array.from({length:6},(_,i)=>{const a=Math.PI/180*(60*i-30);return `${(cx+r*.94*Math.cos(a)).toFixed(1)},${(cy+r*.94*Math.sin(a)).toFixed(1)}`}).join(' ');
  const cells=HEX.map(([g,c,row],i)=>{ const cx=60+c*w+(row%2)*w/2, cy=60+row*h, s=st[g], v=(s.players.length+s.clubs.length*3)/max, med=s.gold+s.silver+s.bronze;
    const fill=v>0?`rgba(242,211,0,${.12+v*.55})`:'rgba(54,198,255,.06)';
    return `<g class="hx" data-g="${g}" style="--d:${i*60}ms"><polygon points="${pts(cx,cy)}" fill="${fill}" stroke="${v>0?'#F2D300':'#36c6ff'}" stroke-opacity="${v>0?.9:.45}" stroke-width="1.5"/>${v>0?`<polygon class="hxp" points="${pts(cx,cy)}" fill="none" stroke="#F2D300" stroke-width="2"/>`:''}<text x="${cx}" y="${cy-4}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${g}</text><text x="${cx}" y="${cy+14}" text-anchor="middle" font-size="11" fill="${v>0?'#F2D300':'#7f8aa3'}">${s.players.length} لاعب${med?' · 🏅'+med:''}</text></g>`; }).join('');
  setTimeout(()=>{ const box=document.getElementById(id); if(!box) return; const show=g=>{ const s=st[g]; box.querySelectorAll('.hx').forEach(x=>x.classList.toggle('sel',x.dataset.g===g));
      box.querySelector('.hxinfo').innerHTML=`<h3 style="color:var(--gold)">📍 ${g}</h3><div class="kv" style="grid-template-columns:repeat(4,1fr)"><div><small>لاعبون</small><b>${s.players.length}</b></div><div><small>أندية</small><b>${s.clubs.length}</b></div><div><small>🥇</small><b>${s.gold}</b></div><div><small>🥈/🥉</small><b>${s.silver}/${s.bronze}</b></div></div>
      ${s.clubs.length?`<h4>الأندية</h4><ul class="list">${s.clubs.map(c=>`<li><a href="#/clubs/${c.id}">${esc(c.name)}</a></li>`).join('')}</ul>`:''}${s.players.length?`<h4 class="mt">أبرز اللاعبين</h4><ul class="list">${s.players.slice(0,6).map(p=>`<li><a href="#/players/${p.id}">${esc(p.name)}</a> <small class="muted">${esc(p.beltColor||'')}</small></li>`).join('')}</ul>`:''}${!s.clubs.length&&!s.players.length?'<p class="muted">لا توجد أندية أو لاعبون مسجلون في هذه المحافظة بعد.</p>':''}`; };
    box.querySelectorAll('.hx').forEach(x=>x.onclick=()=>show(x.dataset.g)); const top=Object.entries(st).sort((a,b)=>(b[1].players.length+b[1].clubs.length)-(a[1].players.length+a[1].clubs.length))[0]; show(top[0]); });
  return `<div class="hxwrap" id="${id}"><svg viewBox="0 0 ${120+5*w} ${120+6*h}" class="hxsvg">${cells}</svg><div class="hxinfo card2"></div></div>`;
}
R['map'] = () => page(crumb(['','خريطة الجيوتايدو'])+head('الجيوتايدو في محافظات العراق','اضغط على أي محافظة لعرض أنديتها ولاعبيها وميدالياتها')+hexMap());

/* ---------- الترتيب الوطني ---------- */
const LVL={'محلية':1,'وطنية':2,'عربية':3,'آسيوية':4,'دولية':5,'عالمية':6};
const PTS={gold:10,silver:6,bronze:4};
function rankingCalc(excludeId, cat, gender){
  const now=Date.now(), m={};
  D.championships.forEach(c=>{ if(c.id===excludeId) return; const age=(now-new Date(c.date||0))/864e5, w=age>730?.5:1, lv=LVL[c.level]||1;
    parseResults(c.results).forEach(r=>{ if(cat&&r.cat!==cat) return; const p=D.players.find(x=>norm(x.name)===norm(r.name)); if(gender&&p?.gender!==gender) return;
      const k=norm(r.name); m[k]=m[k]||{name:r.name,club:r.club,p,pts:0,gold:0,silver:0,bronze:0,recent:0}; m[k].pts+=PTS[r.medal]*lv*w; m[k][r.medal]++; if(age<=30) m[k].recent+=PTS[r.medal]*lv; }); });
  return Object.values(m).sort((a,b)=>b.pts-a.pts||b.gold-a.gold).map((x,i)=>({...x,rank:i+1}));
}
function ranking(cat='',gender=''){
  const cur=rankingCalc(null,cat,gender); const last=[...D.championships].filter(c=>parseResults(c.results).length).sort((a,b)=>new Date(b.date)-new Date(a.date))[0];
  const prev=last?rankingCalc(last.id,cat,gender):[]; cur.forEach(x=>{ const p=prev.find(y=>norm(y.name)===norm(x.name)); x.move=p?p.rank-x.rank:null; x.isNew=!p; }); return cur;
}
const arrow=x=>x.isNew?'<span class="mv new">جديد</span>':x.move>0?`<span class="mv up">▲${x.move}</span>`:x.move<0?`<span class="mv dn">▼${-x.move}</span>`:'<span class="mv eq">●</span>';
R['ranking'] = () => {
  const cats=[...new Set(allResults().map(r=>r.cat).filter(Boolean))];
  setTimeout(()=>{ const draw=()=>{ const l=ranking($('#rc').value,$('#rg').value);
    $('#rk').innerHTML=l.length?`<div class="podium">${[1,0,2].map(i=>l[i]?`<a class="pod p${i+1}" href="${l[i].p?'#/players/'+l[i].p.id:'#/ranking'}"><div class="pav" style="${bg(l[i].p?.photo)}"></div><b>${esc(l[i].name)}</b><small>${esc(l[i].club||'')}</small><div class="pblk"><span>${i+1}</span><em>${Math.round(l[i].pts)} نقطة</em></div></a>`:'').join('')}</div>
    <div class="tblw mt"><table class="tbl rkt"><thead><tr><th>#</th><th></th><th>اللاعب</th><th>النادي</th><th>🥇</th><th>🥈</th><th>🥉</th><th>النقاط</th></tr></thead><tbody>${l.map(x=>`<tr><td><b>${x.rank}</b></td><td>${arrow(x)}</td><td>${x.p?`<a href="#/players/${x.p.id}" style="color:var(--gold)">${esc(x.name)}</a>`:esc(x.name)}</td><td class="muted">${esc(x.club||'')}</td><td>${x.gold}</td><td>${x.silver}</td><td>${x.bronze}</td><td><b>${Math.round(x.pts)}</b></td></tr>`).join('')}</tbody></table></div>`:empty('يظهر الترتيب تلقائياً بعد إدخال نتائج البطولات');
  }; $('#rc').onchange=draw; $('#rg').onchange=draw; draw(); });
  return page(crumb(['','الترتيب الوطني'])+head('الترتيب الوطني للاعبين','يُحسب تلقائياً من نتائج البطولات الرسمية')+`<div class="chips"><select class="search" id="rc" style="max-width:240px"><option value="">كل الفئات</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select><select class="search" id="rg" style="max-width:160px"><option value="">الجميع</option><option>ذكر</option><option>أنثى</option></select></div><div id="rk"></div>
  <details class="card2 mt" style="padding:16px"><summary style="cursor:pointer;font-weight:800">كيف تُحسب النقاط؟</summary><p class="muted mt">ذهبية 10 · فضية 6 · برونزية 4، مضروبة في مستوى البطولة (محلية ×1، وطنية ×2، عربية ×3، آسيوية ×4، دولية ×5، عالمية ×6). البطولات الأقدم من سنتين تُحتسب بنصف النقاط. الأسهم تقارن الترتيب بما كان عليه قبل آخر بطولة.</p></details>`);
};
function starsOfMonth(){
  const r=ranking().filter(x=>x.recent>0).sort((a,b)=>b.recent-a.recent)[0];
  const clubs={}; allResults().filter(x=>(Date.now()-new Date(x.champ.date||0))/864e5<=30).forEach(x=>{ if(x.club) clubs[x.club]=(clubs[x.club]||0)+PTS[x.medal]*(LVL[x.champ.level]||1); });
  const cb=Object.entries(clubs).sort((a,b)=>b[1]-a[1])[0];
  if(!r&&!cb) return '';
  return page(head('نجوم الشهر')+`<div class="grid3">${r?`<a class="ncard star" href="${r.p?'#/players/'+r.p.id:'#/ranking'}"><div class="im" style="${bg(r.p?.photo)}"></div><div class="bd"><span class="pill gold">⭐ لاعب الشهر</span><h3>${esc(r.name)}</h3><p>${esc(r.club||'')} — ${Math.round(r.recent)} نقطة هذا الشهر</p></div></a>`:''}${cb?`<a class="ncard star" href="#/clubs/${D.clubs.find(c=>norm(c.name)===norm(cb[0]))?.id||''}"><div class="im" style="${bg(D.clubs.find(c=>norm(c.name)===norm(cb[0]))?.logo)}"></div><div class="bd"><span class="pill gold">🏆 نادي الشهر</span><h3>${esc(cb[0])}</h3><p>${cb[1]} نقطة هذا الشهر</p></div></a>`:''}</div>`);
}

/* ---------- البطولة المباشرة (شاشة الجمهور) ---------- */
const sbGet = async q => { const {url,key}=SB(); const r=await fetch(`${url}/rest/v1/${q}`,{headers:{apikey:key,Authorization:`Bearer ${key}`},cache:'no-store'}); if(!r.ok) throw new Error(r.status); return r.json(); };
let LIVE_T=null, LIVE_CAT='', LIVE_SEEN={};
R['live'] = () => { setTimeout(async()=>{ try{ const ev=await sbGet('live_events?select=*&order=created_at.desc&limit=30');
  $('#lv').innerHTML=ev.length?`<div class="grid3">${ev.map(e=>`<a class="ncard" href="#/live/${e.id}"><div class="bd"><span class="pill ${e.status==='live'?'red livepill':''}">${e.status==='live'?'● مباشر الآن':e.status==='finished'?'منتهية':'قادمة'}</span><h3>${esc(e.title)}</h3><div class="meta">📅 ${fmtDate(e.day)} ${e.location?'· 📍 '+esc(e.location):''}</div></div></a>`).join('')}</div>`:empty('لا توجد بطولات مباشرة حالياً'); }catch{ $('#lv').innerHTML=empty('تعذر الاتصال'); } });
  return page(crumb(['','البطولات المباشرة'])+head('🔴 البطولات المباشرة','نتائج لحظية من البساط مباشرة')+'<div id="lv"><div class="skel"></div></div>'); };
R['live/'] = id => {
  clearInterval(LIVE_T);
  const load = async () => {
    if(!document.getElementById('lvb')) return clearInterval(LIVE_T);
    const [ev]=await sbGet(`live_events?id=eq.${id}&select=*`), ms=await sbGet(`live_matches?event_id=eq.${id}&select=*&order=round,slot`);
    if(!ev){ $('#lvb').innerHTML=empty('غير موجودة'); return; }
    const cats=[...new Set(ms.map(m=>m.category))]; if(!cats.includes(LIVE_CAT)) LIVE_CAT=(cats.find(c=>ms.some(m=>m.category===c&&m.status==='live'))||cats[0]||'');
    const now=ms.filter(m=>m.status==='live');
    $('#lvh').innerHTML=`<span class="pill ${ev.status==='live'?'red livepill':''}">${ev.status==='live'?'● مباشر':ev.status==='finished'?'منتهية':'قادمة'}</span><h1 style="font-size:clamp(1.6rem,4vw,2.6rem)">${esc(ev.title)}</h1><div class="muted">${fmtDate(ev.day)} ${ev.location?'· '+esc(ev.location):''}</div>
     ${now.length?`<div class="nowbar">${now.map(m=>`<div class="nowm"><span class="red">${esc(m.red||'')}</span><b>${m.red_score} : ${m.blue_score}</b><span class="blue">${esc(m.blue||'')}</span><small>${esc(m.category)}${m.mat?' · بساط '+esc(m.mat):''}</small></div>`).join('')}</div>`:''}
     <div class="tabs mt">${cats.map(c=>`<span class="chip ${c===LIVE_CAT?'on':''}" data-c="${esc(c)}">${esc(c)}${ms.some(m=>m.category===c&&m.status==='live')?' 🔴':''}</span>`).join('')}</div>`;
    document.querySelectorAll('#lvh .chip').forEach(c=>c.onclick=()=>{ LIVE_CAT=c.dataset.c; load(); });
    const cm=ms.filter(m=>m.category===LIVE_CAT); if(!cm.length){ $('#lvb').innerHTML=empty('لم تبدأ المباريات بعد'); return; }
    const Rn=Math.max(...cm.map(m=>m.round)), fin=cm.find(m=>m.round===Rn);
    const rn=r=>r===Rn?'النهائي':r===Rn-1?'نصف النهائي':r===Rn-2?'ربع النهائي':`الدور ${r}`;
    const side=(m,c)=>`<div class="bs ${c} ${m.winner===c?'win':''} ${m.winner&&m.winner!==c?'lose':''}"><span>${esc(m[c]||'—')}<small>${esc(m[c+'_club']||'')}</small></span><b>${m.status==='scheduled'?'':m[c+'_score']}</b></div>`;
    let html=`<div class="bracket">${Array.from({length:Rn},(_,i)=>i+1).map(r=>`<div class="bcol"><h4>${rn(r)}</h4>${cm.filter(m=>m.round===r).map(m=>`<div class="bm ${m.status}">${side(m,'red')}${side(m,'blue')}${m.status==='live'?'<i class="lv">● LIVE</i>':''}</div>`).join('')}</div>`).join('')}</div>`;
    if(fin?.status==='done'){ const lose=m=>m.winner==='red'?'blue':'red', br=cm.filter(m=>m.round===Rn-1&&m.status==='done').map(m=>m[lose(m)]);
      html=`<div class="podium live">${[[fin[lose(fin)],2,'🥈'],[fin[fin.winner],1,'🥇'],[br[0],3,'🥉']].map(([n,p,e])=>n?`<div class="pod p${p}"><div class="medal">${e}</div><b>${esc(n)}</b><div class="pblk"><span>${p}</span></div></div>`:'').join('')}${br[1]?`<div class="pod p3"><div class="medal">🥉</div><b>${esc(br[1])}</b><div class="pblk"><span>3</span></div></div>`:''}</div>`+html;
      const key=id+LIVE_CAT; if(!LIVE_SEEN[key]){ LIVE_SEEN[key]=1; confetti(); } }
    $('#lvb').innerHTML=html;
  };
  setTimeout(()=>{ load().catch(()=>{}); LIVE_T=setInterval(()=>load().catch(()=>{}),5000); });
  return page(`${crumb(['#/live','البطولات المباشرة'],['','مباشر'])}<div id="lvh"></div><div id="lvb" class="mt"><div class="skel"></div></div><p class="muted mt" style="font-size:.8rem">تتحدث الصفحة تلقائياً كل 5 ثوانٍ.</p>`);
};
function confetti(){
  const c=document.createElement('canvas'); c.style.cssText='position:fixed;inset:0;z-index:450;pointer-events:none'; document.body.appendChild(c);
  const x=c.getContext('2d'); c.width=innerWidth; c.height=innerHeight; const cols=['#F2D300','#E30B17','#36c6ff','#1E8E3E','#fff'];
  const P=Array.from({length:180},()=>({x:Math.random()*c.width,y:-20-Math.random()*c.height*.5,vx:(Math.random()-.5)*4,vy:Math.random()*3+2,s:Math.random()*8+4,r:Math.random()*6,c:cols[Math.random()*5|0]})); let t=0;
  (function f(){ x.clearRect(0,0,c.width,c.height); P.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vy+=.04; p.r+=.1; x.save(); x.translate(p.x,p.y); x.rotate(p.r); x.fillStyle=p.c; x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2); x.restore(); }); if(++t<260) requestAnimationFrame(f); else c.remove(); })();
}


/* ---------- تقويم الفعاليات ---------- */
function calEvents(){
  const ev=[];
  D.championships.forEach(c=>{ if(c.date) ev.push({d:c.date,e:c.endDate,t:L(c,'title'),k:'🏆 بطولة',loc:c.location,h:'#/championships/'+c.id,c:'gold'}); if(c.deadline) ev.push({d:c.deadline,t:'آخر موعد تسجيل: '+L(c,'title'),k:'⏳ موعد نهائي',h:'#/championships/'+c.id,c:'red'}); });
  D.announcements.forEach(a=>{ if(a.date) ev.push({d:a.date,t:a.title,k:'📢 '+(a.type||'إعلان'),h:'#/announcements',c:'blue'}); });
  return ev.sort((a,b)=>new Date(a.d)-new Date(b.d));
}
const gcal = x => { const f=d=>String(d).slice(0,10).replace(/-/g,''); const end=new Date(x.e||x.d); end.setDate(end.getDate()+1); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(x.t)}&dates=${f(x.d)}/${f(end.toISOString())}&location=${encodeURIComponent(x.loc||'العراق')}&details=${encodeURIComponent('الاتحاد العراقي للجيوتايدو — '+location.href.split('#')[0]+x.h)}`; };
let CAL_M=null;
R['calendar'] = () => {
  const all=calEvents(); const now=new Date(); if(!CAL_M) CAL_M=new Date(now.getFullYear(),now.getMonth(),1);
  setTimeout(()=>{ const draw=()=>{ const y=CAL_M.getFullYear(), m=CAL_M.getMonth(), first=new Date(y,m,1).getDay(), days=new Date(y,m+1,0).getDate();
      $('#calT').textContent=CAL_M.toLocaleDateString(LANG==='en'?'en':'ar-IQ',{month:'long',year:'numeric'});
      let h=['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(d=>`<div class="cdh">${d}</div>`).join('')+'<div></div>'.repeat(first);
      for(let d=1;d<=days;d++){ const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`; const es=all.filter(x=>x.d.slice(0,10)===ds||(x.e&&ds>=x.d.slice(0,10)&&ds<=x.e.slice(0,10)));
        const isT=ds===new Date().toISOString().slice(0,10); h+=`<div class="cd2 ${isT?'today':''} ${es.length?'has':''}"><b>${d}</b>${es.slice(0,2).map(x=>`<a class="ce ${x.c}" href="${x.h}" title="${esc(x.t)}">${esc(x.t)}</a>`).join('')}${es.length>2?`<small>+${es.length-2}</small>`:''}</div>`; }
      $('#calG').innerHTML=h; };
    $('#calP').onclick=()=>{ CAL_M=new Date(CAL_M.getFullYear(),CAL_M.getMonth()-1,1); draw(); }; $('#calN').onclick=()=>{ CAL_M=new Date(CAL_M.getFullYear(),CAL_M.getMonth()+1,1); draw(); }; draw(); });
  const up=all.filter(x=>new Date(x.e||x.d)>=today()).slice(0,8);
  return page(crumb(['','تقويم الفعاليات'])+head('📅 تقويم الفعاليات','البطولات والدورات والمواعيد النهائية')+`<div class="calw"><div class="card2" style="padding:18px"><div class="calhd"><button class="btn sm" id="calN">◀</button><h3 id="calT"></h3><button class="btn sm" id="calP">▶</button></div><div class="calg" id="calG"></div></div>
   <div><h3 style="margin-bottom:12px">القادم</h3>${up.map(x=>{ const dd=Math.ceil((new Date(x.d)-today())/864e5); return `<div class="ann" style="margin-bottom:10px"><div class="dt"><b>${new Date(x.d).getDate()}</b><small class="muted">${new Date(x.d).toLocaleDateString('ar-IQ',{month:'short'})}</small></div><div style="flex:1"><span class="pill">${x.k}</span> <a href="${x.h}"><b>${esc(x.t)}</b></a><div class="muted" style="font-size:.82rem">${dd>0?`بعد ${dd} يوم`:dd===0?'اليوم':'جارية'}${x.loc?' · '+esc(x.loc):''}</div><a class="btn sm mt" style="margin-top:6px" target="_blank" href="${gcal(x)}">➕ أضف لتقويمي</a></div></div>`; }).join('')||empty('لا توجد فعاليات قادمة')}</div></div>`);
};

/* ---------- الإشعارات ---------- */
const ts = x => new Date(x.updatedAt||x.createdAt||x.date||0).getTime();
function feed(){
  const f=[...D.news.map(x=>({t:ts(x),icon:'📰',title:L(x,'title'),href:`#/news/${x.id}`})),
    ...D.announcements.filter(a=>!a.expires||new Date(a.expires)>=today()).map(x=>({t:ts(x),icon:'📢',title:x.title,href:'#/announcements'})),
    ...D.championships.filter(c=>c.status==='التسجيل مفتوح').map(x=>({t:ts(x),icon:'🏆',title:'فتح التسجيل: '+L(x,'title'),href:`#/championships/${x.id}`})),
    ...D.championships.filter(c=>parseResults(c.results).length).map(x=>({t:ts(x),icon:'🏅',title:'نتائج: '+L(x,'title'),href:`#/championships/${x.id}`}))];
  return f.filter(x=>x.t).sort((a,b)=>b.t-a.t).slice(0,15);
}
function bell(){
  const seen=+localStorage.getItem('jt_seen')||0, items=feed(), n=items.filter(x=>x.t>seen).length;
  const tools=document.querySelector('.tools'); if(!tools) return;
  let b=document.getElementById('bellBtn'); if(!b){ b=document.createElement('button'); b.id='bellBtn'; b.className='ibtn'; b.style.position='relative'; b.title='الإشعارات'; tools.prepend(b); b.onclick=()=>bellPanel(); }
  b.innerHTML=`🔔${n?`<span class="bdg">${n>9?'9+':n}</span>`:''}`;
  // إشعار على الجهاز عند وجود جديد منذ آخر إشعار
  const last=+localStorage.getItem('jt_notified')||Date.now(); if(!localStorage.getItem('jt_notified')) localStorage.setItem('jt_notified',Date.now());
  if('Notification' in window && Notification.permission==='granted'){ const nw=items.filter(x=>x.t>last); if(nw.length){ localStorage.setItem('jt_notified',Date.now()); navigator.serviceWorker?.ready.then(r=>r.showNotification(nw.length>1?`${nw.length} تحديثات جديدة — جيوتايدو`:'جيوتايدو',{body:nw.slice(0,3).map(x=>x.icon+' '+x.title).join('\n'),icon:'assets/img/logo-256.png',badge:'assets/img/favicon.png',data:{url:location.href.split('#')[0]+nw[0].href},tag:'jt-news'})).catch(()=>{}); } }
}
function bellPanel(){
  const seen=+localStorage.getItem('jt_seen')||0, items=feed(); localStorage.setItem('jt_seen',Date.now()); bell();
  const perm='Notification' in window ? Notification.permission : 'unsupported';
  openModal(`<div class="body"><h2>🔔 آخر التحديثات</h2>${perm!=='granted'&&perm!=='unsupported'?`<div class="ann" style="margin:12px 0"><div style="flex:1"><b>فعّل الإشعارات على جهازك</b><div class="muted" style="font-size:.9rem">ليصلك تنبيه عند نشر خبر أو فتح تسجيل بطولة أو صدور نتائج.</div></div><button class="btn primary sm" onclick="enableNotif()">تفعيل</button></div>`:perm==='granted'?'<p class="muted" style="font-size:.85rem">✅ الإشعارات مفعّلة على هذا الجهاز. لتصلك حتى والموقع مغلق: ثبّت الموقع كتطبيق.</p>':''}
   <ul class="list mt">${items.map(x=>`<li><a href="${x.href}" onclick="closeModal()">${x.icon} ${esc(x.title)}</a> ${x.t>seen?'<span class="pill red" style="font-size:.7rem">جديد</span>':''}<div class="muted" style="font-size:.78rem">${fmtDate(x.t)}</div></li>`).join('')||'<li>لا توجد تحديثات بعد</li>'}</ul></div>`);
}
async function enableNotif(){
  const r=await Notification.requestPermission(); if(r!=='granted') return alert('لم يتم السماح بالإشعارات. يمكنك تفعيلها من إعدادات المتصفح.');
  localStorage.setItem('jt_notified',Date.now());
  try{ const reg=await navigator.serviceWorker.ready; if('periodicSync' in reg){ await reg.periodicSync.register('jt-check',{minInterval:6*3600e3}); } reg.showNotification('تم تفعيل الإشعارات ✅',{body:'سيصلك تنبيه بكل جديد من الاتحاد العراقي للجيوتايدو',icon:'assets/img/logo-256.png'}); }catch{}
  bellPanel();
}

/* ---------- المساعد الذكي ---------- */
const nz = t => String(t||'').toLowerCase().replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[؟?!.,،]/g,' ').replace(/\s+/g,' ').trim();
const has = (q,...w) => w.some(x=>q.includes(nz(x)));
function botAnswer(raw){
  const q=nz(raw), s=S(), c=s.contact||{}, up=D.championships.filter(x=>x.date&&new Date(x.endDate||x.date)>=today()&&x.status!=='منتهية').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const link=(h,t)=>`<a href="${h}" onclick="botClose()">${t}</a>`;
  if(has(q,'سلام','مرحبا','هلا','اهلا','hi','hello')) return 'أهلاً وسهلاً بك 👋 أنا مساعد الاتحاد العراقي للجيوتايدو. اسألني عن التسجيل، البطولات، الأحزمة، الأندية، أو التواصل.';
  if(has(q,'تقويم','جدول','فعاليات','مواعيد')) return `كل المواعيد في ${link('#/calendar','📅 تقويم الفعاليات')} ويمكنك إضافتها لتقويم جوالك.`;
  if(has(q,'مباشر','لايف','live','بث')) return `تابع البطولات الجارية لحظة بلحظة من ${link('#/live','🔴 صفحة البطولات المباشرة')}.`;
  if(has(q,'سجل','تسجيل','انتساب','انضم','اشترك','عضويه جديد','كيف ادخل')) return `يمكنك التسجيل أونلاين كلاعب أو مدرب أو حكم أو نادٍ من ${link('#/register','📝 صفحة التسجيل')}.<br>املأ البيانات وارفع صورة واضحة والمستمسكات، وبعد مراجعة الاتحاد تحصل على رقم عضوية وبطاقة رقمية.${up.find(x=>x.status==='التسجيل مفتوح')?`<br><br>🏆 التسجيل مفتوح الآن في: <b>${esc(L(up.find(x=>x.status==='التسجيل مفتوح'),'title'))}</b>`:''}`;
  if(has(q,'تحقق','بطاقه','رقم العضويه','شهاده','مزور')) return `• للتحقق من عضوية لاعب: ${link('#/verify','🪪 التحقق من العضوية')}<br>• للتحقق من شهادة: ${link('#/cert','🎓 التحقق من الشهادات')}`;
  if(has(q,'ترتيب','تصنيف','افضل لاعب','الاول','نقاط')){ const r=ranking().slice(0,3); return r.length?`🏅 صدارة الترتيب الوطني:<br>${r.map((x,i)=>`${['🥇','🥈','🥉'][i]} ${esc(x.name)} — ${Math.round(x.pts)} نقطة`).join('<br>')}<br>${link('#/ranking','عرض الترتيب الكامل')}`:`الترتيب يظهر بعد إدخال نتائج البطولات. ${link('#/ranking','صفحة الترتيب')}`; }
  if(has(q,'نتيج','فاز','ميدالي','ذهب')) { const last=[...D.championships].filter(x=>parseResults(x.results).length).sort((a,b)=>new Date(b.date)-new Date(a.date))[0]; return last?`آخر نتائج منشورة: ${link('#/championships/'+last.id,esc(L(last,'title')))}<br>وجدول الميداليات الكامل في ${link('#/results','النتائج والتصنيف')}.`:'لم تُنشر نتائج بعد.'; }
  if(has(q,'بطول','منافس','مسابق','موعد')) return up.length?`🏆 البطولات القادمة:<br>${up.slice(0,4).map(x=>`• ${link('#/championships/'+x.id,esc(L(x,'title')))} — ${fmtDate(x.date)}${x.location?' في '+esc(x.location):''}${x.deadline?` (آخر موعد للتسجيل ${fmtDate(x.deadline)})`:''}`).join('<br>')}`:`لا توجد بطولات معلنة حالياً. تابع ${link('#/announcements','الإعلانات الرسمية')} أو فعّل 🔔 الإشعارات ليصلك أي جديد.`;
  if(has(q,'تواصل','هاتف','رقم','واتساب','ايميل','بريد','عنوان','مكان الاتحاد','اتصل')) { const l=[c.phone&&'📞 '+esc(c.phone),c.whatsapp&&'💬 واتساب: '+esc(c.whatsapp),c.email&&'✉️ '+esc(c.email),c.address&&'📍 '+esc(c.address)].filter(Boolean); return (l.length?l.join('<br>')+'<br>':'')+`أو أرسل رسالة من ${link('#/contact','صفحة التواصل')}.`; }
  if(has(q,'منتخب')) { const n=D.players.filter(p=>p.national); return n.length?`🇮🇶 المنتخب الوطني يضم ${n.length} لاعباً. ${link('#/national','عرض المنتخب')}`:`لم تُعلن تشكيلة المنتخب بعد. ${link('#/national','صفحة المنتخب')}`; }
  const gov=GOVS.find(g=>q.includes(nz(g)));
  if(gov||has(q,'نادي','اندي','اكاديمي')){ const l=D.clubs.filter(x=>!gov||x.governorate===gov); return l.length?`🏟️ ${gov?'الأندية في '+gov:'الأندية المسجلة'}:<br>${l.slice(0,8).map(x=>'• '+link('#/clubs/'+x.id,esc(x.name))).join('<br>')}`:`لا توجد أندية مسجلة${gov?' في '+gov:''} بعد. ${link('#/register','سجّل ناديك')}`; }
  const pl=D.players.find(p=>p.name&&nz(p.name).length>3&&q.includes(nz(p.name).split(' ')[0])&&q.includes(nz(p.name).split(' ').slice(-1)[0]));
  if(pl) return `🥋 ${link('#/players/'+pl.id,esc(pl.name))} — ${esc(pl.club||'')} · ${esc(pl.beltColor||'')} ${esc(pl.beltRank||'')}`;
  // بحث في محتوى الموقع
  const words=q.split(' ').filter(w=>w.length>2);
  const docs=[...D.pages.map(x=>({h:'#/page/'+x.id,t:L(x,'title'),b:L(x,'body')})),...D.news.map(x=>({h:'#/news/'+x.id,t:x.title,b:(x.summary||'')+' '+(x.body||'')})),...D.announcements.map(x=>({h:'#/announcements',t:x.title,b:x.body})),...D.documents.map(x=>({h:x.file||'#/documents',t:x.title,b:x.desc}))];
  const sc=docs.map(d=>{ const tt=nz(d.t), bb=nz(d.b); return {...d,score:words.reduce((n,w)=>n+(tt.includes(w)?3:0)+(bb.includes(w)?1:0),0)}; }).filter(d=>d.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
  if(sc.length){ const top=sc[0], snip=String(top.b||'').replace(/[#*\-]/g,'').trim().slice(0,220); return `📄 <b>${esc(top.t)}</b><br>${esc(snip)}${snip.length>=220?'…':''}<br>${link(top.h,'اقرأ المزيد')}${sc.length>1?`<br><br>مواضيع ذات صلة: ${sc.slice(1).map(d=>link(d.h,esc(d.t))).join(' · ')}`:''}`; }
  return `لم أجد إجابة دقيقة 🤔 جرّب أحد المواضيع بالأسفل، أو تواصل مع الاتحاد مباشرة من ${link('#/contact','صفحة التواصل')}.`;
}
function botInit(){
  if(document.getElementById('bot')) return;
  document.body.insertAdjacentHTML('beforeend',`<button class="botbtn" id="botBtn" aria-label="المساعد" onclick="botToggle()">🤖</button><div class="bot" id="bot"><div class="bothd"><img src="assets/img/logo-256.png" alt=""><div><b>مساعد جيوتايدو</b><small>متاح دائماً · يجيب من محتوى الموقع</small></div><button onclick="botClose()">✕</button></div><div class="botmsgs" id="botM"></div><div class="botq" id="botQ"></div><form class="botin" onsubmit="botSend(event)"><input id="botI" placeholder="اكتب سؤالك..." autocomplete="off"><button>➤</button></form></div>`);
  const qs=['كيف أسجل؟','البطولات القادمة','التحقق من العضوية','الترتيب الوطني','نظام الأحزمة','التواصل مع الاتحاد'];
  $('#botQ').innerHTML=qs.map(x=>`<button onclick="botAsk('${x}')">${x}</button>`).join('');
  botPush('bt','أهلاً بك في الاتحاد العراقي للجيوتايدو 👋<br>كيف أقدر أساعدك؟');
}
function botPush(who,html){ const m=$('#botM'); m.insertAdjacentHTML('beforeend',`<div class="bm2 ${who}">${html}</div>`); m.scrollTop=m.scrollHeight; }
function botAsk(t){ botPush('me',esc(t)); const ty=document.createElement('div'); ty.className='bm2 bt typing'; ty.innerHTML='<i></i><i></i><i></i>'; $('#botM').appendChild(ty); $('#botM').scrollTop=1e6; setTimeout(()=>{ ty.remove(); botPush('bt',botAnswer(t)); },550); }
function botSend(e){ e.preventDefault(); const v=$('#botI').value.trim(); if(!v) return; $('#botI').value=''; botAsk(v); }
function botToggle(){ $('#bot').classList.toggle('open'); if($('#bot').classList.contains('open')) setTimeout(()=>$('#botI').focus(),200); }
function botClose(){ $('#bot').classList.remove('open'); }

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
function track(h){ try{ const k='jt_t_'+h; if(sessionStorage.getItem(k)) return; sessionStorage.setItem(k,1); const s=S(); if(!s.supabaseUrl) return; const path='/'+(h.split('/')[0]||'')+(h.includes('/')?'/*':'');
  fetch(`${s.supabaseUrl.replace(/\/$/,'')}/rest/v1/rpc/track`,{method:'POST',keepalive:true,headers:{apikey:s.supabaseAnonKey,Authorization:`Bearer ${s.supabaseAnonKey}`,'Content-Type':'application/json'},body:JSON.stringify({p:path})}).catch(()=>{}); }catch{} }
function route(){
  const h=decodeURIComponent(location.hash.replace(/^#\/?/,'')); track(h);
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
