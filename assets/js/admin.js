// لوحة الإدارة — كل التعديلات تُحفظ كـ commit في مستودع GitHub
const $ = s => document.querySelector(s);
const MAX_GH = 95 * 1024 * 1024; // حد GitHub للملف الواحد 100MB
let SITE, MEDIA = []; const DATA = {};
let tab = 'dash';

/* ---------- أدوات ---------- */
function toast(t, ms = 3000){ const e=$('#toast'); e.textContent=t; e.classList.add('show'); clearTimeout(e._t); e._t=setTimeout(()=>e.classList.remove('show'),ms); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const slug = n => (n||'file').toLowerCase().replace(/\.[^.]+$/,'').replace(/[^a-z0-9؀-ۿ]+/g,'-').replace(/^-|-$/g,'').slice(0,40) || 'file';
async function sha256(t){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
const b64utf8 = s => { const bytes=new TextEncoder().encode(s); let bin=''; for(let i=0;i<bytes.length;i+=0x8000) bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000)); return btoa(bin); };
const blobB64 = b => new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(r.result.split(',')[1]); r.onerror=no; r.readAsDataURL(b); });
const lines = t => (t||'').split('\n').map(x=>x.trim()).filter(Boolean);

/* ---------- إعداد GitHub ---------- */
function ghCfg(){
  const c = JSON.parse(localStorage.getItem('jt_gh')||'{}');
  if(!c.owner && location.hostname.endsWith('github.io')){ c.owner=location.hostname.split('.')[0]; c.repo=location.pathname.split('/')[1]||`${c.owner}.github.io`; }
  c.branch = c.branch || 'main';
  c.token = sessionStorage.getItem('jt_tok') || localStorage.getItem('jt_tok') || '';
  return c;
}
const ready = () => { const c=ghCfg(); return c.owner && c.repo && c.token; };
async function gh(path, opt={}){
  const c=ghCfg();
  const r = await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}${path}`,{...opt,headers:{Authorization:`Bearer ${c.token}`,Accept:'application/vnd.github+json','Content-Type':'application/json',...(opt.headers||{})}});
  if(!r.ok){ let m=''; try{ m=(await r.json()).message }catch{} const e=new Error(`GitHub ${r.status}: ${m}`); e.status=r.status; throw e; }
  return r.status===204 ? null : r.json();
}
async function readJSON(path, fallback){
  const c=ghCfg();
  try{
    const r = await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/contents/${path}?ref=${c.branch}&t=${Date.now()}`,{headers:{Authorization:`Bearer ${c.token}`,Accept:'application/vnd.github.raw+json'}});
    if(r.status===404) return fallback;
    if(!r.ok) throw new Error('GitHub '+r.status);
    return JSON.parse(await r.text());
  }catch(e){ console.warn(path,e); throw e; }
}
// رفع blob مع شريط تقدم (XHR)
function uploadBlob(base64, onProg){
  const c=ghCfg();
  return new Promise((ok,no)=>{
    const x=new XMLHttpRequest();
    x.open('POST',`https://api.github.com/repos/${c.owner}/${c.repo}/git/blobs`);
    x.setRequestHeader('Authorization',`Bearer ${c.token}`); x.setRequestHeader('Accept','application/vnd.github+json');
    x.upload.onprogress=e=>e.lengthComputable&&onProg&&onProg(e.loaded/e.total);
    x.onload=()=> x.status<300 ? ok(JSON.parse(x.responseText).sha) : no(new Error(`GitHub ${x.status}: ${x.responseText.slice(0,160)}`));
    x.onerror=()=>no(new Error('انقطع الاتصال أثناء الرفع'));
    x.send(JSON.stringify({content:base64,encoding:'base64'}));
  });
}
/* commit واحد لعدة ملفات: files = [{path, sha}|{path, b64}|{path, del:true}] */
async function commit(files, message, tries=3){
  const c=ghCfg();
  for(const f of files) if(f.b64!==undefined && !f.sha) f.sha = await uploadBlob(f.b64);
  for(let i=0;i<tries;i++){
    try{
      const ref = await gh(`/git/ref/heads/${c.branch}`);
      const head = await gh(`/git/commits/${ref.object.sha}`);
      const tree = await gh('/git/trees',{method:'POST',body:JSON.stringify({base_tree:head.tree.sha,tree:files.map(f=>({path:f.path,mode:'100644',type:'blob',sha:f.del?null:f.sha}))})});
      const cm = await gh('/git/commits',{method:'POST',body:JSON.stringify({message,tree:tree.sha,parents:[ref.object.sha]})});
      await gh(`/git/refs/heads/${c.branch}`,{method:'PATCH',body:JSON.stringify({sha:cm.sha})});
      return cm.sha;
    }catch(e){ if(i===tries-1 || (e.status!==422 && e.status!==409)) throw e; await new Promise(r=>setTimeout(r,800)); }
  }
}
const jsonFile = (path,data) => ({path, b64:b64utf8(JSON.stringify(data,null,2))});
// يعيد قراءة الملف من GitHub ثم يطبّق التعديل لتفادي الكتابة فوق تعديلات أخرى
async function saveData(name, mutate, msg, extra=[]){
  const cur = await readJSON(`data/${name}.json`, name==='site'?{settings:{},sections:[]}:[]);
  const next = mutate(cur) ?? cur;
  await commit([...extra, jsonFile(`data/${name}.json`, next)], msg);
  if(name==='site') SITE=next; else if(name==='media') MEDIA=next; else DATA[name]=next;
  logAct(msg);
  return next;
}

/* ---------- الدخول ---------- */
async function localSite(){ try{ return await (await fetch('data/site.json?v='+Date.now())).json() }catch{ return {settings:{},sections:[]} } }
async function login(){
  const lock = +localStorage.getItem('jt_lock')||0;
  if(Date.now()<lock){ $('#loginMsg').textContent='تم القفل مؤقتاً بسبب محاولات خاطئة، حاول بعد '+Math.ceil((lock-Date.now())/60000)+' دقيقة'; return; }
  const s = await localSite();
  if(await sha256($('#pw').value) === s.settings.adminHash){
    sessionStorage.setItem('jt_auth','1'); localStorage.removeItem('jt_fail'); start();
  } else {
    const f=(+localStorage.getItem('jt_fail')||0)+1; localStorage.setItem('jt_fail',f);
    if(f>=5){ localStorage.setItem('jt_lock',Date.now()+10*60000); localStorage.setItem('jt_fail',0); }
    $('#loginMsg').textContent='كلمة السر غير صحيحة'+(f>=5?' — قفل 10 دقائق':'');
  }
}
$('#pw').addEventListener('keydown',e=>e.key==='Enter'&&login());
function logout(){ sessionStorage.clear(); location.reload(); }

async function start(){
  $('#loginView').style.display='none'; $('#adminView').style.display='grid';
  await reload();
  tab = ready() ? 'dash' : 'github';
  drawAside(); render();
}
async function reload(){
  const names=['site','media',...Object.keys(COLS)];
  let vals;
  if(ready()){
    try{ vals=await Promise.all(names.map(n=>readJSON(`data/${n}.json`, n==='site'?{settings:{},sections:[]}:[]))); }
    catch(e){ toast('تعذر القراءة من GitHub: '+e.message,6000); }
  }
  if(!vals) vals=await Promise.all(names.map(async n=>{ try{ return await (await fetch(`data/${n}.json?v=${Date.now()}`)).json() }catch{ return n==='site'?{settings:{},sections:[]}:[] } }));
  names.forEach((n,i)=>{ if(n==='site') SITE=vals[i]; else if(n==='media') MEDIA=vals[i]; else DATA[n]=vals[i]||[]; });
}
const TABS = () => [['dash','📊 لوحة المعلومات'],['apps','📝 طلبات التسجيل'],['msgs','✉️ رسائل التواصل'],['media','📤 رفع صور وفيديو'],['library','🗂️ المعرض'],['sections','🧩 أقسام المعرض'],...Object.entries(COLS).map(([k,c])=>['c:'+k,`${c.icon} ${c.title}`]),['settings','⚙️ إعدادات الموقع'],['github','🔑 ربط GitHub'],['backup','💾 نسخة احتياطية']];
function drawAside(){
  $('#aside').innerHTML=`<div class="brand" style="margin-bottom:12px"><img src="assets/img/logo-256.png" alt=""><div>الإدارة<small>JIYUTAIDO</small></div></div>`+TABS().map(([k,l])=>`<button class="tab ${k===tab?'on':''}" data-t="${k}">${l}</button>`).join('')+`<a class="tab" href="index.html" target="_blank">🌐 عرض الموقع</a><button class="tab" onclick="logout()">🚪 خروج</button>`;
  document.querySelectorAll('#aside .tab[data-t]').forEach(b=>b.onclick=()=>{ tab=b.dataset.t; EDIT=null; drawAside(); render(); scrollTo(0,0); });
}
function render(){
  const col = tab.startsWith('c:') ? tab.slice(2) : null;
  const v = col ? ()=>vCol(col) : {dash:vDash,apps:vApps,msgs:vMsgs,media:vUpload,library:vLibrary,sections:vSections,settings:vSettings,github:vGithub,backup:vBackup}[tab];
  $('#main').innerHTML = (!ready()&&tab!=='github'?`<div class="panel" style="border-color:var(--red)">⚠️ لم يتم ربط GitHub بعد — اذهب إلى <b>ربط GitHub</b> أولاً لكي تُحفظ التعديلات.</div>`:'') + v();
  col ? bindCol(col) : bind[tab]?.();
}
const bind = {};
const sectionOptions = sel => (SITE.sections||[]).map(s=>`<option value="${esc(s.id)}" ${s.id===sel?'selected':''}>${esc(s.title)}</option>`).join('');

