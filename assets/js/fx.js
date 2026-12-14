// مؤثرات الخيال العلمي: شاشة إقلاع، شبكة جسيمات، HUD، تأثير تشويش، ميلان ثلاثي الأبعاد، ظهور عند التمرير
(() => {
  const reduce = false; const gentle = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width:700px)').matches;

  // شاشة الإقلاع (مرة واحدة لكل جلسة)
  if(!reduce && !sessionStorage.getItem('jt_boot')){
    const b=document.createElement('div'); b.id='boot';
    b.innerHTML=`<div><div class="core"><div class="ring"></div><div class="ring r2"></div><img src="assets/img/logo-256.png" alt=""></div><div class="txt">IRAQI JIYUTAIDO FEDERATION</div><div class="bar"><i></i></div></div>`;
    document.body.appendChild(b); sessionStorage.setItem('jt_boot','1');
    setTimeout(()=>b.classList.add('done'),1300); setTimeout(()=>b.remove(),2000);
  }

  // طبقات الخلفية
  const add=(tag,cls)=>{ const e=document.createElement(tag); if(cls) e.className=cls; document.body.prepend(e); return e; };
  add('div','fx-grid'); const cv=add('canvas'); cv.id='fxbg';
  if(!mobile){ add('div','fx-scan'); }
  const prog=add('div','progress');
  const glow = mobile ? null : add('div','fx-cursor');

  // شبكة الجسيمات المترابطة
  if(!reduce){
    const ctx=cv.getContext('2d'); let W,H,P=[],mx=-999,my=-999,run=true;
    const COLORS=['#F2D300','#36c6ff','#E30B17','#1E8E3E','#ffffff'];
    const size=()=>{ W=cv.width=innerWidth*devicePixelRatio; H=cv.height=innerHeight*devicePixelRatio; cv.style.width=innerWidth+'px'; cv.style.height=innerHeight+'px';
      const n=Math.round(Math.min(110, innerWidth*innerHeight/14000)); P=Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*(gentle?.15:.35)*devicePixelRatio,vy:(Math.random()-.5)*(gentle?.15:.35)*devicePixelRatio,r:(Math.random()*1.6+.5)*devicePixelRatio,c:COLORS[Math.random()*COLORS.length|0]})); };
    size(); addEventListener('resize',size);
    addEventListener('mousemove',e=>{ mx=e.clientX*devicePixelRatio; my=e.clientY*devicePixelRatio; if(glow){ glow.style.left=e.clientX+'px'; glow.style.top=e.clientY+'px'; } },{passive:true});
    document.addEventListener('visibilitychange',()=>{ run=!document.hidden; if(run) requestAnimationFrame(tick); });
    const D=130*devicePixelRatio;
    function tick(){
      if(!run) return;
      ctx.clearRect(0,0,W,H);
      for(const p of P){
        p.x+=p.vx; p.y+=p.vy; if(p.x<0||p.x>W) p.vx*=-1; if(p.y<0||p.y>H) p.vy*=-1;
        const dx=p.x-mx, dy=p.y-my, dm=Math.hypot(dx,dy); if(dm<160*devicePixelRatio){ p.x+=dx/dm*.9; p.y+=dy/dm*.9; }
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,7); ctx.fillStyle=p.c; ctx.shadowBlur=8; ctx.shadowColor=p.c; ctx.fill();
      }
      ctx.shadowBlur=0;
      for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ const a=P[i],b=P[j],d=Math.hypot(a.x-b.x,a.y-b.y); if(d<D){ ctx.strokeStyle=`rgba(54,198,255,${(1-d/D)*.28})`; ctx.lineWidth=devicePixelRatio*.7; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); } }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // شريط تقدم القراءة
  addEventListener('scroll',()=>{ const h=document.documentElement; prog.style.width=(h.scrollTop/(h.scrollHeight-h.clientHeight||1)*100)+'%'; },{passive:true});

  // ميلان ثلاثي الأبعاد + لمعان يتبع المؤشر
  if(!mobile && !reduce){
    const SEL='.ncard,.player,.stat,.person';
    document.addEventListener('mousemove',e=>{
      const el=e.target.closest(SEL); if(!el) return;
      const r=el.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
      el.style.transform=`perspective(800px) rotateX(${(.5-y)*8}deg) rotateY(${(x-.5)*10}deg) translateY(-4px)`;
      el.style.setProperty('--mx',x*100+'%'); el.style.setProperty('--my',y*100+'%');
      if(!el.querySelector(':scope>.shine')){ const s=document.createElement('span'); s.className='shine'; el.appendChild(s); }
    });
    document.addEventListener('mouseout',e=>{ const el=e.target.closest(SEL); if(el && !el.contains(e.relatedTarget)) el.style.transform=''; });
  }

  // تحسين الصفحة بعد كل عرض (HUD حول الشعار، تشويش العنوان، كتابة تدريجية، ظهور الأقسام)
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }),{threshold:.08});
  const HUD=`<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="hg" x1="0" x2="1"><stop offset="0" stop-color="#36c6ff"/><stop offset="1" stop-color="#F2D300"/></linearGradient></defs>
   <circle class="pulse" cx="100" cy="100" r="80" fill="none" stroke="#F2D300" stroke-opacity=".5" stroke-width=".6"/>
   <g class="r1"><circle cx="100" cy="100" r="92" fill="none" stroke="url(#hg)" stroke-width="1.2" stroke-dasharray="60 18 4 18"/></g>
   <g class="r2"><circle cx="100" cy="100" r="80" fill="none" stroke="#36c6ff" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="2 9"/></g>
   <g class="r3"><circle cx="100" cy="100" r="99" fill="none" stroke="#E30B17" stroke-opacity=".5" stroke-width=".8" stroke-dasharray="120 300"/>${[0,90,180,270].map(a=>`<rect x="98.5" y="-2" width="3" height="9" fill="#F2D300" transform="rotate(${a} 100 100)"/>`).join('')}</g></svg>`;
  function enhance(){
    const logo=document.querySelector('.hero .hero-logo');
    if(logo && !logo.parentElement.classList.contains('hud')){ const w=document.createElement('div'); w.className='hud'; logo.replaceWith(w); w.innerHTML=HUD; w.appendChild(logo); }
    const h1=document.querySelector('.hero h1'); if(h1 && !h1.classList.contains('glitch')){ h1.classList.add('glitch'); h1.dataset.text=h1.textContent; }
    const p=document.querySelector('.hero-inner > p'); if(p && !p.dataset.typed && !reduce){ const t=p.textContent; p.dataset.typed=1; p.textContent=''; p.classList.add('typer'); let i=0; const step=()=>{ if(!p.isConnected) return; p.textContent=t.slice(0,++i); if(i<t.length) setTimeout(step,28); else setTimeout(()=>p.classList.remove('typer'),1500); }; setTimeout(step,500); }
    const hero=document.querySelector('.hero'); if(hero && !hero.querySelector('.scroll-ind')) hero.insertAdjacentHTML('beforeend','<div class="scroll-ind"></div>');
    document.querySelectorAll('#app section.block:not(.rv), #app .stats:not(.rv)').forEach(s=>{ s.classList.add('rv'); io.observe(s); });
  }
  const app=document.getElementById('app');
  if(app) new MutationObserver(()=>requestAnimationFrame(enhance)).observe(app,{childList:true});
})();
