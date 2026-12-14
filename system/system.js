// نظام إدارة الاتحاد والأندية — جيوتايدو
const SB_URL = 'https://pmjkxahogckqgprmlbtx.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBtamt4YWhvZ2NrcWdwcm1sYnR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTYwMzUsImV4cCI6MjExMjc5MjAzNX0.MVvwFQ2EgbHK843cCadqg978nddsHMQXyiVtQe2Mqak';
const sb = supabase.createClient(SB_URL, SB_KEY, {auth:{persistSession:true, storageKey:'jt-system'}});
const $ = s => document.querySelector(s);
const ROLES = {super_admin:'المدير العام',president:'رئيس الاتحاد',secretary:'أمين السر',federation_admin:'إداري الاتحاد',technical:'اللجنة الفنية',referee_committee:'لجنة الحكام',media:'اللجنة الإعلامية',club_admin:'مدير نادٍ',viewer:'بانتظار التفعيل'};
const FED = ['super_admin','president','secretary','federation_admin','technical'];
let ME = null, CLUBS = [], BELT_LIST = [], PAGE = 'dash', SCOPE = '';   // SCOPE = نادٍ مختار عند الاتحاد ('' = الكل)
const isFed = () => FED.includes(ME?.role);
const myClub = () => isFed() ? SCOPE : ME?.club_id;
const clubName = id => CLUBS.find(c=>c.id===id)?.name || '—';
const money = (n,c='IQD') => (+n||0).toLocaleString('en-US') + ' ' + (c==='IQD'?'د.ع':c);
const today = () => new Date().toISOString().slice(0,10);
const addDays = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x.toISOString().slice(0,10); };
const monthStart = () => today().slice(0,8)+'01';
function toast(t,ms=3200){ const e=$('#toast'); e.textContent=t; e.classList.add('show'); clearTimeout(e._t); e._t=setTimeout(()=>e.classList.remove('show'),ms); }
function openM(html){ $('#mbox').innerHTML=html; $('#modal').classList.add('open'); }
function closeM(){ $('#modal').classList.remove('open'); }
const chk = ({data,error}) => { if(error) throw new Error(error.message); return data; };
const run = fn => async (...a) => { try{ await fn(...a); }catch(e){ console.error(e); toast('❌ '+e.message,6000); } };
const fld = (name,label,val='',type='text',extra='') => `<label>${label}<input class="inp" name="${name}" type="${type}" value="${esc(val??'')}" ${extra}></label>`;
const sel = (name,label,opts,val='',extra='') => `<label>${label}<select class="inp" name="${name}" ${extra}><option value="">—</option>${opts.map(o=>Array.isArray(o)?o:[o,o]).map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(val??'')?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const formData = f => Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
const nullify = o => { for(const k in o) if(o[k]==='') o[k]=null; return o; };
function csv(name, rows){
  if(!rows.length) return toast('لا توجد بيانات');
  const keys=Object.keys(rows[0]); const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const s='﻿'+[keys.join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([s],{type:'text/csv;charset=utf-8'})); a.download=`${name}-${today()}.csv`; a.click();
}
function subStatus(paidUntil){
  if(!paidUntil) return ['لا يوجد اشتراك','n'];
  const d=(new Date(paidUntil)-new Date(today()))/864e5;
  if(d<0) return [`متأخر ${Math.ceil(-d)} يوم`,'bad'];
  if(d<=5) return [`ينتهي خلال ${Math.ceil(d)} يوم`,'warn'];
  return ['مدفوع','ok'];
}

/* ================= الدخول ================= */
async function boot(){
  const {data:{session}} = await sb.auth.getSession();
  if(!session) return authView();
  const prof = chk(await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle());
  ME = {...(prof||{}), id:session.user.id, email:session.user.email, role:prof?.role||'viewer'};
  if(ME.role==='viewer' || (ME.role==='club_admin' && !ME.club_id)) return pendingView();
  CLUBS = chk(await sb.from('clubs').select('*').order('name'));
  BELT_LIST = chk(await sb.from('belt_ranks').select('*').order('sort'));
  PAGE = isFed() ? 'dash' : 'dash';
  shell();
}
function authView(mode='login'){
  $('#root').innerHTML=`<div class="card2 auth"><div style="text-align:center"><img src="../assets/img/logo-256.png" style="width:90px;margin:0 auto 8px" alt=""><h2>نظام الاتحاد والأندية</h2><p class="muted">الاتحاد العراقي للجيوتايدو</p></div>
  <div class="auth tabs2" style="margin:14px 0;padding:0"><button class="btn sm ${mode==='login'?'primary':''}" onclick="authView('login')">تسجيل الدخول</button><button class="btn sm ${mode==='signup'?'primary':''}" onclick="authView('signup')">طلب حساب نادٍ</button></div>
  ${mode==='login'?`<form class="fgrid2" style="grid-template-columns:1fr" onsubmit="return doLogin(event)">${fld('email','البريد الإلكتروني','','email','required dir="ltr"')}${fld('password','كلمة السر','','password','required dir="ltr"')}<button class="btn primary" style="justify-content:center">دخول</button><a href="#" class="muted" style="font-size:.85rem;text-align:center" onclick="return resetPw()">نسيت كلمة السر؟</a></form>`
  :`<form class="fgrid2" style="grid-template-columns:1fr" onsubmit="return doSignup(event)">${fld('full_name','اسمك الكامل','','text','required')}${fld('club','اسم النادي / الأكاديمية','','text','required')}${fld('email','البريد الإلكتروني (حقيقي)','','email','required dir="ltr"')}${fld('password','كلمة السر (8 أحرف على الأقل)','','password','required minlength="8" dir="ltr"')}<button class="btn primary" style="justify-content:center">إرسال الطلب</button><p class="muted" style="font-size:.85rem">بعد الإرسال يراجع الاتحاد طلبك ويربط حسابك بناديك.</p></form>`}
  <p id="authMsg" class="muted" style="margin-top:10px"></p></div>`;
}
async function doLogin(e){ e.preventDefault(); const f=formData(e.target); $('#authMsg').textContent='...';
  const {error}=await sb.auth.signInWithPassword({email:f.email,password:f.password});
  if(error){ $('#authMsg').textContent='❌ البريد أو كلمة السر غير صحيحة'; return false; } boot(); return false; }
async function doSignup(e){ e.preventDefault(); const f=formData(e.target); $('#authMsg').textContent='...';
  const {error}=await sb.auth.signUp({email:f.email,password:f.password,options:{data:{full_name:f.full_name,club_request:f.club},emailRedirectTo:location.href.split('#')[0]}});
  $('#authMsg').innerHTML= error?'❌ '+esc(error.message):'✅ تم إرسال الطلب. إذا وصلتك رسالة تأكيد على بريدك افتحها، ثم انتظر تفعيل الاتحاد لحسابك.'; return false; }
async function resetPw(){ const em=prompt('اكتب بريدك الإلكتروني:'); if(!em) return false; await sb.auth.resetPasswordForEmail(em,{redirectTo:location.href.split('#')[0]}); toast('إذا كان البريد مسجلاً ستصلك رسالة لإعادة تعيين كلمة السر'); return false; }
function pendingView(){
  $('#root').innerHTML=`<div class="card2 auth" style="text-align:center"><div style="font-size:3rem">⏳</div><h2>حسابك بانتظار التفعيل</h2><p class="muted">سيقوم الاتحاد بمراجعة طلبك وربط حسابك بناديك. بعدها أعد فتح البرنامج.</p><p class="muted" dir="ltr">${esc(ME.email)}</p><div class="btns mt"><button class="btn" onclick="location.reload()">تحديث</button><button class="btn danger" onclick="logout()">خروج</button></div></div>`;
}
async function logout(){ await sb.auth.signOut(); location.reload(); }
sb.auth.onAuthStateChange((ev)=>{ if(ev==='PASSWORD_RECOVERY'){ const p=prompt('اكتب كلمة السر الجديدة (8 أحرف على الأقل):'); if(p&&p.length>=8) sb.auth.updateUser({password:p}).then(()=>toast('✅ تم تغيير كلمة السر')); } });

/* ================= الإطار ================= */
function navItems(){
  const fed=[['dash','📊','لوحة المعلومات'],['clubs','🏟️','الأندية'],['players','🥋','اللاعبون'],['subs','💳','الاشتراكات'],['attendance','📅','الحضور'],['promotions','🎖️','الترقيات والاختبارات'],['live','🔴','البطولة المباشرة'],['belts','🎗️','سلّم الأحزمة'],['users','👥','المستخدمون والصلاحيات'],['reports','📑','التقارير والتصدير']];
  const club=[['dash','📊','لوحة النادي'],['players','🥋','اللاعبون'],['subs','💳','الاشتراكات والمدفوعات'],['attendance','📅','الحضور والغياب'],['promotions','🎖️','الترقيات والاختبارات'],['reports','📑','التقارير'],['settings','⚙️','إعدادات النادي']];
  return isFed()?fed:club;
}
function shell(){
  $('#root').innerHTML=`<div class="shell"><aside class="side" id="side">
   <div class="brand"><img src="../assets/img/logo-256.png" alt=""><div>${isFed()?'نظام الاتحاد':'نظام النادي'}<small>JIYUTAIDO</small></div></div>
   <div class="who"><b>${esc(ME.full_name||ME.email)}</b>${ROLES[ME.role]}${!isFed()?`<br>🏟️ ${esc(clubName(ME.club_id))}`:''}</div>
   ${isFed()?`<select class="inp" id="scope" style="margin-bottom:8px"><option value="">كل الأندية</option>${CLUBS.map(c=>`<option value="${c.id}" ${c.id===SCOPE?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}
   ${navItems().map(([k,i,l])=>`<button class="nav ${k===PAGE?'on':''}" data-p="${k}">${i} ${l}<span class="cnt" id="cnt_${k}" style="display:none"></span></button>`).join('')}
   <div style="margin-top:auto;display:flex;flex-direction:column;gap:4px"><a class="nav" href="../" target="_blank">🌐 الموقع الرسمي</a><button class="nav" onclick="toggleTh()">🌓 الوضع الليلي/النهاري</button><button class="nav" onclick="logout()">🚪 خروج</button></div></aside>
   <main class="mainx"><div class="top"><button class="ibtn mob" onclick="$('#side').classList.toggle('open')">☰</button><h1 id="ttl"></h1><div id="acts" class="acts"></div></div><div id="pg"></div></main></div>`;
  document.querySelectorAll('.side .nav[data-p]').forEach(b=>b.onclick=()=>go(b.dataset.p));
  if($('#scope')) $('#scope').onchange=e=>{ SCOPE=e.target.value; go(PAGE); };
  go(PAGE); badges();
}
function toggleTh(){ const n=document.documentElement.dataset.theme==='light'?'dark':'light'; document.documentElement.dataset.theme=n; localStorage.setItem('jt_theme',n); }
function go(p){ PAGE=p; document.querySelectorAll('.side .nav[data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===p)); $('#side')?.classList.remove('open');
  const [, ,title]=navItems().find(x=>x[0]===p)||[]; $('#ttl').textContent=title||''; $('#acts').innerHTML=''; $('#pg').innerHTML='<div class="skel"></div>'; run(VIEWS[p])(); }
async function badges(){ try{ let q=sb.from('promotions').select('id',{count:'exact',head:true}).eq('status','pending'); if(!isFed()) q=q.eq('club_id',ME.club_id); const {count}=await q; const e=$('#cnt_promotions'); if(e&&count){ e.textContent=count; e.style.display=''; } }catch{} }
const scoped = q => myClub() ? q.eq('club_id',myClub()) : q;

/* ================= لوحة المعلومات ================= */
const VIEWS = {};
VIEWS.dash = async () => {
  const pl = chk(await scoped(sb.from('player_status').select('id,full_name,club_id,active,paid_until,membership_status')));
  const pay = chk(await scoped(sb.from('payments').select('amount,club_id,created_at')).gte('created_at',monthStart()));
  const att = chk(await scoped(sb.from('attendance').select('status,player_id')).eq('day',today()));
  const pend = chk(await scoped(sb.from('promotions').select('id,player_id,to_belt,created_at,club_id')).eq('status','pending'));
  const active=pl.filter(p=>p.active!==false), overdue=active.filter(p=>subStatus(p.paid_until)[1]==='bad'), none=active.filter(p=>!p.paid_until);
  const income=pay.reduce((s,x)=>s+(+x.amount||0),0), present=att.filter(a=>a.status==='حاضر'||a.status==='متأخر').length;
  let html=`<div class="kpis">
   ${isFed()&&!SCOPE?`<div class="kpi"><b>${CLUBS.length}</b><span>نادٍ</span></div>`:''}
   <div class="kpi"><b>${pl.length}</b><span>لاعب مسجّل</span></div><div class="kpi green"><b>${active.length}</b><span>لاعب فعّال</span></div>
   <div class="kpi"><b>${money(income)}</b><span>إيرادات هذا الشهر</span></div><div class="kpi red"><b>${overdue.length}</b><span>اشتراك متأخر</span></div>
   <div class="kpi"><b>${present}/${active.length}</b><span>حضور اليوم</span></div><div class="kpi"><b>${pend.length}</b><span>طلب ترقية بانتظار الاعتماد</span></div></div>`;
  if(isFed()&&!SCOPE){
    html+=`<div class="card2"><h3>الأندية</h3><div class="tw"><table class="t"><thead><tr><th>النادي</th><th>المحافظة</th><th>اللاعبون</th><th>فعّال</th><th>متأخر</th><th>إيراد الشهر</th><th>الحالة</th></tr></thead><tbody>${CLUBS.map(c=>{const p=pl.filter(x=>x.club_id===c.id), a=p.filter(x=>x.active!==false);
      return `<tr style="cursor:pointer" onclick="SCOPE='${c.id}';$('#scope').value='${c.id}';go('dash')"><td><b>${esc(c.name)}</b></td><td>${esc(c.governorate||'')}</td><td>${p.length}</td><td>${a.length}</td><td>${a.filter(x=>subStatus(x.paid_until)[1]==='bad').length}</td><td>${money(pay.filter(x=>x.club_id===c.id).reduce((s,x)=>s+(+x.amount||0),0))}</td><td>${statusSt(c.status)}</td></tr>`}).join('')||'<tr><td colspan="7">لا توجد أندية بعد — أضفها من «الأندية»</td></tr>'}</tbody></table></div></div>`;
  }
  html+=`<div class="fgrid2" style="gap:18px;align-items:start"><div class="card2"><h3>⚠️ اشتراكات متأخرة (${overdue.length+none.length})</h3>${[...overdue,...none].slice(0,12).map(p=>`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(p.full_name)} ${isFed()&&!SCOPE?`<small class="muted">· ${esc(clubName(p.club_id))}</small>`:''}</span><span class="st ${subStatus(p.paid_until)[1]}">${subStatus(p.paid_until)[0]}</span></div>`).join('')||'<p class="muted">لا يوجد 👍</p>'}${overdue.length+none.length?`<button class="btn sm mt" onclick="go('subs')">إدارة الاشتراكات ←</button>`:''}</div>
   <div class="card2"><h3>🎖️ طلبات ترقية معلّقة</h3>${pend.slice(0,10).map(r=>`<div style="padding:6px 0;border-bottom:1px solid var(--line)">${esc(pl.find(p=>p.id===r.player_id)?.full_name||'')} ← <b>${esc(r.to_belt)}</b> <small class="muted">${fmtDate(r.created_at)}</small></div>`).join('')||'<p class="muted">لا يوجد</p>'}${pend.length?`<button class="btn sm mt" onclick="go('promotions')">عرض ←</button>`:''}</div></div>`;
  $('#pg').innerHTML=html;
};
const statusSt = s => s?`<span class="st ${/معتمد|فعّالة/.test(s)?'ok':/موقوف|منتهية/.test(s)?'bad':'warn'}">${esc(s)}</span>`:'';

/* ================= الأندية (الاتحاد) ================= */
VIEWS.clubs = async () => {
  CLUBS = chk(await sb.from('clubs').select('*').order('name'));
  const counts = chk(await sb.from('players').select('club_id'));
  $('#acts').innerHTML=`<button class="btn primary" onclick="clubForm()">+ نادٍ جديد</button>`;
  $('#pg').innerHTML=`<div class="tw"><table class="t"><thead><tr><th>النادي</th><th>المحافظة</th><th>المدرب</th><th>الهاتف</th><th>اللاعبون</th><th>الاشتراك</th><th>الحالة</th><th></th></tr></thead><tbody>${CLUBS.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.governorate||'')}</td><td>${esc(c.head_coach||'')}</td><td dir="ltr">${esc(c.phone||'')}</td><td>${counts.filter(x=>x.club_id===c.id).length}</td><td>${money(c.fee_amount,c.currency)} / ${c.fee_days} يوم</td><td>${statusSt(c.status)}</td><td><button class="btn sm" onclick="clubForm('${c.id}')">تعديل</button></td></tr>`).join('')||'<tr><td colspan="8">لا توجد أندية</td></tr>'}</tbody></table></div>`;
};
function clubForm(id){
  const c=CLUBS.find(x=>x.id===id)||{status:'معتمد',fee_days:30,currency:'IQD'};
  openM(`<h2>${id?'تعديل نادٍ':'نادٍ جديد'}</h2><form class="fgrid2" onsubmit="return saveClub(event,'${id||''}')">${fld('name','اسم النادي *',c.name,'text','required')}${sel('governorate','المحافظة',GOVS,c.governorate)}${fld('address','العنوان',c.address)}${fld('head_coach','المدرب الرئيسي',c.head_coach)}${fld('phone','الهاتف',c.phone,'text','dir="ltr"')}${fld('email','البريد',c.email,'email','dir="ltr"')}${fld('fee_amount','مبلغ الاشتراك',c.fee_amount,'number','min="0"')}${fld('fee_days','مدة الاشتراك (أيام)',c.fee_days,'number','min="1"')}${sel('currency','العملة',[['IQD','دينار عراقي'],['USD','دولار']],c.currency)}${sel('status','حالة الاعتماد',['معتمد','قيد التحقق','موقوف'],c.status)}<label class="full">ملاحظات<textarea class="inp" name="notes">${esc(c.notes||'')}</textarea></label><div class="mfoot full"><button class="btn primary">حفظ</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`);
}
const saveClub = run(async (e,id) => { e.preventDefault(); const d=nullify(formData(e.target)); d.fee_amount=+d.fee_amount||0; d.fee_days=+d.fee_days||30;
  chk(id ? await sb.from('clubs').update(d).eq('id',id) : await sb.from('clubs').insert(d)); closeM(); toast('✅ تم الحفظ'); CLUBS=chk(await sb.from('clubs').select('*').order('name')); go('clubs'); });