/* ---------- معالجة الصور والفيديو ---------- */
function loadImg(file){ return new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=URL.createObjectURL(file); }); }
function toWebp(img, max, q=.86){
  const s=Math.min(1,max/Math.max(img.naturalWidth||img.videoWidth,img.naturalHeight||img.videoHeight));
  const w=Math.round((img.naturalWidth||img.videoWidth)*s), h=Math.round((img.naturalHeight||img.videoHeight)*s);
  const c=document.createElement('canvas'); c.width=w; c.height=h; c.getContext('2d').drawImage(img,0,0,w,h);
  return new Promise(ok=>c.toBlob(b=>ok(b),'image/webp',q));
}
async function processImage(file, maxFull=2400, maxThumb=700){
  if(file.type==='image/gif') { const i=await loadImg(file); return {full:file, ext:'gif', thumb:await toWebp(i,maxThumb), w:i.naturalWidth, h:i.naturalHeight}; }
  const i=await loadImg(file);
  return {full:await toWebp(i,maxFull), ext:'webp', thumb:await toWebp(i,maxThumb), w:i.naturalWidth, h:i.naturalHeight};
}
function videoPoster(file){
  return new Promise(ok=>{
    const v=document.createElement('video'); v.muted=true; v.playsInline=true; v.preload='metadata'; v.src=URL.createObjectURL(file);
    v.onloadeddata=()=>{ v.currentTime=Math.min(1,(v.duration||2)/3); };
    v.onseeked=async()=>ok({thumb:await toWebp(v,900,.8), w:v.videoWidth, h:v.videoHeight, dur:v.duration});
    v.onerror=()=>ok({thumb:null,w:16,h:9});
  });
}
const mb = n => (n/1048576).toFixed(1)+' MB';

/* ---------- رفع الوسائط ---------- */
let QUEUE=[];
function vUpload(){
  return `<div class="panel"><h3>رفع صور وفيديوهات</h3>
  <div class="drop" id="drop">⬆️ اسحب الصور والفيديوهات هنا أو اضغط للاختيار<br><small>كل الأحجام والأبعاد مدعومة — الصور تُضغط تلقائياً بجودة عالية، والفيديو حتى 95MB يُرفع مباشرة، والأكبر يُضاف برابط</small></div>
  <input type="file" id="files" multiple accept="image/*,video/*" hidden>
  <div class="row"><div><label>القسم الافتراضي</label><select id="defSec">${sectionOptions()}</select></div></div>
  <div class="queue" id="queue"></div>
  <div style="margin-top:16px;display:flex;gap:10px"><button class="btn primary" id="upAll">نشر الكل</button><button class="btn" onclick="QUEUE=[];drawQueue()">مسح</button></div></div>
  <div class="panel"><h3>إضافة فيديو برابط (للفيديوهات الكبيرة)</h3>
  <p class="help">ارفع الفيديو على يوتيوب (يمكن أن يكون "غير مدرج") أو Google Drive أو Vimeo أو أي رابط مباشر لملف mp4، ثم الصق الرابط هنا.</p>
  <div class="row"><div><label>رابط الفيديو</label><input type="url" id="lUrl" placeholder="https://youtu.be/..."></div><div><label>القسم</label><select id="lSec">${sectionOptions()}</select></div></div>
  <label>العنوان</label><input type="text" id="lTitle"><label>الوصف</label><textarea id="lDesc"></textarea>
  <button class="btn primary" style="margin-top:12px" id="lAdd">نشر الفيديو</button></div>`;
}
function drawQueue(){
  const q=$('#queue'); if(!q) return;
  q.innerHTML=QUEUE.map((it,i)=>`<div class="qi"><div>${it.kind==='image'?`<img class="pv" src="${it.url}">`:`<video class="pv" src="${it.url}" muted></video>`}<div class="help">${mb(it.file.size)}</div></div>
  <div><div class="row"><div><label>العنوان</label><input type="text" data-i="${i}" data-k="title" value="${esc(it.title)}"></div><div><label>القسم</label><select data-i="${i}" data-k="section">${sectionOptions(it.section)}</select></div></div>
  <label>الوصف</label><textarea data-i="${i}" data-k="desc">${esc(it.desc)}</textarea>
  ${it.kind==='video'&&it.file.size>MAX_GH?`<p class="help" style="color:#ff6b72">⚠️ الحجم أكبر من حد GitHub (100MB). ارفعه على يوتيوب أو Drive وأضفه برابط من الأسفل، أو اضغطه أولاً.</p>`:''}
  <label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-i="${i}" data-k="featured" ${it.featured?'checked':''}> مميز</label>
  <button class="btn sm danger" style="margin-inline-start:10px" onclick="QUEUE.splice(${i},1);drawQueue()">إزالة</button>
  <div class="bar"><i id="pb${i}" style="width:${(it.prog||0)*100}%"></i></div><div class="help" id="st${i}">${it.status||''}</div></div></div>`).join('');
  q.querySelectorAll('[data-i]').forEach(el=>el.oninput=el.onchange=()=>{ QUEUE[el.dataset.i][el.dataset.k]= el.type==='checkbox'?el.checked:el.value; });
}
bind.media=()=>{
  const d=$('#drop'), f=$('#files');
  d.onclick=()=>f.click();
  const add=files=>{ [...files].forEach(file=>{ const kind=file.type.startsWith('video')?'video':file.type.startsWith('image')?'image':null; if(kind) QUEUE.push({file,kind,url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,''),desc:'',section:$('#defSec').value,featured:false}); }); drawQueue(); };
  f.onchange=()=>add(f.files);
  d.ondragover=e=>{e.preventDefault();d.classList.add('over')}; d.ondragleave=()=>d.classList.remove('over');
  d.ondrop=e=>{e.preventDefault();d.classList.remove('over');add(e.dataTransfer.files)};
  drawQueue();
  $('#upAll').onclick=uploadAll;
  $('#lAdd').onclick=async()=>{
    const url=$('#lUrl').value.trim(); if(!url) return toast('ضع رابط الفيديو');
    if(!ready()) return toast('اربط GitHub أولاً');
    const item={id:uid(),type:'video',url,title:$('#lTitle').value.trim()||'فيديو',desc:$('#lDesc').value.trim(),section:$('#lSec').value,thumb:ytThumb(url),w:16,h:9,featured:false,createdAt:new Date().toISOString()};
    try{ await saveData('media',m=>{m.unshift(item);return m},`إضافة فيديو: ${item.title}`); toast('✅ تم النشر — يظهر في الموقع خلال دقيقة أو دقيقتين'); render(); }catch(e){ toast('❌ '+e.message,6000) }
  };
};
async function uploadAll(){
  if(!ready()) return toast('اربط GitHub أولاً');
  const btn=$('#upAll'); btn.disabled=true;
  const newItems=[], files=[];
  for(let i=0;i<QUEUE.length;i++){
    const it=QUEUE[i]; if(it.done) continue;
    const st=t=>{ it.status=t; const e=$('#st'+i); if(e) e.textContent=t; };
    const pb=p=>{ it.prog=p; const e=$('#pb'+i); if(e) e.style.width=(p*100)+'%'; };
    try{
      const base=`${Date.now()}-${slug(it.file.name)}`;
      if(it.kind==='image'){
        st('جارِ المعالجة...'); const r=await processImage(it.file);
        const src=`media/images/${base}.${r.ext}`, thumb=`media/thumbs/${base}.webp`;
        st('جارِ الرفع...');
        files.push({path:src,sha:await uploadBlob(await blobB64(r.full),pb)});
        files.push({path:thumb,sha:await uploadBlob(await blobB64(r.thumb))});
        newItems.push({id:uid(),type:'image',src,thumb,w:r.w,h:r.h,title:it.title,desc:it.desc,section:it.section,featured:!!it.featured,createdAt:new Date().toISOString()});
      } else {
        if(it.file.size>MAX_GH){ st('⛔ أكبر من 100MB — أضفه برابط'); continue; }
        st('جارِ استخراج صورة مصغرة...'); const r=await videoPoster(it.file);
        const ext=(it.file.name.split('.').pop()||'mp4').toLowerCase();
        const src=`media/videos/${base}.${ext}`, thumb=r.thumb?`media/thumbs/${base}.webp`:'';
        st('جارِ رفع الفيديو ('+mb(it.file.size)+')...');
        files.push({path:src,sha:await uploadBlob(await blobB64(it.file),pb)});
        if(r.thumb) files.push({path:thumb,sha:await uploadBlob(await blobB64(r.thumb))});
        newItems.push({id:uid(),type:'video',src,thumb,w:r.w,h:r.h,title:it.title,desc:it.desc,section:it.section,featured:!!it.featured,createdAt:new Date().toISOString()});
      }
      pb(1); st('✔ جاهز'); it.done=true;
    }catch(e){ st('❌ '+e.message); }
  }
  if(newItems.length){
    try{ await saveData('media',m=>[...newItems,...m],`نشر ${newItems.length} ملف`,files); toast(`✅ تم نشر ${newItems.length} عنصر — يظهر في الموقع خلال دقيقة أو دقيقتين`,5000); QUEUE=QUEUE.filter(x=>!x.done); drawQueue(); }
    catch(e){ toast('❌ '+e.message,6000) }
  }
  btn.disabled=false;
}

