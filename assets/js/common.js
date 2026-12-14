// أدوات مشتركة + تعريف كل أقسام البيانات (Schema) بين الموقع ولوحة الإدارة
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let LANG = localStorage.getItem('jt_lang') || 'ar';
const fmtDate = d => d ? new Date(d).toLocaleDateString(LANG==='en'?'en-GB':'ar-IQ',{year:'numeric',month:'long',day:'numeric'}) : '';
const BELTS = {
  'أبيض':'#ffffff','أصفر':'#F2D300','برتقالي':'#F57C00','أخضر':'#1E8E3E','أزرق':'#1F4FD8',
  'بني':'#6D4C41','أحمر':'#E30B17','أسود':'#111111','أحمر وأبيض':'linear-gradient(90deg,#E30B17 50%,#fff 50%)',
  'أحمر وأسود':'linear-gradient(90deg,#E30B17 50%,#111 50%)'
};
const beltBg = p => p.beltHex || BELTS[p.beltColor] || '#555';
const GOVS = ['بغداد','البصرة','نينوى','أربيل','السليمانية','دهوك','كركوك','الأنبار','بابل','كربلاء','النجف','واسط','ديالى','صلاح الدين','القادسية','ذي قار','ميسان','المثنى','حلبجة'];
function ytEmbed(u){
  if(!u) return '';
  let m = u.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); if(m) return `https://www.youtube.com/embed/${m[1]}`;
  m = u.match(/vimeo\.com\/(\d+)/); if(m) return `https://player.vimeo.com/video/${m[1]}`;
  m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/); if(m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  m = u.match(/facebook\.com\/.+\/videos\/|fb\.watch/); if(m) return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}`;
  return '';
}
function ytThumb(u){ const m=(u||'').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m?`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`:''; }
const SOCIAL_NAMES = {facebook:'فيسبوك',instagram:'إنستغرام',youtube:'يوتيوب',tiktok:'تيك توك',x:'X',telegram:'تيليغرام'};
function socialLinks(obj){
  return Object.entries(obj||{}).filter(([,v])=>v).map(([k,v])=>`<a href="${esc(v)}" target="_blank" rel="noopener">${SOCIAL_NAMES[k]||esc(k)}</a>`).join('');
}
// Markdown مبسط وآمن: # عنوان، - قائمة، **عريض**، [نص](رابط)
function md(t){
  if(!t) return '';
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  let out='', list=false;
  for(const raw of String(t).split('\n')){
    const l=raw.trim();
    if(/^[-•]\s+/.test(l)){ if(!list){out+='<ul>';list=true} out+=`<li>${inl(l.replace(/^[-•]\s+/,''))}</li>`; continue; }
    if(list){out+='</ul>';list=false}
    if(!l) continue;
    if(l.startsWith('## ')) out+=`<h3>${inl(l.slice(3))}</h3>`;
    else if(l.startsWith('# ')) out+=`<h2>${inl(l.slice(2))}</h2>`;
    else out+=`<p>${inl(l)}</p>`;
  }
  return out+(list?'</ul>':'');
}
// نتائج البطولات: كل سطر "ذهبية | اسم اللاعب | النادي | الفئة"
function parseResults(t){
  return (t||'').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(a=>a.length>=2&&a[1]).map(([m,name,club,cat])=>{
    const k=/ذهب|gold|1/i.test(m)?'gold':/فض|silver|2/i.test(m)?'silver':/برونز|bronze|3/i.test(m)?'bronze':null;
    return k?{medal:k,name,club:club||'',cat:cat||''}:null;
  }).filter(Boolean);
}
const MEDAL = {gold:'🥇',silver:'🥈',bronze:'🥉'};

/* تعريف الأقسام القابلة للإدارة. أنواع الحقول:
   text, textarea, md, date, number, select, bool, image, images, file, lines, url, social, belt, results */
const COLS = {
  news:{title:'الأخبار',icon:'📰',label:'title',img:'cover',sort:'date',fields:[
    ['title','العنوان','text',1],['titleEn','العنوان بالإنجليزي','text'],['date','تاريخ النشر','date'],
    ['category','التصنيف','select',0,['خبر','بيان رسمي','تغطية بطولة','مقابلة','تدريب','بيان صحفي']],
    ['cover','صورة الغلاف','image'],['summary','ملخص قصير','textarea'],['body','نص الخبر','md'],['bodyEn','النص بالإنجليزي','md'],
    ['gallery','صور إضافية','images'],['video','رابط فيديو (اختياري)','url'],['pinned','تثبيت في الأعلى','bool']]},
  announcements:{title:'الإعلانات الرسمية',icon:'📢',label:'title',sort:'date',fields:[
    ['title','عنوان الإعلان','text',1],['titleEn','العنوان بالإنجليزي','text'],['type','النوع','select',0,['دورة تدريبية','دورة تحكيم','اختبار أحزمة','دعوة بطولة','قرار الاتحاد','تعميم']],
    ['date','التاريخ','date'],['expires','ينتهي في (اختياري)','date'],['body','التفاصيل','md'],['bodyEn','التفاصيل بالإنجليزي','md'],['link','رابط (استمارة/ملف)','url'],['ticker','يظهر في شريط الأخبار العاجلة','bool']]},
  championships:{title:'البطولات',icon:'🏆',label:'title',img:'poster',sort:'date',fields:[
    ['title','اسم البطولة','text',1],['titleEn','الاسم بالإنجليزي','text'],['poster','بوستر البطولة','image'],
    ['date','تاريخ البدء','date',1],['endDate','تاريخ الانتهاء','date'],['location','المكان','text'],['governorate','المحافظة','select',0,GOVS],
    ['level','المستوى','select',0,['محلية','وطنية','عربية','آسيوية','دولية','عالمية']],['deadline','آخر موعد للتسجيل','date'],
    ['status','الحالة','select',0,['قادمة','التسجيل مفتوح','جارية','منتهية']],['categories','الفئات العمرية والوزنية (سطر لكل فئة)','lines'],
    ['regLink','رابط التسجيل (اختياري)','url'],['body','التفاصيل واللوائح','md'],
    ['results','النتائج (سطر لكل فائز: ذهبية | الاسم | النادي | الفئة)','results'],['gallery','صور البطولة','images'],['video','فيديو البطولة','url']]},
  players:{title:'اللاعبون',icon:'🥋',label:'name',img:'photo',fields:[
    ['photo','صورة اللاعب','image'],['name','الاسم الكامل (عربي)','text',1],['nameEn','الاسم بالإنجليزي','text'],
    ['memberId','رقم العضوية (يتولد تلقائياً)','text'],['gender','الجنس','select',0,['ذكر','أنثى']],
    ['belt','الحزام','belt'],['club','النادي','text'],['coach','المدرب','text'],['governorate','المحافظة','select',0,GOVS],
    ['weight','الفئة الوزنية','text'],['age','الفئة العمرية','text'],['national','عضو المنتخب الوطني','bool'],
    ['membershipExpiry','تاريخ انتهاء العضوية','date'],['status','حالة العضوية','select',0,['فعّالة','منتهية','موقوفة','قيد التحقق']],
    ['bio','نبذة','textarea'],['skills','المهارات (سطر لكل مهارة)','lines'],['championships','البطولات والإنجازات (سطر لكل إنجاز)','lines'],
    ['social','الحسابات الشخصية','social']]},
  clubs:{title:'الأندية والأكاديميات',icon:'🏟️',label:'name',img:'logo',fields:[
    ['name','اسم النادي','text',1],['nameEn','الاسم بالإنجليزي','text'],['logo','شعار النادي','image'],['governorate','المحافظة','select',0,GOVS],['address','العنوان','text'],
    ['coach','المدرب الرئيسي','text'],['phone','الهاتف','text'],['status','حالة الاعتماد','select',0,['معتمد','قيد التحقق','موقوف']],
    ['desc','نبذة','textarea'],['photos','صور النادي','images'],['social','حسابات النادي','social']]},
  coaches:{title:'المدربون',icon:'🧑‍🏫',label:'name',img:'photo',fields:[
    ['photo','الصورة','image'],['name','الاسم','text',1],['club','النادي','text'],['rank','الدرجة التدريبية','text'],
    ['years','سنوات الخبرة','number'],['governorate','المحافظة','select',0,GOVS],['national','ضمن الكادر الفني للمنتخب','bool'],
    ['quals','المؤهلات والشهادات (سطر لكل شهادة)','lines'],['status','الاعتماد','select',0,['معتمد','قيد التحقق']]]},
  referees:{title:'الحكام',icon:'🧑‍⚖️',label:'name',img:'photo',fields:[
    ['photo','الصورة','image'],['name','الاسم','text',1],['category','فئة الحكم','text'],['level','المستوى','select',0,['محلي','وطني','عربي','آسيوي','دولي']],
    ['certDate','تاريخ الاعتماد','date'],['governorate','المحافظة','select',0,GOVS],['courses','الدورات (سطر لكل دورة)','lines'],
    ['tournaments','البطولات التي حكّمها (سطر لكل بطولة)','lines'],['status','الاعتماد','select',0,['معتمد','قيد التحقق']]]},
  board:{title:'الهيكل التنظيمي',icon:'🏛️',label:'name',img:'photo',fields:[
    ['photo','الصورة الرسمية','image'],['name','الاسم','text',1],['nameEn','الاسم بالإنجليزي','text'],['role','المنصب','text',1],['roleEn','المنصب بالإنجليزي','text'],
    ['group','الجهة','select',0,['رئاسة الاتحاد','الهيئة الإدارية','اللجنة الفنية','لجنة الحكام','اللجنة الإعلامية','لجنة المرأة','لجنة الشباب','لجنة البطولات','لجنة العضوية']],
    ['bio','السيرة الذاتية','md'],['bioEn','السيرة بالإنجليزي','md'],['message','كلمة/رسالة (تظهر للرئيس في الصفحة الرئيسية)','textarea'],['messageEn','الكلمة بالإنجليزي','textarea'],['email','البريد','text']]},
  pages:{title:'صفحات تعريفية',icon:'📄',label:'title',img:'cover',fields:[
    ['title','عنوان الصفحة','text',1],['titleEn','العنوان بالإنجليزي','text'],
    ['group','تظهر تحت قائمة','select',0,['عن الاتحاد','عن الجيوتايدو']],['cover','صورة','image'],
    ['body','المحتوى','md'],['bodyEn','المحتوى بالإنجليزي','md'],['images','صور إضافية (مثلاً الزي الرسمي)','images']]},
  albums:{title:'ألبومات الصور',icon:'🖼️',label:'title',sort:'date',fields:[
    ['title','اسم الألبوم','text',1],['titleEn','الاسم بالإنجليزي','text'],['date','التاريخ','date'],['desc','الوصف','textarea'],['images','الصور (أي عدد وأي حجم)','images']]},
  documents:{title:'الوثائق الرسمية',icon:'📁',label:'title',sort:'date',fields:[
    ['title','عنوان الوثيقة','text',1],['titleEn','العنوان بالإنجليزي','text'],['category','التصنيف','select',0,['قرارات الاتحاد','الأنظمة واللوائح','لوائح البطولات','استمارات العضوية','وثائق اعتماد الأندية','تعاميم رسمية']],
    ['date','التاريخ','date'],['file','الملف (PDF أو غيره)','file'],['desc','وصف','textarea']]},
  certificates:{title:'الشهادات',icon:'🎓',label:'number',fields:[
    ['number','رقم الشهادة','text',1],['holder','اسم حامل الشهادة','text',1],['type','نوع الشهادة','select',0,['شهادة تدريب','شهادة تحكيم','شهادة حزام','شهادة دورة','شهادة مشاركة']],
    ['detail','التفاصيل (مثلاً: حزام أسود دان 1)','text'],['issueDate','تاريخ الإصدار','date'],['expiry','تاريخ الانتهاء','date'],
    ['status','الحالة','select',0,['صالحة','منتهية','ملغاة']]]},
  timeline:{title:'تاريخ الاتحاد (الخط الزمني)',icon:'🕰️',label:'title',sort:'date',fields:[
    ['date','التاريخ','date',1],['title','الحدث','text',1],['titleEn','الحدث بالإنجليزي','text'],['desc','التفاصيل','textarea'],['image','صورة','image'],['major','حدث بارز (يتوهج)','bool']]},
  partners:{title:'الشركاء والرعاة',icon:'🤝',label:'name',img:'logo',fields:[
    ['name','الاسم','text',1],['logo','الشعار','image'],['url','الموقع','url']]},
};
const L = (o,k) => (LANG==='en' && o?.[k+'En']) ? o[k+'En'] : (o?.[k] ?? '');
const imgSrc = v => typeof v==='string' ? v : (v?.src||'');
const imgThumb = v => typeof v==='string' ? v : (v?.thumb||v?.src||'');