/* ================= اللاعبون ================= */
let PL = [];
VIEWS.players = async () => {
  PL = chk(await scoped(sb.from('player_status').select('*')).order('full_name'));
  $('#acts').innerHTML=`${(!isFed()||SCOPE||isFed())?`<button class="btn primary" onclick="playerForm()">+ لاعب جديد</button>`:''}<button class="btn" onclick="csv('players',PL.map(p=>({رقم_العضوية:p.member_id,الاسم:p.full_name,الإنجليزي:p.full_name_en,النادي:p.club_name,الحزام:p.belt_color,المرتبة:p.belt_rank,رقم_المرتبة:p.rank_no,الوزن:p.weight,الهاتف:p.phone,الحالة:p.membership_status,مدفوع_حتى:p.paid_until})))">⬇️ Excel</button>`;
  const belts=[...new Set(PL.map(p=>p.belt_color).filter(Boolean))];
  $('#pg').innerHTML=`<div class="chips"><input class="search" id="q" placeholder="بحث بالاسم أو رقم العضوية أو الهاتف..."><select class="search" id="fb" style="max-width:160px"><option value="">كل الأحزمة</option>${belts.map(b=>`<option>${esc(b)}</option>`).join('')}</select><select class="search" id="fa" style="max-width:150px"><option value="1">الفعّالون</option><option value="0">غير الفعّالين</option><option value="">الكل</option></select></div><div class="tw"><table class="t"><thead><tr><th></th><th>الاسم</th><th>رقم العضوية</th>${isFed()&&!SCOPE?'<th>النادي</th>':''}<th>الحزام</th><th>رقم المرتبة</th><th>الوزن</th><th>الاشتراك</th><th>العضوية</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  const draw=()=>{ const q=$('#q').value.trim().toLowerCase(), b=$('#fb').value, a=$('#fa').value;
    const l=PL.filter(p=>(!q||[p.full_name,p.full_name_en,p.member_id,p.phone].join(' ').toLowerCase().includes(q))&&(!b||p.belt_color===b)&&(a===''||String(p.active!==false?1:0)===a));
    $('#tb').innerHTML=l.map(p=>{const [st,c]=subStatus(p.paid_until); return `<tr><td><img class="av" src="${esc(p.photo_url||'../assets/img/favicon.png')}"></td><td><b>${esc(p.full_name)}</b><div class="muted" style="font-size:.8rem">${esc(p.phone||'')}</div></td><td dir="ltr">${esc(p.member_id)}</td>${isFed()&&!SCOPE?`<td>${esc(p.club_name||'')}</td>`:''}<td><span class="belt-pill"><i style="background:${beltBg({beltColor:p.belt_color})}"></i>${esc(p.belt_color||'')} ${esc(p.belt_rank||'')}</span></td><td>${p.rank_no??''}</td><td>${esc(p.weight||'')}</td><td><span class="st ${c}">${st}</span></td><td>${statusSt(p.membership_status)}</td><td class="acts"><button class="btn sm" onclick="playerForm('${p.id}')">تعديل</button><button class="btn sm" onclick="payForm('${p.id}')">💳</button></td></tr>`}).join('')||'<tr><td colspan="10">لا يوجد لاعبون</td></tr>'; };
  ['#q','#fb','#fa'].forEach(s=>$(s).oninput=draw); draw();
};
function playerForm(id){
  const p=PL.find(x=>x.id===id)||{active:true,joined_at:today()};
  const fed=isFed();
  const beltOpts=[...new Set([...BELT_LIST.map(b=>b.color),...Object.keys(BELTS)])];
  openM(`<h2>${id?'تعديل لاعب':'لاعب جديد'}</h2><form class="fgrid2" onsubmit="return savePlayer(event,'${id||''}')">
   <div class="full" style="display:flex;gap:14px;align-items:center"><img id="phv" src="${esc(p.photo_url||'../assets/img/favicon.png')}" style="width:80px;height:80px;border-radius:50%;object-fit:cover;background:var(--ink-3)"><label style="flex:1">الصورة الشخصية<input class="inp" type="file" name="photo" accept="image/*" onchange="$('#phv').src=URL.createObjectURL(this.files[0])"></label></div>
   ${fld('full_name','الاسم الكامل *',p.full_name,'text','required')}${fld('full_name_en','الاسم بالإنجليزي',p.full_name_en,'text','dir="ltr"')}${fld('dob','تاريخ الميلاد',p.dob,'date')}${sel('gender','الجنس',['ذكر','أنثى'],p.gender)}
   ${sel('governorate','المحافظة',GOVS,p.governorate)}${fld('phone','الهاتف',p.phone,'text','dir="ltr"')}${fld('guardian','ولي الأمر (للقاصرين)',p.guardian)}${fld('coach','المدرب',p.coach)}
   ${fld('weight','الفئة الوزنية',p.weight)}${fld('age_category','الفئة العمرية',p.age_category)}${fld('joined_at','تاريخ الانتساب',p.joined_at,'date')}
   <label>الحالة<select class="inp" name="active"><option value="1" ${p.active!==false?'selected':''}>فعّال</option><option value="0" ${p.active===false?'selected':''}>متوقف</option></select></label>
   ${fed?`<div class="full card2" style="margin:6px 0;background:var(--ink)"><b>🔒 حقول يعتمدها الاتحاد</b><div class="fgrid2 mt" style="margin-top:10px">${sel('club_id','النادي',CLUBS.map(c=>[c.id,c.name]),p.club_id||SCOPE)}${sel('belt_color','لون الحزام',beltOpts,p.belt_color)}${fld('belt_rank','المرتبة (دان/كيو)',p.belt_rank)}${fld('rank_no','رقم المرتبة',p.rank_no,'number')}${sel('membership_status','حالة العضوية',['فعّالة','قيد التحقق','منتهية','موقوفة'],p.membership_status)}${fld('membership_expiry','انتهاء العضوية',p.membership_expiry,'date')}<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="national_team" ${p.national_team?'checked':''}> المنتخب الوطني</label></div></div>`
   : (!id?`<div class="full card2" style="margin:6px 0;background:var(--ink)"><b>🎗️ الحزام الحالي للاعب</b><p class="muted" style="font-size:.82rem">يُرسل تلقائياً كطلب اعتماد للاتحاد.</p><div class="fgrid2">${sel('init_belt','لون الحزام',beltOpts,'')}${fld('init_rank','المرتبة','')}</div></div>`:`<div class="full muted" style="font-size:.85rem">🔒 الحزام: <b>${esc(p.belt_color||'—')} ${esc(p.belt_rank||'')}</b> — رقم المرتبة: <b>${p.rank_no??'—'}</b> (تُعدَّل عبر طلب ترقية)</div>`)}
   <label class="full">ملاحظات<textarea class="inp" name="notes">${esc(p.notes||'')}</textarea></label>
   <div class="mfoot full"><button class="btn primary">حفظ</button><button type="button" class="btn" onclick="closeM()">إلغاء</button>${id&&fed?`<button type="button" class="btn danger" style="margin-inline-start:auto" onclick="delPlayer('${id}')">حذف</button>`:''}</div></form>`);
}
async function resizeImg(file,max=600){ const i=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=URL.createObjectURL(file)}); const s=Math.min(1,max/Math.max(i.width,i.height)); const c=document.createElement('canvas'); c.width=Math.round(i.width*s); c.height=Math.round(i.height*s); c.getContext('2d').drawImage(i,0,0,c.width,c.height); return new Promise(ok=>c.toBlob(ok,'image/webp',.85)); }
const savePlayer = run(async (e,id) => {
  e.preventDefault(); const btn=e.target.querySelector('.btn.primary'); btn.disabled=true;
  try{
    const f=formData(e.target), photo=f.photo; delete f.photo; const ib=f.init_belt, ir=f.init_rank; delete f.init_belt; delete f.init_rank;
    const d=nullify(f); d.active=d.active!=='0'; if('rank_no' in d) d.rank_no=d.rank_no?+d.rank_no:null; if(isFed()) d.national_team=!!e.target.national_team?.checked;
    if(!isFed()) delete d.club_id;
    if(photo&&photo.size){ const blob=await resizeImg(photo); const path=`${myClub()||d.club_id||'x'}/${crypto.randomUUID()}.webp`; chk(await sb.storage.from('players').upload(path,blob,{contentType:'image/webp',upsert:true})); d.photo_url=sb.storage.from('players').getPublicUrl(path).data.publicUrl; }
    let row;
    if(id) row=chk(await sb.from('players').update(d).eq('id',id).select().single());
    else row=chk(await sb.from('players').insert(d).select().single());
    if(!id&&ib&&!isFed()) chk(await sb.from('promotions').insert({club_id:ME.club_id,player_id:row.id,to_belt:ib,to_rank:ir||null,notes:'الحزام الحالي عند التسجيل'}));
    closeM(); toast(`✅ تم الحفظ — رقم العضوية ${row.member_id}`); go('players'); badges();
  } finally { btn.disabled=false; }
});
const delPlayer = run(async id => { if(!confirm('حذف اللاعب وكل مدفوعاته وحضوره نهائياً؟')) return; chk(await sb.from('players').delete().eq('id',id)); closeM(); toast('🗑️ تم الحذف'); go('players'); });

/* ================= الاشتراكات ================= */
VIEWS.subs = async () => {
  PL = chk(await scoped(sb.from('player_status').select('*')).eq('active',true).order('full_name'));
  const pays = chk(await scoped(sb.from('payments').select('*')).order('created_at',{ascending:false}).limit(300));
  $('#acts').innerHTML=`<button class="btn" onclick="csv('payments',PAYS.map(x=>({رقم_الإيصال:x.receipt_no,اللاعب:plName(x.player_id),النادي:clubName(x.club_id),المبلغ:x.amount,من:x.period_start,إلى:x.period_end,الطريقة:x.method,التاريخ:x.created_at.slice(0,10)})))">⬇️ تصدير المدفوعات</button>`;
  window.PAYS=pays;
  const late=PL.filter(p=>['bad','n'].includes(subStatus(p.paid_until)[1])), month=pays.filter(x=>x.created_at>=monthStart());
  $('#pg').innerHTML=`<div class="kpis"><div class="kpi"><b>${money(month.reduce((s,x)=>s+(+x.amount||0),0))}</b><span>إيرادات هذا الشهر (${month.length} دفعة)</span></div><div class="kpi red"><b>${late.length}</b><span>متأخر / بدون اشتراك</span></div><div class="kpi green"><b>${PL.length-late.length}</b><span>مدفوع</span></div></div>
  <div class="card2"><div class="chips" style="margin-bottom:12px"><input class="search" id="sq" placeholder="بحث..."><select class="search" id="sf" style="max-width:200px"><option value="">الكل</option><option value="bad">المتأخرون</option><option value="n">بدون اشتراك</option><option value="warn">ينتهي قريباً</option><option value="ok">المدفوع</option></select></div>
  <div class="tw"><table class="t"><thead><tr><th>اللاعب</th>${isFed()&&!SCOPE?'<th>النادي</th>':''}<th>مبلغ الاشتراك</th><th>مدفوع حتى</th><th>الحالة</th><th></th></tr></thead><tbody id="stb"></tbody></table></div></div>
  <div class="card2"><h3>آخر المدفوعات</h3><div class="tw"><table class="t"><thead><tr><th>#</th><th>اللاعب</th><th>المبلغ</th><th>الفترة</th><th>الطريقة</th><th>التاريخ</th><th></th></tr></thead><tbody>${pays.slice(0,50).map(x=>`<tr><td>${x.receipt_no}</td><td>${esc(plName(x.player_id))}</td><td>${money(x.amount)}</td><td>${x.period_start} ← ${x.period_end}</td><td>${esc(x.method||'')}</td><td>${fmtDate(x.created_at)}</td><td><button class="btn sm" onclick="receipt('${x.id}')">🧾 إيصال</button></td></tr>`).join('')||'<tr><td colspan="7">لا توجد مدفوعات</td></tr>'}</tbody></table></div></div>`;
  const draw=()=>{ const q=$('#sq').value.trim(), f=$('#sf').value; $('#stb').innerHTML=PL.filter(p=>(!q||p.full_name.includes(q))&&(!f||subStatus(p.paid_until)[1]===f)).map(p=>{const [st,c]=subStatus(p.paid_until); return `<tr><td><b>${esc(p.full_name)}</b> <small class="muted" dir="ltr">${esc(p.phone||'')}</small></td>${isFed()&&!SCOPE?`<td>${esc(p.club_name||'')}</td>`:''}<td>${money(p.fee_amount,p.currency)}</td><td>${p.paid_until?fmtDate(p.paid_until):'—'}</td><td><span class="st ${c}">${st}</span></td><td class="acts"><button class="btn sm primary" onclick="payForm('${p.id}')">💳 تسجيل دفعة</button>${p.phone&&c!=='ok'?`<a class="btn sm" target="_blank" href="https://wa.me/${p.phone.replace(/\D/g,'').replace(/^0/,'964')}?text=${encodeURIComponent(`مرحباً ${p.full_name}، نود تذكيركم بتجديد اشتراك ${p.club_name||'النادي'}. شكراً لكم.`)}">💬 تذكير</a>`:''}</td></tr>`}).join('')||'<tr><td colspan="6">لا يوجد</td></tr>'; };
  $('#sq').oninput=draw; $('#sf').onchange=draw; draw();
};
const plName = id => PL.find(p=>p.id===id)?.full_name || '';
function payForm(pid){
  const p=PL.find(x=>x.id===pid); if(!p) return;
  const start = p.paid_until && p.paid_until>=today() ? addDays(p.paid_until,1) : today();
  const days=p.fee_days||30;
  openM(`<h2>💳 تسجيل دفعة — ${esc(p.full_name)}</h2><form class="fgrid2" onsubmit="return savePay(event,'${pid}')">${fld('amount','المبلغ *',p.fee_amount||0,'number','required min="0"')}${fld('periods','عدد الفترات',1,'number',`min="1" oninput="this.form.period_end.value=addDays(this.form.period_start.value,${days}*this.value-1)"`)}${fld('period_start','من تاريخ',start,'date','required')}${fld('period_end','إلى تاريخ',addDays(start,days-1),'date','required')}${sel('method','طريقة الدفع',['نقداً','تحويل','زين كاش','آسيا حوالة','بطاقة'],'نقداً')}${fld('note','ملاحظة')}<p class="full muted" style="font-size:.85rem">الاشتراك الحالي: ${money(p.fee_amount,p.currency)} لكل ${days} يوم ${p.paid_until?`— مدفوع حتى ${fmtDate(p.paid_until)}`:''}</p><div class="mfoot full"><button class="btn primary">حفظ وإصدار إيصال</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`);
}
const savePay = run(async (e,pid) => { e.preventDefault(); const f=formData(e.target), p=PL.find(x=>x.id===pid);
  const row=chk(await sb.from('payments').insert({club_id:p.club_id,player_id:pid,amount:+f.amount,period_start:f.period_start,period_end:f.period_end,method:f.method,note:f.note||null}).select().single());
  window.PAYS=[row,...(window.PAYS||[])]; toast('✅ تم تسجيل الدفعة'); receipt(row.id); if(PAGE==='subs') VIEWS.subs(); });