/* ---------- المنشورات ---------- */
function vLibrary(){
  return `<div class="panel"><h3>المنشورات (${MEDIA.length})</h3>
  <div class="chips"><input class="search" id="lq" placeholder="بحث..."><select id="lsec" style="max-width:200px"><option value="">كل الأقسام</option>${sectionOptions()}</select></div>
  <div style="overflow:auto"><table><thead><tr><th></th><th>العنوان</th><th>القسم</th><th>النوع</th><th>التاريخ</th><th></th></tr></thead><tbody id="lt"></tbody></table></div></div><div id="editBox"></div>`;
}
bind.library=()=>{
  const draw=()=>{ const q=$('#lq').value.trim(), s=$('#lsec').value;
    $('#lt').innerHTML=MEDIA.filter(m=>(!s||m.section===s)&&(!q||m.title.includes(q))).map(m=>`<tr><td><img src="${esc(m.thumb||ytThumb(m.url)||m.src||'assets/img/favicon.png')}"></td><td>${esc(m.title)} ${m.featured?'<span class="badge" style="color:var(--gold)">★</span>':''} ${m.hidden?'<span class="badge">مخفي</span>':''}</td>
    <td>${esc((SITE.sections.find(x=>x.id===m.section)||{}).title||'—')}</td><td>${m.type==='video'?'فيديو':'صورة'}</td><td>${fmtDate(m.createdAt)}</td>
    <td class="acts"><button class="btn sm" onclick="editMedia('${m.id}')">تعديل</button><button class="btn sm" onclick="toggleMedia('${m.id}','featured')">${m.featured?'إلغاء التمييز':'تمييز'}</button><button class="btn sm" onclick="toggleMedia('${m.id}','hidden')">${m.hidden?'إظهار':'إخفاء'}</button><button class="btn sm danger" onclick="delMedia('${m.id}')">حذف</button></td></tr>`).join('')||'<tr><td colspan="6">لا يوجد</td></tr>'; };
  $('#lq').oninput=draw; $('#lsec').onchange=draw; draw();
};
function editMedia(id){
  const m=MEDIA.find(x=>x.id===id);
  $('#editBox').innerHTML=`<div class="panel"><h3>تعديل: ${esc(m.title)}</h3><label>العنوان</label><input type="text" id="eT" value="${esc(m.title)}"><label>الوصف</label><textarea id="eD">${esc(m.desc||'')}</textarea>
  <div class="row"><div><label>القسم</label><select id="eS">${sectionOptions(m.section)}</select></div>${m.url!==undefined?`<div><label>الرابط</label><input type="url" id="eU" value="${esc(m.url)}"></div>`:''}</div>
  <button class="btn primary" style="margin-top:12px" id="eSave">حفظ</button></div>`;
  $('#editBox').scrollIntoView({behavior:'smooth'});
  $('#eSave').onclick=async()=>{ try{ await saveData('media',arr=>{ const x=arr.find(a=>a.id===id); if(x){ x.title=$('#eT').value; x.desc=$('#eD').value; x.section=$('#eS').value; if($('#eU')){x.url=$('#eU').value; x.thumb=ytThumb(x.url)||x.thumb;} } return arr; },`تعديل: ${$('#eT').value}`); toast('✅ تم الحفظ'); render(); }catch(e){ toast('❌ '+e.message,6000) } };
}
async function toggleMedia(id,k){ try{ await saveData('media',a=>{ const x=a.find(y=>y.id===id); if(x) x[k]=!x[k]; return a; },`تحديث منشور`); render(); }catch(e){ toast('❌ '+e.message,6000) } }
async function delMedia(id){
  const m=MEDIA.find(x=>x.id===id); if(!confirm(`حذف "${m.title}" نهائياً من الموقع؟`)) return;
  const del=[m.src,m.thumb].filter(p=>p&&p.startsWith('media/')).map(path=>({path,del:true}));
  try{ await saveData('media',a=>a.filter(x=>x.id!==id),`حذف: ${m.title}`,del); toast('🗑️ تم الحذف'); render(); }catch(e){ toast('❌ '+e.message,6000) }
}

/* ---------- الأقسام ---------- */
function vSections(){
  return `<div class="panel"><h3>أقسام الموقع</h3><p class="help">كل قسم يظهر في قائمة الموقع وله صفحة خاصة تعرض الصور والفيديوهات المنشورة فيه.</p>
  <table><thead><tr><th>الترتيب</th><th>العنوان</th><th>الوصف</th><th>المنشورات</th><th></th></tr></thead><tbody>
  ${SITE.sections.sort((a,b)=>(a.order??99)-(b.order??99)).map((s,i)=>`<tr><td class="acts"><button class="btn sm" onclick="moveSec(${i},-1)">▲</button><button class="btn sm" onclick="moveSec(${i},1)">▼</button></td>
  <td><input type="text" id="st_${s.id}" value="${esc(s.title)}"></td><td><input type="text" id="sd_${s.id}" value="${esc(s.desc||'')}"></td><td>${MEDIA.filter(m=>m.section===s.id).length}</td>
  <td class="acts"><button class="btn sm" onclick="saveSec('${s.id}')">حفظ</button><button class="btn sm danger" onclick="delSec('${s.id}')">حذف</button></td></tr>`).join('')}</tbody></table></div>
  <div class="panel"><h3>إضافة قسم جديد</h3><div class="row"><div><label>اسم القسم</label><input type="text" id="nsT" placeholder="مثال: الدورات التدريبية"></div><div><label>وصف قصير</label><input type="text" id="nsD"></div></div>
  <button class="btn primary" style="margin-top:12px" onclick="addSec()">إضافة القسم</button></div>`;
}
const siteSave = (fn,msg) => saveData('site',s=>{ s.sections=s.sections||[]; fn(s); return s; },msg).then(()=>{toast('✅ تم الحفظ');render()}).catch(e=>toast('❌ '+e.message,6000));
function addSec(){ const t=$('#nsT').value.trim(); if(!t) return toast('اكتب اسم القسم'); siteSave(s=>s.sections.push({id:'s'+uid(),title:t,desc:$('#nsD').value.trim(),order:s.sections.length+1}),`قسم جديد: ${t}`); }
function saveSec(id){ siteSave(s=>{ const x=s.sections.find(y=>y.id===id); x.title=$('#st_'+id).value; x.desc=$('#sd_'+id).value; },'تعديل قسم'); }
function delSec(id){ const n=MEDIA.filter(m=>m.section===id).length; if(!confirm(`حذف القسم؟ ${n?`(${n} منشور فيه سيبقى محفوظاً لكن لن يظهر في قسم)`:''}`)) return; siteSave(s=>{ s.sections=s.sections.filter(x=>x.id!==id) },'حذف قسم'); }
function moveSec(i,d){ siteSave(s=>{ s.sections.sort((a,b)=>(a.order??99)-(b.order??99)); const j=i+d; if(j<0||j>=s.sections.length) return; [s.sections[i],s.sections[j]]=[s.sections[j],s.sections[i]]; s.sections.forEach((x,k)=>x.order=k+1); },'ترتيب الأقسام'); }

