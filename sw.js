// شبكة أولاً ثم الكاش: المحتوى دائماً محدث، والموقع يفتح دون إنترنت بآخر نسخة
const C='jt-v3';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','assets/css/style.css','assets/js/common.js','assets/js/app.js','assets/img/logo-256.png'])))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('admin')) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok&&!u.pathname.match(/\.(mp4|mov|webm)$/i)){ const cp=r.clone(); caches.open(C).then(c=>c.put(e.request.url.split('?')[0],cp)); } return r; }).catch(()=>caches.match(e.request.url.split('?')[0])));
});