function receipt(id){
  const x=(window.PAYS||[]).find(r=>r.id===id); if(!x) return; const c=CLUBS.find(k=>k.id===x.club_id)||{};
  openM(`<div class="printable"><div class="receipt"><div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #E6B800;padding-bottom:12px"><img src="../assets/img/logo-256.png" style="width:60px" alt=""><div><h2 style="margin:0">إيصال استلام اشتراك</h2><div>${esc(c.name||'')} — الاتحاد العراقي للجيوتايدو</div></div><div style="margin-inline-start:auto;text-align:center"><small>رقم الإيصال</small><h2 style="margin:0">${x.receipt_no}</h2></div></div>
  <table><tr><td>اسم اللاعب</td><td><b>${esc(plName(x.player_id))}</b></td></tr><tr><td>المبلغ</td><td><b>${money(x.amount,c.currency)}</b></td></tr><tr><td>الفترة</td><td>${x.period_start} إلى ${x.period_end}</td></tr><tr><td>طريقة الدفع</td><td>${esc(x.method||'')}</td></tr><tr><td>التاريخ</td><td>${new Date(x.created_at).toLocaleString('ar-IQ')}</td></tr>${x.note?`<tr><td>ملاحظة</td><td>${esc(x.note)}</td></tr>`:''}</table>
  <div style="display:flex;justify-content:space-between;margin-top:30px"><span>توقيع المستلم: ..................</span><span>ختم النادي</span></div></div></div><div class="mfoot"><button class="btn primary" onclick="print()">🖨️ طباعة</button><button class="btn" onclick="closeM()">إغلاق</button></div>`);
}