/* ---------- إعدادات الموقع ---------- */
function vSettings(){
  const s=SITE.settings||{}, c=s.contact||{}, so=s.social||{};
  const f=(id,l,v,t='text')=>`<div><label>${l}</label><input type="${t}" id="${id}" value="${esc(v||'')}"></div>`;
  return `<div class="panel"><h3>الهوية والنصوص</h3><div class="row">${f('sNameAr','اسم الموقع',s.nameAr)}${f('sNameEn','الاسم بالإنجليزي',s.nameEn)}${f('sOrgAr','اسم الاتحاد/الجهة',s.orgAr)}${f('sOrgEn','اسم الجهة بالإنجليزي',s.orgEn)}</div>
  <div class="row">${f('sHeroT','عنوان الواجهة الرئيسية',s.heroTitle)}${f('sHeroS','النص تحت العنوان',s.heroSub)}${f('sHeroTEn','العنوان بالإنجليزي',s.heroTitleEn)}${f('sHeroSEn','النص بالإنجليزي',s.heroSubEn)}</div>
  ${f('sNat','مقدمة صفحة المنتخب الوطني',s.nationalIntro)}
  <label>نبذة عن الاتحاد (صفحة "عن الاتحاد")</label><textarea id="sAbout" style="min-height:160px">${esc(s.about||'')}</textarea>
  <label>النبذة بالإنجليزي (About — English)</label><textarea id="sAboutEn" dir="ltr" style="min-height:120px">${esc(s.aboutEn||'')}</textarea>
  ${f('sNatEn','National team intro (English)',s.nationalIntroEn)}
  <div class="row"><div><label>الشعار (استبدال)</label><input type="file" id="sLogo" accept="image/*"><img src="${esc(s.logo||'')}" style="width:70px;margin-top:8px"></div>
  <div><label>فيديو خلفية الواجهة (MP4 حتى 95MB، يفضل أقل من 15MB)</label><input type="file" id="sHeroVid" accept="video/mp4,video/webm">${s.heroVideo?`<div class="help">🎬 يوجد فيديو حالي — <label style="display:inline"><input type="checkbox" id="sHeroVidRm"> إزالته</label></div>`:''}<label>أو رابط فيديو MP4 مباشر</label><input type="url" id="sHeroVidUrl" value="${esc(s.heroVideo&&!String(s.heroVideo).startsWith('media/')?s.heroVideo:'')}" dir="ltr"></div>
  <div><label>صورة خلفية الواجهة</label><input type="file" id="sHero" accept="image/*">${s.heroImage?`<img src="${esc(s.heroImage)}" style="width:140px;margin-top:8px;border-radius:8px">`:''}</div></div></div>
  <div class="panel"><h3>التواصل</h3><div class="row">${f('cPhone','الهاتف',c.phone)}${f('cWa','واتساب (مع رمز الدولة 964...)',c.whatsapp)}${f('cEmail','البريد الإلكتروني',c.email)}${f('cAddr','العنوان',c.address)}</div>
  <div class="row">${Object.keys(SOCIAL_NAMES).map(k=>f('so_'+k,SOCIAL_NAMES[k],so[k],'url')).join('')}</div>
  <div class="row">${f('sMap','رابط خريطة Google (Embed)',s.mapEmbed,'url')}${f('sForm','رابط استقبال نموذج التواصل (Formspree)',s.formEndpoint,'url')}</div>
  <div class="row">${f('sSbU','Supabase Project URL',s.supabaseUrl,'url')}${f('sSbK','Supabase anon public key',s.supabaseAnonKey)}</div>
  <p class="help">خريطة: Google Maps ← مشاركة ← تضمين خريطة ← انسخ الرابط داخل src. نموذج التواصل: أنشئ نموذجاً مجانياً في formspree.io والصق رابطه لتصل الرسائل إلى بريدك؛ إن تركته فارغاً تُرسل الرسائل عبر واتساب أو البريد.</p></div>
  <button class="btn primary" id="sSave">حفظ الإعدادات</button>
  <div class="panel" style="margin-top:20px"><h3>تغيير كلمة سر الإدارة</h3><div class="row">${f('np1','كلمة السر الجديدة','','password')}${f('np2','تأكيدها','','password')}</div><button class="btn" style="margin-top:12px" id="npSave">تغيير</button><p class="help">استخدم 10 أحرف على الأقل. الحماية الحقيقية للتعديل هي رمز GitHub الذي لا يُحفظ في الموقع.</p></div>`;
}
bind.settings=()=>{
  $('#sSave').onclick=async()=>{
    if(!ready()) return toast('اربط GitHub أولاً');
    const extra=[]; const patch={};
    try{
      const lf=$('#sLogo').files[0]; if(lf){ const r=await processImage(lf,512,128); patch.logo=`media/site/logo-${Date.now()}.${r.ext==='gif'?'gif':'webp'}`; extra.push({path:patch.logo,b64:await blobB64(r.full)}); }
      const hf=$('#sHero').files[0]; if(hf){ const r=await processImage(hf,2400,600); patch.heroImage=`media/site/hero-${Date.now()}.${r.ext}`; extra.push({path:patch.heroImage,b64:await blobB64(r.full)}); }
      const vf=$('#sHeroVid').files[0]; if(vf){ if(vf.size>MAX_GH) throw new Error('الفيديو أكبر من 95MB'); patch.heroVideo=`media/site/hero-${Date.now()}.${(vf.name.split('.').pop()||'mp4').toLowerCase()}`; toast('جارِ رفع الفيديو...',20000); extra.push({path:patch.heroVideo,sha:await uploadBlob(await blobB64(vf),p=>toast('رفع الفيديو '+Math.round(p*100)+'%',20000))}); }
      else if($('#sHeroVidRm')?.checked) patch.heroVideo=''; else if($('#sHeroVidUrl').value.trim()) patch.heroVideo=$('#sHeroVidUrl').value.trim();
      const v=id=>$('#'+id).value.trim(); const social={}; Object.keys(SOCIAL_NAMES).forEach(k=>{ if(v('so_'+k)) social[k]=v('so_'+k) });
      await saveData('site',s=>{ Object.assign(s.settings,{nameAr:v('sNameAr'),nameEn:v('sNameEn'),orgAr:v('sOrgAr'),orgEn:v('sOrgEn'),heroTitle:v('sHeroT'),heroSub:v('sHeroS'),heroTitleEn:v('sHeroTEn'),heroSubEn:v('sHeroSEn'),nationalIntro:v('sNat'),mapEmbed:v('sMap'),supabaseUrl:v('sSbU'),supabaseAnonKey:v('sSbK'),formEndpoint:v('sForm'),about:$('#sAbout').value,aboutEn:$('#sAboutEn').value,nationalIntroEn:v('sNatEn'),contact:{phone:v('cPhone'),whatsapp:v('cWa'),email:v('cEmail'),address:v('cAddr')},social},patch); return s; },'تحديث إعدادات الموقع',extra);
      toast('✅ تم حفظ الإعدادات'); render();
    }catch(e){ toast('❌ '+e.message,6000) }
  };
  $('#npSave').onclick=async()=>{
    const a=$('#np1').value; if(a.length<10) return toast('كلمة السر قصيرة (10 أحرف على الأقل)'); if(a!==$('#np2').value) return toast('التأكيد غير مطابق');
    if(!ready()) return toast('اربط GitHub أولاً');
    const h=await sha256(a); try{ await saveData('site',s=>{ s.settings.adminHash=h; return s; },'تغيير كلمة سر الإدارة'); toast('✅ تم تغيير كلمة السر'); render(); }catch(e){ toast('❌ '+e.message,6000) }
  };
};

/* ---------- ربط GitHub ---------- */
function vGithub(){
  const c=ghCfg();
  return `<div class="panel"><h3>ربط المستودع</h3>
  <div class="row"><div><label>اسم المستخدم أو المنظمة</label><input type="text" id="gO" value="${esc(c.owner||'')}" dir="ltr"></div><div><label>اسم المستودع</label><input type="text" id="gR" value="${esc(c.repo||'')}" dir="ltr"></div><div><label>الفرع</label><input type="text" id="gB" value="${esc(c.branch)}" dir="ltr"></div></div>
  <label>رمز الوصول (Fine-grained token)</label><input type="password" id="gT" value="${esc(c.token)}" dir="ltr" placeholder="github_pat_...">
  <label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="gRem" ${localStorage.getItem('jt_tok')?'checked':''}> تذكّر الرمز على هذا الجهاز فقط (لا تفعّله على جهاز مشترك)</label>
  <div style="margin-top:14px;display:flex;gap:10px"><button class="btn primary" id="gSave">حفظ واختبار الاتصال</button><button class="btn danger" onclick="sessionStorage.removeItem('jt_tok');localStorage.removeItem('jt_tok');render()">مسح الرمز</button></div><p class="help" id="gMsg"></p></div>
  <div class="panel"><h3>كيف تحصل على الرمز؟</h3><ol style="padding-inline-start:20px;color:var(--muted)">
  <li>ادخل GitHub ← صورتك ← <b>Settings</b> ← <b>Developer settings</b> ← <b>Personal access tokens</b> ← <b>Fine-grained tokens</b> ← <b>Generate new token</b>.</li>
  <li>في <b>Repository access</b> اختر <b>Only select repositories</b> وحدد مستودع الموقع فقط.</li>
  <li>في <b>Permissions ← Repository permissions</b> اجعل <b>Contents</b> = <b>Read and write</b>.</li>
  <li>انسخ الرمز والصقه هنا. لا ترسله لأحد ولا تضعه داخل ملفات الموقع.</li></ol></div>`;
}
bind.github=()=>{
  $('#gSave').onclick=async()=>{
    localStorage.setItem('jt_gh',JSON.stringify({owner:$('#gO').value.trim(),repo:$('#gR').value.trim(),branch:$('#gB').value.trim()||'main'}));
    const t=$('#gT').value.trim(); sessionStorage.setItem('jt_tok',t); if($('#gRem').checked) localStorage.setItem('jt_tok',t); else localStorage.removeItem('jt_tok');
    $('#gMsg').textContent='جارِ الاختبار...';
    try{ const r=await gh(''); if(!r.permissions?.push) throw new Error('الرمز لا يملك صلاحية الكتابة'); await reload(); $('#gMsg').textContent='✅ تم الاتصال بالمستودع '+r.full_name; toast('✅ تم الربط'); }
    catch(e){ $('#gMsg').textContent='❌ '+e.message; }
  };
};



/* ---------- سجل النشاط (محلي على هذا الجهاز) ---------- */
function logAct(msg){ const l=JSON.parse(localStorage.getItem('jt_log')||'[]'); l.unshift({msg,at:new Date().toISOString()}); localStorage.setItem('jt_log',JSON.stringify(l.slice(0,50))); }

