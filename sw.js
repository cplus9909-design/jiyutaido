// شبكة أولاً ثم الكاش: المحتوى دائماً محدث، والموقع يفتح دون إنترنت بآخر نسخة
const C='jt-v4';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','assets/css/style.css','assets/js/common.js','assets/js/app.js','assets/img/logo-256.png'])))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('admin')) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok&&!u.pathname.match(/\.(mp4|mov|webm)$/i)){ const cp=r.clone(); caches.open(C).then(c=>c.put(e.request.url.split('?')[0],cp)); } return r; }).catch(()=>caches.match(e.request.url.split('?')[0])));
});

// فتح الرابط عند الضغط على الإشعار
self.addEventListener('notificationclick',e=>{ e.notification.close(); const u=e.notification.data?.url||'./'; e.waitUntil(clients.matchAll({type:'window'}).then(ws=>{ for(const w of ws){ if('focus' in w){ w.navigate(u); return w.focus(); } } return clients.openWindow(u); })); });
// فحص دوري للجديد (يعمل عند تثبيت الموقع كتطبيق على كروم)
self.addEventListener('periodicsync',e=>{ if(e.tag!=='jt-check') return; e.waitUntil((async()=>{
  const get=async n=>{ try{ return await (await fetch(`data/${n}.json?t=${Date.now()}`,{cache:'no-store'})).json(); }catch{ return []; } };
  const [news,ann,ch]=await Promise.all([get('news'),get('announcements'),get('championships')]);
  const t=x=>new Date(x.updatedAt||x.createdAt||x.date||0).getTime();
  const items=[...news.map(x=>({t:t(x),m:'📰 '+x.title})),...ann.map(x=>({t:t(x),m:'📢 '+x.title})),...ch.filter(x=>x.status==='التسجيل مفتوح').map(x=>({t:t(x),m:'🏆 فتح التسجيل: '+x.title}))];
  const meta=await caches.open('jt-meta'); const r=await meta.match('last'); const last=r?+(await r.text()):Date.now();
  const nw=items.filter(x=>x.t>last).sort((a,b)=>b.t-a.t);
  await meta.put('last',new Response(String(Date.now())));
  if(nw.length) await self.registration.showNotification(nw.length>1?`${nw.length} تحديثات جديدة`:'جيوتايدو',{body:nw.slice(0,3).map(x=>x.m).join('\n'),icon:'assets/img/logo-256.png',tag:'jt-news',data:{url:'./'}});
})()); });