/* ================= الحضور ================= */
VIEWS.attendance = async () => {
  if(isFed()&&!SCOPE){ $('#pg').innerHTML=`<div class="card2">اختر نادياً من القائمة الجانبية لعرض الحضور.</div>`; return; }
  $('#pg').innerHTML=`<div class="card2"><div class="chips"><label>اليوم <input type="date" class="inp" id="ad" value="${today()}" style="width:auto;display:inline-block"></label><button class="btn sm" onclick="markAll('حاضر')">✔ الكل حاضر</button><button class="btn sm" onclick="markAll('غائب')">✖ الكل غائب</button><button class="btn primary" id="asave">💾 حفظ الحضور</button></div><div class="tw"><table class="t"><thead><tr><th>اللاعب</th><th>الحالة</th><th>نسبة حضور الشهر</th></tr></thead><tbody id="atb"></tbody></table></div></div>`;
  PL = chk(await sb.from('players').select('id,full_name,photo_url').eq('club_id',myClub()).eq('active',true).order('full_name'));
  const load = async () => {
    const d=$('#ad').value, day=chk(await sb.from('attendance').select('player_id,status').eq('club_id',myClub()).eq('day',d));
    const mon=chk(await sb.from('attendance').select('player_id,status').eq('club_id',myClub()).gte('day',d.slice(0,8)+'01').lte('day',d));
    $('#atb').innerHTML=PL.map(p=>{ const cur=day.find(a=>a.player_id===p.id)?.status||'', m=mon.filter(a=>a.player_id===p.id), pr=m.length?Math.round(m.filter(a=>a.status!=='غائب').length/m.length*100):null;
      return `<tr data-id="${p.id}"><td><img class="av" src="${esc(p.photo_url||'../assets/img/favicon.png')}" style="vertical-align:middle"> <b>${esc(p.full_name)}</b></td><td><div class="seg">${['حاضر','غائب','متأخر','مجاز'].map(s=>`<button type="button" data-v="${s}" class="${cur===s?'on':''}">${s}</button>`).join('')}</div></td><td style="min-width:140px">${pr===null?'<span class="muted">—</span>':`<div class="bar2"><i style="width:${pr}%"></i></div><small>${pr}% (${m.length} يوم)</small>`}</td></tr>`; }).join('')||'<tr><td colspan="3">لا يوجد لاعبون فعّالون</td></tr>';
    document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ b.parentNode.querySelectorAll('button').forEach(x=>x.classList.remove('on')); b.classList.add('on'); });
  };
  $('#ad').onchange=run(load); $('#asave').onclick=run(async()=>{ const d=$('#ad').value; const rows=[...document.querySelectorAll('#atb tr[data-id]')].map(tr=>({club_id:myClub(),player_id:tr.dataset.id,day:d,status:tr.querySelector('.seg .on')?.dataset.v})).filter(r=>r.status);
    if(!rows.length) return toast('لم يتم تحديد أي حضور'); chk(await sb.from('attendance').upsert(rows,{onConflict:'player_id,day'})); toast(`✅ تم حفظ حضور ${rows.length} لاعب`); load(); });
  await load();
};
function markAll(s){ document.querySelectorAll('#atb .seg').forEach(g=>{ g.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===s)); }); }