/* ---------- لوحة المعلومات ---------- */
function vDash(){
  const P=DATA.players||[], now=new Date(), soon=new Date(Date.now()+30*864e5);
  const expiring=P.filter(p=>p.membershipExpiry&&new Date(p.membershipExpiry)<=soon);
  const pending=Object.entries(COLS).flatMap(([k,c])=>(DATA[k]||[]).filter(x=>/قيد التحقق/.test(x.status||'')).map(x=>[k,c,x]));
  const next=(DATA.championships||[]).filter(c=>c.date&&new Date(c.date)>=now).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const log=JSON.parse(localStorage.getItem('jt_log')||'[]');
  return `<h2 style="margin-bottom:18px">لوحة المعلومات</h2>
  <div class="stats" style="margin:0 0 20px">${Object.entries(COLS).map(([k,c])=>`<div class="stat" style="cursor:pointer" onclick="go('c:${k}')"><b>${(DATA[k]||[]).length}</b><span>${c.icon} ${c.title}</span></div>`).join('')}<div class="stat" style="cursor:pointer" onclick="go('library')"><b>${MEDIA.length}</b><span>🗂️ صور وفيديو</span></div></div>
  <div class="row" style="gap:20px">
   <div class="panel"><h3>⚡ إجراءات سريعة</h3><div class="acts">${[['news','+ خبر جديد'],['championships','+ بطولة'],['players','+ لاعب'],['announcements','+ إعلان'],['albums','+ ألبوم'],['certificates','+ شهادة']].map(([k,l])=>`<button class="btn sm" onclick="go('c:${k}',true)">${l}</button>`).join('')}<button class="btn sm" onclick="go('media')">📤 رفع وسائط</button></div></div>
   <div class="panel"><h3>🏆 البطولات القادمة</h3>${next.slice(0,4).map(c=>`<div>• ${esc(c.title)} <span class="help">${fmtDate(c.date)}</span></div>`).join('')||'<p class="help">لا يوجد</p>'}</div>
  </div>
  <div class="row" style="gap:20px">
   <div class="panel"><h3>⏳ عضويات تنتهي خلال 30 يوماً (${expiring.length})</h3>${expiring.slice(0,8).map(p=>`<div>• ${esc(p.name)} <span class="help">${fmtDate(p.membershipExpiry)}</span></div>`).join('')||'<p class="help">لا يوجد</p>'}</div>
   <div class="panel"><h3>🕓 بانتظار التحقق (${pending.length})</h3>${pending.slice(0,8).map(([k,c,x])=>`<div>• ${c.icon} ${esc(x[c.label])}</div>`).join('')||'<p class="help">لا يوجد</p>'}</div>
  </div>
  <div class="panel"><h3>📈 زوار الموقع (آخر 30 يوماً)</h3><div id="stats" class="help">جارِ التحميل...</div></div>
  <div class="panel"><h3>🌐 ترجمات إنجليزية ناقصة</h3>${(()=>{ const miss=[]; const chk=(k,f)=>(DATA[k]||[]).forEach(x=>{ if(!x[f+'En']&&x[f]) miss.push([k,x]); }); chk('news','title');chk('pages','title');chk('championships','title');chk('announcements','title');chk('board','name');chk('clubs','name'); if(!SITE.settings?.aboutEn&&SITE.settings?.about) miss.push(['settings',{title:'نبذة عن الاتحاد'}]);
     return miss.length?`<p class="help">${miss.length} عنصر بدون نسخة إنجليزية. عند فتح الموقع بالإنجليزية تظهر هذه العناصر بالعربية.</p><ul style="margin-top:8px;padding-inline-start:18px">${miss.slice(0,10).map(([k,x])=>`<li><a href="#" onclick="${k==='settings'?"go('settings')":`go('c:${k}');EDIT=structuredClone(DATA['${k}'].find(r=>r.id==='${x.id}'));render()`};return false">${COLS[k]?.icon||'⚙️'} ${esc(x.title||x.name)}</a></li>`).join('')}</ul>`:'<p class="help">✅ كل المحتوى مترجم</p>'; })()}</div>
  <div class="panel"><h3>📝 آخر النشاطات على هذا الجهاز</h3>${log.slice(0,10).map(l=>`<div class="help">${new Date(l.at).toLocaleString('ar-IQ')} — ${esc(l.msg)}</div>`).join('')||'<p class="help">لا يوجد</p>'}<p class="help">السجل الكامل لكل التعديلات موجود في GitHub ← Commits.</p></div>`;
}
bind.dash=async()=>{ try{ const st=SITE.settings; if(!st.supabaseUrl) return $('#stats').textContent='يتطلب ربط Supabase';
  const since=new Date(Date.now()-29*864e5).toISOString().slice(0,10);
  const rows=await (await fetch(`${st.supabaseUrl}/rest/v1/page_views?select=*&day=gte.${since}`,{headers:{apikey:st.supabaseAnonKey,Authorization:`Bearer ${st.supabaseAnonKey}`}})).json();
  const days={}, pages={}; rows.forEach(r=>{ days[r.day]=(days[r.day]||0)+r.views; pages[r.path]=(pages[r.path]||0)+r.views; });
  const list=Array.from({length:30},(_,i)=>{ const d=new Date(Date.now()-(29-i)*864e5).toISOString().slice(0,10); return [d,days[d]||0]; }), mx=Math.max(1,...list.map(x=>x[1])), tot=list.reduce((a,b)=>a+b[1],0), td=list[29][1];
  const NM={'/':'الرئيسية','/news':'الأخبار','/news/*':'خبر','/players':'اللاعبون','/players/*':'ملف لاعب','/register':'التسجيل','/championships':'البطولات','/championships/*':'بطولة','/live':'المباشر','/live/*':'بطولة مباشرة','/ranking':'الترتيب','/map':'الخريطة','/calendar':'التقويم','/contact':'التواصل','/verify':'التحقق','/verify/*':'تحقق عضوية','/clubs':'الأندية','/clubs/*':'نادٍ','/media':'المركز الإعلامي','/page/*':'صفحة تعريفية'};
  $('#stats').innerHTML=`<div class="row" style="gap:12px;margin-bottom:12px"><div class="stat"><b>${td}</b><span>زيارة اليوم</span></div><div class="stat"><b>${tot}</b><span>زيارة خلال 30 يوماً</span></div><div class="stat"><b>${Math.round(tot/30)}</b><span>متوسط يومي</span></div></div>
   <div style="display:flex;align-items:flex-end;gap:3px;height:110px;border-bottom:1px solid var(--line);padding-bottom:2px">${list.map(([d,v])=>`<div title="${d}: ${v}" style="flex:1;height:${Math.max(2,v/mx*100)}%;background:linear-gradient(var(--gold),#36c6ff);border-radius:3px 3px 0 0;opacity:${v?1:.25}"></div>`).join('')}</div>
   <h4 style="margin:14px 0 6px">أكثر الصفحات زيارة</h4>${Object.entries(pages).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([p,v])=>`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>${NM[p]||p}</span><b>${v}</b></div>`).join('')||'<p class="help">لا توجد زيارات مسجلة بعد</p>'}`;
 }catch(e){ $('#stats').textContent='تعذر تحميل الإحصاءات'; } };
function go(t,isNew){ tab=t; EDIT=isNew?{}:null; drawAside(); render(); scrollTo(0,0); }

/* ---------- المحرر العام لكل الأقسام ---------- */
let EDIT=null; // null = عرض القائمة، {} = جديد، سجل = تعديل
const SHOW_NEW = {};
function fieldHTML(f, v){
  const [k,label,type,req,opts]=f, id='f_'+k, R=req?' *':'';
  const L_=`<label>${label}${R}</label>`;
  switch(type){
    case 'textarea': return `<div style="grid-column:1/-1">${L_}<textarea id="${id}">${esc(v||'')}</textarea></div>`;
    case 'md': return `<div style="grid-column:1/-1">${L_}<textarea id="${id}" style="min-height:200px">${esc(v||'')}</textarea><div class="help">تنسيق: # عنوان رئيسي — ## عنوان فرعي — - عنصر قائمة — **نص عريض** — [نص](https://رابط)</div></div>`;
    case 'lines': return `<div style="grid-column:1/-1">${L_}<textarea id="${id}">${esc((v||[]).join('\n'))}</textarea></div>`;
    case 'results': return `<div style="grid-column:1/-1">${L_}<textarea id="${id}" style="min-height:180px;font-family:monospace" placeholder="ذهبية | أحمد علي | نادي بغداد | تحت 18 سنة - 60 كغم\nفضية | ...">${esc(v||'')}</textarea><div class="help">سطر لكل فائز: الميدالية (ذهبية/فضية/برونزية) | اسم اللاعب كما هو مسجل | النادي | الفئة. الميداليات وجداول التصنيف تُحسب تلقائياً، واسم اللاعب المطابق يتحول إلى رابط لصفحته.</div><div class="help" id="${id}_pv"></div></div>`;
    case 'select': return `<div>${L_}<select id="${id}"><option value="">—</option>${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`;
    case 'bool': return `<div style="align-self:end"><label style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="${id}" ${v?'checked':''}> ${label}</label></div>`;
    case 'date': return `<div>${L_}<input type="date" id="${id}" value="${esc((v||'').slice(0,10))}" style="width:100%;padding:11px 14px;border-radius:12px;background:var(--ink);border:1px solid var(--line)"></div>`;
    case 'number': return `<div>${L_}<input type="number" id="${id}" value="${esc(v??'')}"></div>`;
    case 'url': return `<div>${L_}<input type="url" id="${id}" value="${esc(v||'')}" dir="ltr" placeholder="https://"></div>`;
    case 'image': return `<div>${L_}<input type="file" id="${id}" accept="image/*"><img id="${id}_pv" src="${esc(imgThumb(v))}" style="max-width:140px;margin-top:8px;border-radius:10px;${v?'':'display:none'}">${v?`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="${id}_rm"> إزالة الصورة</label>`:''}</div>`;
    case 'images': return `<div style="grid-column:1/-1">${L_}<input type="file" id="${id}" accept="image/*" multiple><div class="help">يمكنك اختيار عدد كبير من الصور دفعة واحدة، بأي حجم.</div><div id="${id}_ex" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">${(v||[]).map((im,i)=>`<label style="position:relative;margin:0"><img src="${esc(imgThumb(im))}" style="width:90px;height:90px;object-fit:cover;border-radius:10px"><input type="checkbox" data-keep="${i}" checked style="position:absolute;top:4px;inset-inline-start:4px"></label>`).join('')}</div><div id="${id}_new" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"></div>${(v||[]).length?'<div class="help">أزل علامة ✓ عن أي صورة لحذفها.</div>':''}</div>`;
    case 'file': return `<div>${L_}<input type="file" id="${id}">${v?`<div class="help"><a href="${esc(v)}" target="_blank">📎 الملف الحالي</a></div>`:''}</div>`;
    case 'social': return `<div style="grid-column:1/-1">${L_}<div class="row">${Object.keys(SOCIAL_NAMES).map(s=>`<div><label>${SOCIAL_NAMES[s]}</label><input type="url" id="${id}_${s}" value="${esc(v?.[s]||'')}" dir="ltr" placeholder="https://"></div>`).join('')}</div></div>`;
    case 'belt': return `<div style="grid-column:1/-1"><div class="row"><div><label>لون الحزام</label><select id="${id}_c"><option value="">—</option>${Object.keys(BELTS).map(b=>`<option ${b===EDIT?.beltColor?'selected':''}>${b}</option>`).join('')}<option value="__c" ${EDIT?.beltColor&&!BELTS[EDIT.beltColor]?'selected':''}>لون آخر...</option></select></div>
      <div><label>لون مخصص</label><div style="display:flex;gap:8px"><input type="text" id="${id}_n" placeholder="اسم اللون" value="${esc(EDIT?.beltColor&&!BELTS[EDIT.beltColor]?EDIT.beltColor:'')}"><input type="color" id="${id}_h" value="${esc(EDIT?.beltHex||'#888888')}" style="width:56px;height:46px;border:0;background:none"></div></div>
      <div><label>مرتبة الحزام (مثل: دان 1، كيو 3)</label><input type="text" id="${id}_r" value="${esc(EDIT?.beltRank||'')}"></div></div></div>`;
    default: return `<div>${L_}<input type="text" id="${id}" value="${esc(v||'')}"></div>`;
  }
}
function vCol(k){
  const c=COLS[k], list=(DATA[k]||[]);
  if(EDIT) return `<div class="panel"><div style="display:flex;justify-content:space-between;align-items:center"><h3>${c.icon} ${EDIT.id?'تعديل':'إضافة'} — ${c.title}</h3><button class="btn sm" onclick="EDIT=null;render()">← رجوع للقائمة</button></div>
    <div class="row">${c.fields.map(f=>fieldHTML(f,EDIT[f[0]])).join('')}</div>
    <div style="margin-top:20px;display:flex;gap:10px;align-items:center"><button class="btn primary" id="cSave">💾 حفظ ونشر</button><button class="btn" onclick="EDIT=null;render()">إلغاء</button><span class="help" id="cMsg"></span></div></div>`;
  const sorted=[...list].sort((a,b)=> c.sort ? new Date(b[c.sort]||0)-new Date(a[c.sort]||0) : (a.order??999)-(b.order??999));
  return `<div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><h3>${c.icon} ${c.title} (${list.length})</h3><div class="acts"><input class="search" id="cq" placeholder="بحث..."><button class="btn primary" onclick="EDIT={};render()">+ إضافة</button></div></div>
  <div style="overflow:auto;margin-top:12px"><table><tbody id="ct">${sorted.map((x,i)=>{ const im=c.img?x[c.img]:(x.images?.[0]); return `<tr data-s="${esc(JSON.stringify(x).toLowerCase())}"><td>${im?`<img src="${esc(imgThumb(im))}">`:`<span style="font-size:1.6rem">${c.icon}</span>`}</td><td><b>${esc(x[c.label]||'')}</b> ${x.hidden?'<span class="badge">مخفي</span>':''} ${x.status?`<span class="badge">${esc(x.status)}</span>`:''}<div class="help">${esc([x.date&&fmtDate(x.date),x.club,x.role,x.category,x.holder,x.memberId].filter(Boolean).join(' · '))}</div></td>
  <td class="acts">${k==='certificates'?`<button class="btn sm primary" onclick="printCert('${x.id}')">🖨️ طباعة</button>`:''}${c.sort?'':`<button class="btn sm" onclick="moveRec('${k}','${x.id}',-1)">▲</button><button class="btn sm" onclick="moveRec('${k}','${x.id}',1)">▼</button>`}<button class="btn sm" onclick="EDIT=structuredClone(DATA['${k}'].find(r=>r.id==='${x.id}'));render();scrollTo(0,0)">تعديل</button><button class="btn sm" onclick="toggleRec('${k}','${x.id}')">${x.hidden?'إظهار':'إخفاء'}</button><button class="btn sm danger" onclick="delRec('${k}','${x.id}')">حذف</button></td></tr>`}).join('')||'<tr><td>لا يوجد شيء بعد — اضغط «+ إضافة»</td></tr>'}</tbody></table></div></div>`;
}
function bindCol(k){
  const c=COLS[k];
  if(!EDIT){ const q=$('#cq'); if(q) q.oninput=()=>{ const v=q.value.trim().toLowerCase(); document.querySelectorAll('#ct tr').forEach(r=>r.style.display=!v||r.dataset.s.includes(v)?'':'none'); }; return; }
  c.fields.forEach(([key,,type])=>{
    const el=$('#f_'+key);
    if(type==='image') el.onchange=()=>{ const f=el.files[0]; if(f){ const p=$('#f_'+key+'_pv'); p.src=URL.createObjectURL(f); p.style.display='block'; } };
    if(type==='images') el.onchange=()=>{ $('#f_'+key+'_new').innerHTML=[...el.files].map(f=>`<img src="${URL.createObjectURL(f)}" style="width:90px;height:90px;object-fit:cover;border-radius:10px;outline:2px solid var(--gold)">`).join(''); };
    if(type==='results'){ const pv=()=>{ const r=parseResults(el.value); $('#f_'+key+'_pv').textContent=r.length?`✔ ${r.length} نتيجة مقروءة: 🥇${r.filter(x=>x.medal==='gold').length} 🥈${r.filter(x=>x.medal==='silver').length} 🥉${r.filter(x=>x.medal==='bronze').length}`:''; }; el.oninput=pv; pv(); }
  });
  $('#cSave').onclick=()=>saveRec(k);
}
async function saveRec(k){
  if(!ready()) return toast('اربط GitHub أولاً');
  const c=COLS[k], msg=$('#cMsg'), btn=$('#cSave'); btn.disabled=true;
  try{
    const rec={...EDIT}; rec.id=rec.id||uid(); const extra=[]; const stamp=Date.now();
    for(const [key,label,type,req] of c.fields){
      const el=$('#f_'+key), val=el?.value?.trim?.();
      if(type==='bool') rec[key]=el.checked;
      else if(type==='lines') rec[key]=lines(el.value);
      else if(type==='number') rec[key]=el.value===''?null:+el.value;
      else if(type==='md'||type==='textarea'||type==='results') rec[key]=el.value;
      else if(type==='social'){ rec[key]={}; Object.keys(SOCIAL_NAMES).forEach(s=>{ const v=$(`#f_${key}_${s}`).value.trim(); if(v) rec[key][s]=v; }); }
      else if(type==='belt'){ const sel=$(`#f_${key}_c`).value, cu=sel==='__c'; rec.beltColor=cu?$(`#f_${key}_n`).value.trim():sel; rec.beltHex=cu?$(`#f_${key}_h`).value:undefined; rec.beltRank=$(`#f_${key}_r`).value.trim(); }
      else if(type==='image'){
        const f=el.files[0];
        if($('#f_'+key+'_rm')?.checked){ if(String(rec[key]).startsWith('media/')) extra.push({path:rec[key],del:true}); rec[key]=''; }
        if(f){ msg.textContent='جارِ معالجة '+label+'...'; const r=await processImage(f,1800,600); const p=`media/${k}/${stamp}-${slug(f.name)}.${r.ext}`; extra.push({path:p,b64:await blobB64(r.full)}); if(String(rec[key]||'').startsWith('media/')) extra.push({path:rec[key],del:true}); rec[key]=p; }
      }
      else if(type==='images'){
        const old=rec[key]||[], keep=[...document.querySelectorAll(`#f_${key}_ex [data-keep]`)].map(x=>x.checked);
        old.forEach((im,i)=>{ if(!keep[i]) [im.src,im.thumb].forEach(p=>p?.startsWith('media/')&&extra.push({path:p,del:true})); });
        const next=old.filter((_,i)=>keep[i]);
        const files=[...el.files];
        for(let i=0;i<files.length;i++){ msg.textContent=`جارِ رفع الصور ${i+1}/${files.length}...`; const f=files[i], r=await processImage(f,2000,600), base=`media/${k}/${stamp}-${i}-${slug(f.name)}`;
          const src=`${base}.${r.ext}`, th=`${base}-t.webp`;
          extra.push({path:src,sha:await uploadBlob(await blobB64(r.full))}); extra.push({path:th,sha:await uploadBlob(await blobB64(r.thumb))});
          next.push({src,thumb:th,w:r.w,h:r.h}); }
        rec[key]=next;
      }
      else if(type==='file'){ const f=el.files[0]; if(f){ if(f.size>MAX_GH) throw new Error('الملف أكبر من 95MB'); msg.textContent='جارِ رفع الملف...'; const p=`media/docs/${stamp}-${slug(f.name)}.${(f.name.split('.').pop()||'pdf').toLowerCase()}`; extra.push({path:p,sha:await uploadBlob(await blobB64(f),x=>msg.textContent=`جارِ رفع الملف ${Math.round(x*100)}%`)}); if(String(rec[key]||'').startsWith('media/')) extra.push({path:rec[key],del:true}); rec[key]=p; } }
      else rec[key]=val;
      if(req && type!=='belt' && !rec[key]) throw new Error(`الحقل «${label}» مطلوب`);
    }
    if(k==='players'&&!rec.memberId){ const y=new Date().getFullYear(); const n=(DATA.players||[]).map(p=>+(String(p.memberId||'').match(/(\d+)$/)||[])[1]||0); rec.memberId=`IJF-${y}-${String(Math.max(0,...n)+1).padStart(4,'0')}`; }
    if(c.sort&&!rec[c.sort]) rec[c.sort]=new Date().toISOString().slice(0,10);
    rec.updatedAt=new Date().toISOString(); rec.createdAt=rec.createdAt||rec.updatedAt;
    if(rec.order==null) rec.order=(DATA[k]||[]).length+1;
    msg.textContent='جارِ النشر...';
    await saveData(k,a=>{ const i=a.findIndex(x=>x.id===rec.id); if(i>=0) a[i]=rec; else a.unshift(rec); return a; },`${EDIT.id?'تعديل':'إضافة'} ${c.title}: ${rec[c.label]}`,extra);
    EDIT=null; toast('✅ تم الحفظ — يظهر في الموقع خلال دقيقة أو دقيقتين',4500); render();
  }catch(e){ msg.textContent='❌ '+e.message; btn.disabled=false; }
}
async function delRec(k,id){
  const c=COLS[k], x=DATA[k].find(r=>r.id===id); if(!confirm(`حذف «${x[c.label]}» نهائياً؟ لا يمكن التراجع إلا من سجل GitHub.`)) return;
  const files=[]; c.fields.forEach(([key,,type])=>{ const v=x[key]; if(type==='image'||type==='file'){ if(String(v||'').startsWith('media/')) files.push(v); } if(type==='images') (v||[]).forEach(im=>files.push(im.src,im.thumb)); });
  try{ await saveData(k,a=>a.filter(r=>r.id!==id),`حذف من ${c.title}: ${x[c.label]}`,files.filter(p=>p&&p.startsWith('media/')).map(path=>({path,del:true}))); toast('🗑️ تم الحذف'); render(); }catch(e){ toast('❌ '+e.message,6000) }
}
async function toggleRec(k,id){ try{ await saveData(k,a=>{ const x=a.find(r=>r.id===id); x.hidden=!x.hidden; return a; },'إظهار/إخفاء'); render(); }catch(e){ toast('❌ '+e.message,6000) } }
async function moveRec(k,id,d){ try{ await saveData(k,a=>{ a.sort((x,y)=>(x.order??999)-(y.order??999)); const i=a.findIndex(r=>r.id===id), j=i+d; if(j<0||j>=a.length) return a; [a[i],a[j]]=[a[j],a[i]]; a.forEach((x,n)=>x.order=n+1); return a; },'إعادة ترتيب'); render(); }catch(e){ toast('❌ '+e.message,6000) } }