/* ================= الترقيات ================= */
VIEWS.promotions = async () => {
  const rows = chk(await scoped(sb.from('promotions').select('*')).order('created_at',{ascending:false}).limit(300));
  PL = chk(await scoped(sb.from('players').select('id,full_name,belt_color,belt_rank,rank_no,club_id')).order('full_name'));
  if(!isFed()||SCOPE) $('#acts').innerHTML=`<button class="btn primary" onclick="promoForm()">+ طلب ترقية / نتيجة اختبار</button>`;
  const tr=r=>{ const p=PL.find(x=>x.id===r.player_id)||{}; return `<tr><td><b>${esc(p.full_name||'')}</b>${isFed()&&!SCOPE?`<div class="muted" style="font-size:.8rem">${esc(clubName(r.club_id))}</div>`:''}</td><td>${esc(r.from_belt||p.belt_color||'—')} ${esc(r.from_rank||'')}</td><td><b>${esc(r.to_belt)}</b> ${esc(r.to_rank||'')} ${r.to_rank_no?`<small>#${r.to_rank_no}</small>`:''}</td><td>${r.exam_date?fmtDate(r.exam_date):'—'} ${r.score!=null?`<small>(${r.score})</small>`:''}</td><td>${{pending:'<span class="st warn">بانتظار الاعتماد</span>',approved:'<span class="st ok">معتمد</span>',rejected:'<span class="st bad">مرفوض</span>'}[r.status]}${r.admin_note?`<div class="muted" style="font-size:.8rem">${esc(r.admin_note)}</div>`:''}</td><td class="acts">${isFed()&&r.status==='pending'?`<button class="btn sm primary" onclick="reviewPromo('${r.id}',true)">✅ اعتماد</button><button class="btn sm danger" onclick="reviewPromo('${r.id}',false)">رفض</button>`:''}</td></tr>`; };
  const pend=rows.filter(r=>r.status==='pending'), done=rows.filter(r=>r.status!=='pending');
  $('#pg').innerHTML=`<div class="card2"><h3>بانتظار الاعتماد (${pend.length})</h3><div class="tw"><table class="t"><thead><tr><th>اللاعب</th><th>من</th><th>إلى</th><th>الاختبار</th><th>الحالة</th><th></th></tr></thead><tbody>${pend.map(tr).join('')||'<tr><td colspan="6">لا يوجد</td></tr>'}</tbody></table></div></div><div class="card2"><h3>السجل</h3><div class="tw"><table class="t"><tbody>${done.map(tr).join('')||'<tr><td>لا يوجد</td></tr>'}</tbody></table></div></div>`;
};
function promoForm(){
  const beltOpts=[...new Set([...BELT_LIST.map(b=>b.color),...Object.keys(BELTS)])];
  openM(`<h2>🎖️ طلب ترقية / نتيجة اختبار حزام</h2><form class="fgrid2" onsubmit="return savePromo(event)">${sel('player_id','اللاعب *',PL.map(p=>[p.id,`${p.full_name} — ${p.belt_color||'بدون حزام'} ${p.belt_rank||''}`]),'','required')}${sel('to_belt','الحزام الجديد *',beltOpts,'','required')}${fld('to_rank','المرتبة الجديدة (دان/كيو)')}${fld('to_rank_no','رقم المرتبة المقترح','','number')}${fld('exam_date','تاريخ الاختبار',today(),'date')}${fld('score','الدرجة','','number','step="0.1"')}<label class="full">ملاحظات المدرب / لجنة الاختبار<textarea class="inp" name="notes"></textarea></label><div class="mfoot full"><button class="btn primary">إرسال للاتحاد</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`);
}
const savePromo = run(async e => { e.preventDefault(); const f=nullify(formData(e.target)); const p=PL.find(x=>x.id===f.player_id);
  chk(await sb.from('promotions').insert({...f,club_id:p.club_id,from_belt:p.belt_color,from_rank:p.belt_rank,to_rank_no:f.to_rank_no?+f.to_rank_no:null,score:f.score!=null?+f.score:null}));
  closeM(); toast('✅ أُرسل الطلب للاتحاد'); go('promotions'); badges(); });
const reviewPromo = run(async (id,ok) => { const note=prompt(ok?'ملاحظة الاعتماد (اختياري):':'سبب الرفض:'); if(note===null) return;
  chk(await sb.rpc('review_promotion',{pid:id,approve:ok,note:note||null})); toast(ok?'✅ تم الاعتماد وتحديث حزام اللاعب':'تم الرفض'); go('promotions'); badges(); });

/* ================= سلّم الأحزمة ================= */
VIEWS.belts = async () => {
  const b = chk(await sb.from('belt_ranks').select('*').order('sort')); BELT_LIST=b;
  $('#acts').innerHTML=`<button class="btn primary" onclick="beltForm()">+ إضافة</button>`;
  $('#pg').innerHTML=`<div class="card2"><p class="muted">حدّد هنا الأحزمة والمراتب المعتمدة رسمياً من اللجنة الفنية، فتظهر للأندية في طلبات الترقية.</p><div class="tw mt"><table class="t"><thead><tr><th>الترتيب</th><th>الحزام</th><th>المرتبة</th><th>أقل مدة (شهر)</th><th>ملاحظات</th><th></th></tr></thead><tbody>${b.map(x=>`<tr><td>${x.sort}</td><td><span class="belt-pill"><i style="background:${beltBg({beltColor:x.color})}"></i>${esc(x.color)}</span></td><td>${esc(x.rank_label||'')}</td><td>${x.min_months??''}</td><td>${esc(x.notes||'')}</td><td class="acts"><button class="btn sm" onclick="beltForm(${x.id})">تعديل</button><button class="btn sm danger" onclick="delBelt(${x.id})">حذف</button></td></tr>`).join('')||'<tr><td colspan="6">لم تُحدَّد الأحزمة بعد</td></tr>'}</tbody></table></div></div>`;
};
function beltForm(id){ const x=BELT_LIST.find(b=>b.id===id)||{sort:BELT_LIST.length+1};
  openM(`<h2>حزام / مرتبة</h2><form class="fgrid2" onsubmit="return saveBelt(event,${id||0})">${fld('color','لون الحزام *',x.color,'text','required list="bl"')}<datalist id="bl">${Object.keys(BELTS).map(b=>`<option value="${b}">`).join('')}</datalist>${fld('rank_label','المرتبة (مثل: كيو 5 / دان 1)',x.rank_label)}${fld('sort','الترتيب',x.sort,'number')}${fld('min_months','أقل مدة قبل الترقية (أشهر)',x.min_months,'number')}<label class="full">شروط / ملاحظات<textarea class="inp" name="notes">${esc(x.notes||'')}</textarea></label><div class="mfoot full"><button class="btn primary">حفظ</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`); }
const saveBelt = run(async (e,id) => { e.preventDefault(); const d=nullify(formData(e.target)); d.sort=+d.sort||0; d.min_months=d.min_months?+d.min_months:null; chk(id?await sb.from('belt_ranks').update(d).eq('id',id):await sb.from('belt_ranks').insert(d)); closeM(); go('belts'); });
const delBelt = run(async id => { if(!confirm('حذف؟')) return; chk(await sb.from('belt_ranks').delete().eq('id',id)); go('belts'); });

/* ================= المستخدمون ================= */
VIEWS.users = async () => {
  const u = chk(await sb.rpc('list_users'));
  const canEdit = ME.role==='super_admin';
  $('#pg').innerHTML=`<div class="card2"><p class="muted">مدير النادي يطلب حساباً من شاشة الدخول («طلب حساب نادٍ»)، ثم تربطه هنا بناديه وتعطيه الصلاحية.</p>${!canEdit?'<p class="st warn">التعديل متاح للمدير العام فقط</p>':''}</div>
  <div class="tw"><table class="t"><thead><tr><th>المستخدم</th><th>طلب التسجيل</th><th>الصلاحية</th><th>النادي</th><th></th></tr></thead><tbody>${u.map(x=>`<tr><td><b>${esc(x.full_name||'')}</b><div class="muted" dir="ltr" style="font-size:.82rem;text-align:start">${esc(x.email)}</div></td><td>${fmtDate(x.created_at)}</td>
  <td><select class="inp" id="r_${x.id}" ${canEdit&&x.id!==ME.id?'':'disabled'}>${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${k===x.role?'selected':''}>${v}</option>`).join('')}</select></td>
  <td><select class="inp" id="c_${x.id}" ${canEdit?'':'disabled'}><option value="">—</option>${CLUBS.map(c=>`<option value="${c.id}" ${c.id===x.club_id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></td>
  <td>${canEdit?`<button class="btn sm primary" onclick="saveUser('${x.id}')">حفظ</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
};
const saveUser = run(async id => { const role=$('#r_'+id).value, club_id=$('#c_'+id).value||null; if(role==='club_admin'&&!club_id) return toast('اختر النادي لمدير النادي');
  chk(await sb.from('profiles').update({role,club_id}).eq('id',id)); toast('✅ تم تحديث الصلاحية'); });

/* ================= التقارير ================= */
VIEWS.reports = async () => {
  const from=monthStart(), to=today();
  $('#pg').innerHTML=`<div class="card2"><h3>تقرير الفترة</h3><div class="chips"><label>من <input type="date" class="inp" id="rf" value="${from}" style="width:auto;display:inline-block"></label><label>إلى <input type="date" class="inp" id="rt" value="${to}" style="width:auto;display:inline-block"></label><button class="btn primary" id="rgo">عرض</button></div><div id="rout"></div></div>`;
  const runR = run(async () => {
    const f=$('#rf').value, t=$('#rt').value;
    const pays=chk(await scoped(sb.from('payments').select('*')).gte('created_at',f).lte('created_at',t+'T23:59:59'));
    const att=chk(await scoped(sb.from('attendance').select('status,club_id,player_id')).gte('day',f).lte('day',t));
    const prom=chk(await scoped(sb.from('promotions').select('status,club_id')).gte('created_at',f).lte('created_at',t+'T23:59:59'));
    const pl=chk(await scoped(sb.from('players').select('id,club_id,active,created_at')));
    const by=(arr,k)=>arr.reduce((m,x)=>(m[x[k]]=(m[x[k]]||[]).concat(x),m),{});
    const cl=isFed()&&!SCOPE?CLUBS:CLUBS.filter(c=>c.id===myClub());
    const P=by(pays,'club_id'),A=by(att,'club_id'),R=by(prom,'club_id'),L=by(pl,'club_id');
    const rows=cl.map(c=>{const a=A[c.id]||[]; return {النادي:c.name,اللاعبون:(L[c.id]||[]).length,جدد:(L[c.id]||[]).filter(x=>x.created_at>=f).length,الإيرادات:(P[c.id]||[]).reduce((s,x)=>s+(+x.amount||0),0),عدد_الدفعات:(P[c.id]||[]).length,نسبة_الحضور:a.length?Math.round(a.filter(x=>x.status!=='غائب').length/a.length*100)+'%':'—',ترقيات_معتمدة:(R[c.id]||[]).filter(x=>x.status==='approved').length};});
    window.REP=rows;
    $('#rout').innerHTML=`<div class="kpis mt"><div class="kpi"><b>${money(pays.reduce((s,x)=>s+(+x.amount||0),0))}</b><span>إجمالي الإيرادات</span></div><div class="kpi"><b>${pays.length}</b><span>دفعة</span></div><div class="kpi"><b>${att.length?Math.round(att.filter(x=>x.status!=='غائب').length/att.length*100):0}%</b><span>نسبة الحضور</span></div><div class="kpi"><b>${prom.filter(x=>x.status==='approved').length}</b><span>ترقية معتمدة</span></div></div>
    <div class="tw"><table class="t"><thead><tr>${Object.keys(rows[0]||{النادي:1}).map(k=>`<th>${k.replace(/_/g,' ')}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${Object.entries(r).map(([k,v])=>`<td>${k==='الإيرادات'?money(v):esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="btns mt" style="justify-content:flex-start"><button class="btn" onclick="csv('report',REP)">⬇️ تصدير Excel</button><button class="btn" onclick="print()">🖨️ طباعة</button></div>`;
  });
  $('#rgo').onclick=runR; runR();
};

/* ================= إعدادات النادي ================= */
VIEWS.settings = async () => {
  const c = chk(await sb.from('clubs').select('*').eq('id',ME.club_id).single());
  $('#pg').innerHTML=`<div class="card2"><form class="fgrid2" onsubmit="return saveMyClub(event)">${fld('fee_amount','مبلغ الاشتراك',c.fee_amount,'number','min="0"')}${fld('fee_days','مدة الاشتراك (أيام)',c.fee_days,'number','min="1"')}${sel('currency','العملة',[['IQD','دينار عراقي'],['USD','دولار']],c.currency)}${fld('head_coach','المدرب الرئيسي',c.head_coach)}${fld('phone','الهاتف',c.phone,'text','dir="ltr"')}${fld('address','العنوان',c.address)}<div class="mfoot full"><button class="btn primary">حفظ</button></div></form><p class="muted mt">اسم النادي وحالة اعتماده يعدّلها الاتحاد.</p></div>
  <div class="card2"><h3>تغيير كلمة السر</h3><form class="fgrid2" onsubmit="return chPw(event)">${fld('p1','كلمة السر الجديدة','','password','minlength="8" required')}<div class="mfoot"><button class="btn">تغيير</button></div></form></div>`;
};
const saveMyClub = run(async e => { e.preventDefault(); const d=nullify(formData(e.target)); d.fee_amount=+d.fee_amount||0; d.fee_days=+d.fee_days||30; chk(await sb.from('clubs').update(d).eq('id',ME.club_id)); CLUBS=chk(await sb.from('clubs').select('*').order('name')); toast('✅ تم الحفظ'); });
const chPw = run(async e => { e.preventDefault(); const {error}=await sb.auth.updateUser({password:formData(e.target).p1}); if(error) throw error; e.target.reset(); toast('✅ تم تغيير كلمة السر'); });

/* ================= البطولة المباشرة ================= */
let LEV=null, LM=[], LCAT='';
VIEWS.live = async () => {
  const evs = chk(await sb.from('live_events').select('*').order('created_at',{ascending:false}));
  if(!LEV || !evs.find(e=>e.id===LEV)) LEV = evs[0]?.id || null;
  $('#acts').innerHTML=`<button class="btn primary" onclick="evForm()">+ بطولة جديدة</button><a class="btn" target="_blank" href="../#/live${LEV?'/'+LEV:''}">📺 شاشة الجمهور</a>`;
  if(!evs.length){ $('#pg').innerHTML=`<div class="card2">لا توجد بطولات مباشرة بعد. اضغط «+ بطولة جديدة».</div>`; return; }
  LM = chk(await sb.from('live_matches').select('*').eq('event_id',LEV).order('round').order('slot'));
  const cats=[...new Set(LM.map(m=>m.category))]; if(!cats.includes(LCAT)) LCAT=cats[0]||'';
  const ev=evs.find(e=>e.id===LEV);
  $('#pg').innerHTML=`<div class="card2"><div class="chips" style="margin:0"><select class="inp" style="width:auto" onchange="LEV=this.value;LCAT='';go('live')">${evs.map(e=>`<option value="${e.id}" ${e.id===LEV?'selected':''}>${esc(e.title)} — ${e.day||''}</option>`).join('')}</select>
   <select class="inp" style="width:auto" onchange="setEv('${LEV}',this.value)">${[['upcoming','قادمة'],['live','🔴 مباشر الآن'],['finished','منتهية']].map(([v,t])=>`<option value="${v}" ${ev.status===v?'selected':''}>${t}</option>`).join('')}</select>
   <button class="btn sm primary" onclick="catForm()">+ فئة / جدول مباريات</button>${LCAT?`<button class="btn sm" onclick="exportResults()">📋 نسخ النتائج للموقع</button>`:''}</div></div>
   ${cats.length?`<div class="tabs">${cats.map(c=>`<span class="chip ${c===LCAT?'on':''}" onclick="LCAT='${esc(c).replace(/'/g,"\\'")}';go('live')">${esc(c)}</span>`).join('')}</div><div id="brk"></div>`:'<div class="card2">أضف أول فئة (مثلاً: رجال تحت 70 كغم) مع أسماء اللاعبين.</div>'}`;
  if(LCAT) drawBracket();
};
function drawBracket(){
  const ms=LM.filter(m=>m.category===LCAT), R=Math.max(...ms.map(m=>m.round));
  const rn=r=>r===R?'النهائي':r===R-1?'نصف النهائي':r===R-2?'ربع النهائي':`الدور ${r}`;
  $('#brk').innerHTML=`<div style="display:flex;gap:18px;overflow-x:auto;padding-bottom:10px">${Array.from({length:R},(_,i)=>i+1).map(r=>`<div style="min-width:250px;display:flex;flex-direction:column;justify-content:space-around;gap:10px"><h4 style="text-align:center">${rn(r)}</h4>${ms.filter(m=>m.round===r).map(m=>{
    const side=(c)=>{ const n=m[c], sc=m[c+'_score'], w=m.winner===c; return `<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-inline-start:4px solid ${c==='red'?'#E30B17':'#1F4FD8'};background:${w?'rgba(242,211,0,.12)':'transparent'}"><div style="flex:1;min-width:0"><b style="${w?'color:var(--gold)':''}">${esc(n||'—')}</b><div class="muted" style="font-size:.75rem">${esc(m[c+'_club']||'')}</div></div>${m.status!=='scheduled'||sc?`<b style="font-size:1.1rem">${sc}</b>`:''}${n&&m.status!=='done'&&m.red&&m.blue?`<span class="acts"><button class="btn sm" style="padding:2px 8px" onclick="score('${m.id}','${c}',1)">+</button><button class="btn sm" style="padding:2px 8px" onclick="score('${m.id}','${c}',-1)">−</button><button class="btn sm primary" style="padding:2px 8px" title="فوز" onclick="win('${m.id}','${c}')">🏆</button></span>`:''}</div>`; };
    return `<div class="card2" style="padding:0;margin:0;overflow:hidden;${m.status==='live'?'box-shadow:0 0 0 2px #E30B17,0 0 18px rgba(227,11,23,.5)':''}">${side('red')}<div style="height:1px;background:var(--line)"></div>${side('blue')}<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 10px;font-size:.75rem" class="muted"><span>${m.status==='live'?'🔴 مباشر':m.status==='done'?'✔ انتهت':'مجدولة'}${m.mat?' · بساط '+esc(m.mat):''}</span>${m.red&&m.blue&&m.status==='scheduled'?`<button class="btn sm" style="padding:2px 10px" onclick="setM('${m.id}',{status:'live'})">▶ بدء</button>`:''}${m.status==='done'?`<button class="btn sm" style="padding:2px 10px" onclick="undoM('${m.id}')">↶ تراجع</button>`:''}</div></div>`; }).join('')}</div>`).join('')}</div>`;
}
function evForm(){ openM(`<h2>بطولة مباشرة جديدة</h2><form class="fgrid2" onsubmit="return saveEv(event)">${fld('title','اسم البطولة *','','text','required')}${fld('location','المكان')}${fld('day','التاريخ',today(),'date')}<div class="mfoot full"><button class="btn primary">إنشاء</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`); }
const saveEv = run(async e => { e.preventDefault(); const r=chk(await sb.from('live_events').insert(nullify(formData(e.target))).select().single()); LEV=r.id; closeM(); go('live'); });
const setEv = run(async (id,status) => { chk(await sb.from('live_events').update({status}).eq('id',id)); toast('تم'); });
function catForm(){ openM(`<h2>فئة جديدة وجدول المباريات</h2><form class="fgrid2" onsubmit="return saveCat(event)">${fld('category','اسم الفئة * (مثل: رجال -70 كغم)','','text','required')}${fld('mat','رقم البساط')}<label class="full">اللاعبون (سطر لكل لاعب: الاسم | النادي)<textarea class="inp" name="list" style="min-height:200px" required placeholder="أحمد علي | نادي بغداد&#10;محمد حسن | نادي البصرة"></textarea></label><label class="full" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" name="shuffle" checked> قرعة عشوائية</label><p class="full muted" style="font-size:.82rem">يُنشأ جدول خروج المغلوب تلقائياً، واللاعب الذي ليس له منافس يتأهل مباشرة.</p><div class="mfoot full"><button class="btn primary">إنشاء الجدول</button><button type="button" class="btn" onclick="closeM()">إلغاء</button></div></form>`); }
const saveCat = run(async e => {
  e.preventDefault(); const f=formData(e.target); let ps=f.list.split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(a=>a[0]).map(([n,c])=>({n,c:c||''}));
  if(ps.length<2) return toast('أضف لاعبين اثنين على الأقل');
  if(e.target.shuffle.checked) ps.sort(()=>Math.random()-.5);
  let size=2; while(size<ps.length) size*=2; const R=Math.log2(size);
  // توزيع الإعفاءات بالتناوب حتى لا يتقابل إعفاءان
  const seeds=Array(size).fill(null); let k=0; for(let i=0;i<size;i+=2){ if(k<ps.length) seeds[i]=ps[k++]; } for(let i=1;i<size;i+=2){ if(k<ps.length) seeds[i]=ps[k++]; }
  const rows=[]; for(let r=1;r<=R;r++) for(let s=0;s<size/2**r;s++) rows.push({event_id:LEV,category:f.category,round:r,slot:s,mat:f.mat||null});
  for(let s=0;s<size/2;s++){ const a=seeds[2*s], b=seeds[2*s+1], m=rows.find(x=>x.round===1&&x.slot===s); if(a){m.red=a.n;m.red_club=a.c;} if(b){m.blue=b.n;m.blue_club=b.c;} }
  chk(await sb.from('live_matches').insert(rows));
  LCAT=f.category; LM=chk(await sb.from('live_matches').select('*').eq('event_id',LEV).order('round').order('slot'));
  for(const m of LM.filter(x=>x.category===LCAT&&x.round===1&&!!x.red!==!!x.blue)) await advance(m, m.red?'red':'blue');
  closeM(); toast('✅ تم إنشاء الجدول'); go('live');
});
async function advance(m,side){
  chk(await sb.from('live_matches').update({winner:side,status:'done',updated_at:new Date().toISOString()}).eq('id',m.id));
  const nx=LM.find(x=>x.category===m.category&&x.round===m.round+1&&x.slot===Math.floor(m.slot/2)); if(!nx) return;
  const pos=m.slot%2===0?'red':'blue'; const upd={[pos]:m[side],[pos+'_club']:m[side+'_club'],updated_at:new Date().toISOString()};
  chk(await sb.from('live_matches').update(upd).eq('id',nx.id)); Object.assign(nx,upd);
}
const score = run(async (id,c,d) => { const m=LM.find(x=>x.id===id); const v=Math.max(0,(m[c+'_score']||0)+d); chk(await sb.from('live_matches').update({[c+'_score']:v,status:'live',updated_at:new Date().toISOString()}).eq('id',id)); m[c+'_score']=v; m.status='live'; drawBracket(); });
const setM = run(async (id,d) => { chk(await sb.from('live_matches').update({...d,updated_at:new Date().toISOString()}).eq('id',id)); Object.assign(LM.find(x=>x.id===id),d); drawBracket(); });
const win = run(async (id,c) => { const m=LM.find(x=>x.id===id); if(!confirm(`تأكيد فوز ${m[c]}؟`)) return; await advance(m,c); go('live'); });
const undoM = run(async id => { const m=LM.find(x=>x.id===id); const nx=LM.find(x=>x.category===m.category&&x.round===m.round+1&&x.slot===Math.floor(m.slot/2));
  if(nx&&nx.status!=='scheduled') return toast('لا يمكن التراجع: المباراة التالية بدأت'); 
  if(nx){ const pos=m.slot%2===0?'red':'blue'; chk(await sb.from('live_matches').update({[pos]:null,[pos+'_club']:null}).eq('id',nx.id)); }
  chk(await sb.from('live_matches').update({winner:null,status:'live'}).eq('id',id)); go('live'); });
function exportResults(){
  const out=[]; for(const cat of [...new Set(LM.map(m=>m.category))]){ const ms=LM.filter(m=>m.category===cat), R=Math.max(...ms.map(m=>m.round)), f=ms.find(m=>m.round===R);
    if(!f||f.status!=='done') continue; const lose=m=>m.winner==='red'?'blue':'red';
    out.push(`ذهبية | ${f[f.winner]} | ${f[f.winner+'_club']||''} | ${cat}`, `فضية | ${f[lose(f)]} | ${f[lose(f)+'_club']||''} | ${cat}`);
    ms.filter(m=>m.round===R-1&&m.status==='done').forEach(m=>out.push(`برونزية | ${m[lose(m)]} | ${m[lose(m)+'_club']||''} | ${cat}`)); }
  if(!out.length) return toast('لم تنتهِ أي فئة بعد');
  openM(`<h2>📋 النتائج جاهزة للموقع</h2><p class="muted">انسخها والصقها في خانة «النتائج» للبطولة في لوحة إدارة الموقع، فتُحسب الميداليات والترتيب تلقائياً.</p><textarea class="inp mt" style="min-height:240px;font-family:monospace" id="resT">${esc(out.join('\n'))}</textarea><div class="mfoot"><button class="btn primary" onclick="navigator.clipboard.writeText($('#resT').value);toast('✅ تم النسخ')">نسخ</button><button class="btn" onclick="closeM()">إغلاق</button></div>`);
}

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
boot().catch(e=>{ $('#root').innerHTML=`<div class="card2 auth">❌ ${esc(e.message)}<br><button class="btn mt" onclick="location.reload()">إعادة المحاولة</button></div>`; });