/* ---------- النسخ الاحتياطي ---------- */
function vBackup(){
  return `<div class="panel"><h3>💾 نسخة احتياطية</h3><p class="help">GitHub يحفظ تلقائياً كل نسخة من كل تعديل (Commits)، ويمكنك استرجاع أي نسخة سابقة من هناك. هنا يمكنك أيضاً تنزيل نسخة من كل البيانات (بدون الصور والفيديو) في ملف واحد.</p>
  <button class="btn primary mt" onclick="downloadBackup()">⬇️ تنزيل نسخة البيانات (JSON)</button>
  <p class="help mt">لتنزيل الموقع كاملاً مع الصور والفيديو: افتح المستودع في GitHub ← زر Code ← Download ZIP.</p></div>`;
}
function downloadBackup(){
  const all={exportedAt:new Date().toISOString(),site:SITE,media:MEDIA,...DATA};
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(all,null,2)],{type:'application/json'})); a.download=`jiyutaido-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
}
if(sessionStorage.getItem('jt_auth')==='1') start();

/* ---------- Supabase: الطلبات والرسائل ---------- */
const sbCfg = () => ({url:(SITE.settings?.supabaseUrl||'').replace(/\/$/,''), key:SITE.settings?.supabaseAnonKey||''});
const sbTok = () => sessionStorage.getItem('jt_sb')||'';
async function sb(path,opt={}){
  const {url,key}=sbCfg();
  const r=await fetch(url+path,{...opt,headers:{apikey:key,Authorization:`Bearer ${sbTok()||key}`,'Content-Type':'application/json',...(opt.headers||{})}});
  if(r.status===401){ sessionStorage.removeItem('jt_sb'); throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى'); }
  if(!r.ok) throw new Error((await r.text()).slice(0,240));
  return r.status===204?null:r.json();
}
function sbLoginBox(){
  return `<div class="panel" style="max-width:460px"><h3>🔐 دخول قاعدة البيانات (Supabase)</h3><p class="help">استخدم البريد وكلمة السر للمستخدم الذي أنشأته في Supabase ← Authentication.</p>
  <label>البريد</label><input type="text" id="sbE" dir="ltr"><label>كلمة السر</label><input type="password" id="sbP" dir="ltr">
  <button class="btn primary mt" id="sbGo">دخول</button><p class="help" id="sbM"></p></div>`;
}
function bindSbLogin(){
  $('#sbGo').onclick=async()=>{ const {url,key}=sbCfg(); $('#sbM').textContent='...';
    try{ const r=await fetch(`${url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email:$('#sbE').value.trim(),password:$('#sbP').value})});
      const j=await r.json(); if(!r.ok) throw new Error(j.error_description||j.msg||'فشل الدخول'); sessionStorage.setItem('jt_sb',j.access_token); render(); }
    catch(e){ $('#sbM').textContent='❌ '+e.message; } };
}
const KIND={player:'لاعب جديد',renewal:'تجديد عضوية',coach:'مدرب',referee:'حكم',club:'نادٍ'};
let APPS=[], APP_F='pending';
function vApps(){
  if(!sbCfg().url) return `<div class="panel">⚠️ لم يُضبط Supabase بعد — أضف الرابط والمفتاح من «إعدادات الموقع».</div>`;
  if(!sbTok()) return sbLoginBox();
  return `<div class="panel"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px"><h3>📝 طلبات التسجيل</h3><div class="acts">${['pending','needs_docs','approved','rejected'].map(s=>`<button class="btn sm ${s===APP_F?'primary':''}" onclick="APP_F='${s}';render()">${{pending:'بانتظار المراجعة',needs_docs:'نواقص',approved:'مقبولة',rejected:'مرفوضة'}[s]}</button>`).join('')}<button class="btn sm" onclick="sessionStorage.removeItem('jt_sb');render()">خروج</button></div></div><div id="appList" class="mt">جارِ التحميل...</div></div>`;
}
bind.apps=async()=>{
  if(!sbCfg().url) return; if(!sbTok()) return bindSbLogin();
  try{ APPS=await sb(`/rest/v1/applications?status=eq.${APP_F}&order=created_at.desc&limit=200`); }
  catch(e){ $('#appList').innerHTML='❌ '+esc(e.message); return; }
  $('#appList').innerHTML=APPS.length?APPS.map(a=>`<div class="panel" style="background:var(--ink)"><div style="display:flex;gap:16px;flex-wrap:wrap"><img id="ph_${a.id}" style="width:110px;height:140px;object-fit:cover;border-radius:10px;background:var(--ink-3)">
   <div style="flex:1;min-width:240px"><span class="badge">${KIND[a.kind]||a.kind}</span> <b style="font-size:1.1rem">${esc(a.full_name)}</b> <span class="help">${new Date(a.created_at).toLocaleString('ar-IQ')}</span>
   <div class="help">${esc([a.full_name_en,a.dob,a.gender,a.governorate,a.club_name,[a.belt_color,a.belt_rank].filter(Boolean).join(' '),a.weight].filter(Boolean).join(' · '))}</div>
   <div class="help" dir="ltr" style="text-align:start">📞 ${esc(a.phone||'')} ${a.email?'· ✉️ '+esc(a.email):''}</div>${a.notes?`<div class="help">📝 ${esc(a.notes)}</div>`:''}
   <div id="docs_${a.id}" class="acts" style="margin-top:6px"></div>${a.admin_note?`<div class="help" style="color:var(--gold)">ملاحظة الإدارة: ${esc(a.admin_note)}</div>`:''}
   <div class="acts mt">${waBtns(a)}</div>
   ${['pending','needs_docs'].includes(a.status)?`<div class="acts mt"><button class="btn sm primary" onclick="approveApp('${a.id}')">✅ قبول ${a.kind==='player'||a.kind==='renewal'?'وإضافة للموقع':''}</button><button class="btn sm" onclick="setApp('${a.id}','needs_docs')">📎 طلب نواقص</button><button class="btn sm danger" onclick="setApp('${a.id}','rejected')">رفض</button></div>`:''}</div></div></div>`).join(''):'<p class="help">لا توجد طلبات</p>';
  for(const a of APPS){ signed(a.photo_path).then(u=>{ const i=$('#ph_'+a.id); if(i&&u) i.src=u; });
    (a.documents||[]).forEach((p,i)=>signed(p).then(u=>{ const d=$('#docs_'+a.id); if(d&&u) d.insertAdjacentHTML('beforeend',`<a class="btn sm" target="_blank" href="${u}">📄 مستمسك ${i+1}</a>`); })); }
};
function waNum(p){ let d=String(p||'').replace(/\D/g,''); if(d.startsWith('00')) d=d.slice(2); if(d.startsWith('0')) d='964'+d.slice(1); if(d.length===10&&d.startsWith('7')) d='964'+d; return d; }
function waBtns(a){
  const n=waNum(a.phone); if(!n) return '<span class="help">لا يوجد رقم هاتف</span>';
  const org=SITE.settings?.orgAr||'الاتحاد العراقي للجيوتايدو', site=location.href.replace(/admin\.html.*$/,''), ref=String(a.id).slice(0,8).toUpperCase();
  const msgs={
    approved:`مرحباً ${a.full_name} 👋\nيسعدنا إبلاغك بأنه تمت *الموافقة* على طلب تسجيلك في ${org} ✅\nرقم الطلب: ${ref}${a.kind==='player'||a.kind==='renewal'?`\nيمكنك عرض ملفك وبطاقة العضوية من صفحة اللاعبين:\n${site}#/players`:''}\nأهلاً بك في عائلة الجيوتايدو 🥋`,
    rejected:`مرحباً ${a.full_name}\nنأسف لإبلاغك بأنه تعذّر قبول طلب تسجيلك في ${org}.\nرقم الطلب: ${ref}${a.admin_note?`\nالسبب: ${a.admin_note}`:''}\nللاستفسار يمكنك الرد على هذه الرسالة.`,
    needs_docs:`مرحباً ${a.full_name}\nبخصوص طلب تسجيلك في ${org} (رقم ${ref})، نحتاج منك استكمال ما يلي:\n${a.admin_note||'—'}\nيرجى إرسالها بالرد على هذه الرسالة. شكراً لك.`,
    pending:`مرحباً ${a.full_name}\nتم استلام طلب تسجيلك في ${org} (رقم ${ref}) وهو قيد المراجعة حالياً. سنبلغك بالنتيجة قريباً.`};
  const st=a.status, lbl={approved:'💬 إبلاغه بالقبول',rejected:'💬 إبلاغه بالرفض',needs_docs:'💬 طلب النواقص',pending:'💬 إبلاغه بالاستلام'}[st];
  return `<a class="btn sm" style="background:#25D366;color:#fff;border-color:#25D366" target="_blank" href="https://wa.me/${n}?text=${encodeURIComponent(msgs[st])}">${lbl}</a><a class="btn sm" href="tel:${n}">📞 اتصال</a>`;
}
async function signed(path){ if(!path) return ''; try{ const j=await sb(`/storage/v1/object/sign/applications/${path}`,{method:'POST',body:JSON.stringify({expiresIn:3600})}); return sbCfg().url+'/storage/v1'+j.signedURL; }catch{ return ''; } }
async function setApp(id,status){
  const note=prompt(status==='rejected'?'سبب الرفض (اختياري):':'ما النواقص المطلوبة؟'); if(note===null) return;
  try{ await sb(`/rest/v1/applications?id=eq.${id}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status,admin_note:note,reviewed_at:new Date().toISOString()})}); const a=APPS.find(x=>x.id===id); if(a){ a.status=status; a.admin_note=note; const n=waNum(a.phone); if(n&&confirm('هل تريد إبلاغ المتقدم عبر واتساب الآن؟')) open(waBtns(a).match(/href="([^"]+)"/)[1].replace(/&amp;/g,'&'),'_blank'); } APP_F=status; render(); }catch(e){ toast('❌ '+e.message,6000); }
}
async function approveApp(id){
  const a=APPS.find(x=>x.id===id); if(!confirm(`قبول طلب ${a.full_name}؟`)) return;
  try{
    if(a.kind==='player'||a.kind==='renewal'){
      if(!ready()) throw new Error('اربط GitHub أولاً لإضافة اللاعب للموقع');
      const p=await sb('/rest/v1/rpc/approve_player',{method:'POST',body:JSON.stringify({app_id:id})});
      const extra=[]; let photo='';
      const u=await signed(a.photo_path);
      if(u){ const bl=await (await fetch(u)).blob(); const r=await processImage(new File([bl],'p.jpg',{type:bl.type}),1200,600); photo=`media/players/${Date.now()}-${slug(a.full_name_en||'player')}.${r.ext}`; extra.push({path:photo,b64:await blobB64(r.full)}); }
      const rec={id:uid(),memberId:p.member_id,name:a.full_name,nameEn:a.full_name_en||'',photo,gender:a.gender||'',beltColor:a.belt_color||'',beltRank:a.belt_rank||'',club:a.club_name||'',governorate:a.governorate||'',weight:a.weight||'',membershipExpiry:p.membership_expiry,status:'فعّالة',createdAt:new Date().toISOString()};
      await saveData('players',arr=>{ arr.push(rec); return arr; },`قبول لاعب: ${a.full_name} (${p.member_id})`,extra);
      toast(`✅ تم القبول — رقم العضوية ${p.member_id}`,6000);
    } else { await sb(`/rest/v1/applications?id=eq.${id}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'approved',reviewed_at:new Date().toISOString()})}); toast('✅ تم القبول — أضفه الآن من القسم المناسب'); }
    render();
  }catch(e){ toast('❌ '+e.message,7000); }
}
function vMsgs(){ if(!sbCfg().url) return `<div class="panel">⚠️ لم يُضبط Supabase بعد.</div>`; if(!sbTok()) return sbLoginBox(); return `<div class="panel"><h3>✉️ رسائل التواصل</h3><div id="msgL">جارِ التحميل...</div></div>`; }
bind.msgs=async()=>{ if(!sbCfg().url) return; if(!sbTok()) return bindSbLogin();
  try{ const l=await sb('/rest/v1/contact_messages?order=created_at.desc&limit=200');
    $('#msgL').innerHTML=l.map(m=>`<div class="panel" style="background:var(--ink);${m.handled?'opacity:.55':''}"><b>${esc(m.subject||'—')}</b> <span class="help">${new Date(m.created_at).toLocaleString('ar-IQ')}</span><div class="help">${esc(m.name)} · <span dir="ltr">${esc(m.email)} ${esc(m.phone||'')}</span></div><p style="white-space:pre-line;margin:8px 0">${esc(m.message)}</p>${m.handled?'':`<button class="btn sm" onclick="sb('/rest/v1/contact_messages?id=eq.${m.id}',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({handled:true})}).then(render)">✔ تمت المعالجة</button>`} <a class="btn sm" href="mailto:${esc(m.email)}">رد بالبريد</a></div>`).join('')||'<p class="help">لا توجد رسائل</p>'; }
  catch(e){ $('#msgL').textContent='❌ '+e.message; } };

/* ---------- طباعة الشهادة الرسمية ---------- */
function printCert(id){
  const c=(DATA.certificates||[]).find(x=>x.id===id); if(!c) return; const st=SITE.settings||{};
  const base=location.href.replace(/admin\.html.*$/,''), url=`${base}#/cert/${encodeURIComponent(c.number)}`;
  const q=qrcode(0,'M'); q.addData(url); q.make();
  const pres=(DATA.board||[]).find(b=>b.group==='رئاسة الاتحاد');
  const w=open('','_blank');
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة ${esc(c.number)}</title><link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;900&family=Amiri:wght@700&display=swap" rel="stylesheet"><style>
  @page{size:A4 landscape;margin:0}*{box-sizing:border-box;margin:0}body{font-family:Tajawal,sans-serif;background:#ddd}
  .c{width:297mm;height:210mm;margin:auto;background:#fffdf6;position:relative;padding:16mm 20mm;overflow:hidden}
  .c::before{content:"";position:absolute;inset:7mm;border:3px solid #b8860b;outline:1px solid #b8860b;outline-offset:-6px}
  .stripe{position:absolute;top:0;left:0;right:0;height:5mm;background:linear-gradient(90deg,#E30B17 0 20%,#F2D300 20% 40%,#0E5A12 40% 60%,#0A2FA0 60% 80%,#111 80%)}
  .wm{position:absolute;inset:0;background:url('${base}${st.logo||'assets/img/logo-512.png'}') center/120mm no-repeat;opacity:.06}
  .hd{display:flex;align-items:center;justify-content:space-between;position:relative}.hd img{width:30mm}
  .org{text-align:center}.org h2{font-size:20pt}.org div{letter-spacing:.2em;font-size:9pt;color:#555}
  h1{font-family:Amiri,serif;text-align:center;font-size:44pt;color:#8a6a00;margin:8mm 0 2mm;position:relative}
  .sub{text-align:center;font-size:13pt;color:#444;position:relative}.name{text-align:center;font-size:30pt;font-weight:900;margin:6mm auto 3mm;border-bottom:2px solid #b8860b;width:60%;padding-bottom:2mm;position:relative}
  .det{text-align:center;font-size:15pt;position:relative;line-height:1.9}
  .ft{position:absolute;bottom:20mm;left:22mm;right:22mm;display:flex;justify-content:space-between;align-items:flex-end}
  .sig{text-align:center;width:65mm}.sig .l{border-top:1px solid #333;margin-top:16mm;padding-top:2mm;font-size:11pt}
  .qr{text-align:center;font-size:8pt;color:#555}.qr img{width:28mm;height:28mm}.no{font-family:monospace;font-size:10pt;direction:ltr}
  @media print{body{background:none}.c{margin:0}.pb{display:none}}
  .pb{position:fixed;top:10px;left:10px;padding:10px 18px;font:700 14px Tajawal;background:#E6B800;border:0;border-radius:8px;cursor:pointer;z-index:9}
  </style></head><body><button class="pb" onclick="print()">🖨️ طباعة / حفظ PDF</button><div class="c"><div class="stripe"></div><div class="wm"></div>
  <div class="hd"><img src="${base}${st.logo||'assets/img/logo-256.png'}"><div class="org"><h2>${esc(st.orgAr||'الاتحاد العراقي للجيوتايدو')}</h2><div>${esc((st.orgEn||'IRAQI JIYUTAIDO FEDERATION').toUpperCase())}</div></div><img src="${base}${st.logo||'assets/img/logo-256.png'}"></div>
  <h1>${esc(c.type||'شهادة')}</h1><div class="sub">يشهد الاتحاد العراقي للجيوتايدو بأن</div>
  <div class="name">${esc(c.holder)}</div><div class="det">${esc(c.detail||'')}${c.issueDate?`<br>بتاريخ ${new Date(c.issueDate).toLocaleDateString('ar-IQ',{year:'numeric',month:'long',day:'numeric'})}`:''}${c.expiry?` — صالحة حتى ${new Date(c.expiry).toLocaleDateString('ar-IQ',{year:'numeric',month:'long',day:'numeric'})}`:''}</div>
  <div class="ft"><div class="sig"><div class="l">${esc(pres?.name||'رئيس الاتحاد')}<br><small>${esc(pres?.role||'رئيس الاتحاد')}</small></div></div>
  <div class="qr">${q.createImgTag(4,0)}<div>للتحقق امسح الرمز</div><div class="no">${esc(c.number)}</div></div>
  <div class="sig"><div class="l">ختم الاتحاد</div></div></div></div></body></html>`);
  w.document.close();
}
