const { API, user } = window.__AV;
const $ = (s) => document.querySelector(s);
const TABS = [
  { id: 'anime', n: 'أنمي', i: 'anime', ph: 'ابحث في الأنمي...' },
  { id: 'manga', n: 'مانهوا ومانجا', i: 'book', ph: 'ابحث عن مانهوا أو مانجا...' },
  { id: 'movies', n: 'أفلام ومسلسلات', i: 'film', ph: 'ابحث في الأفلام والمسلسلات...' },
  { id: 'lib', n: 'مكتبتي', i: 'user', ph: 'ابحث في كل المحتوى...' }
];
const SORTS = [['trend', 'الرائج'], ['season', 'الأحدث'], ['pop', 'الأكثر شعبية'], ['top', 'الأعلى تقييماً']];
const ICO = (n, c = '') => `<svg class="i ${c}"><use href="#${n}"/></svg>`;
const hue = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const bg = (h) => `radial-gradient(120% 70% at 30% 0%,hsl(${h} 16% 42%),transparent 60%),linear-gradient(165deg,hsl(${h} 12% 28%),hsl(${h} 8% 10%))`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (u) => (u ? `${API}/img?u=${encodeURIComponent(u)}` : '');
const thumb = (x) => `background:${x.cover ? `url('${img(x.cover)}') center/cover,` : ''}${bg(hue(x.id))}`;
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

const DB = new Map();
const favs = new Map(Object.entries(ls.get('av_favs3', {})));
const PROG = ls.get('av_prog', {});
const S = { tab: 'anime', sort: 'trend', q: '', lib: 'fav', onlyFav: false, items: [], page: 1, more: false, load: true, err: '', cur: null };
const get = (id) => DB.get(id) || favs.get(id) || PROG[id]?.it;

function toast(t) {
  const e = $('#toast'); e.textContent = t; e.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1700);
}
function tog(id) {
  const x = get(id); if (!x) return;
  favs.has(id) ? favs.delete(id) : favs.set(id, x);
  ls.set('av_favs3', Object.fromEntries(favs));
  toast(favs.has(id) ? 'أضيف إلى المفضلة' : 'أزيل من المفضلة');
}
function saveProg() {
  if (!P.x || !P.src) return;
  const d = V().duration, t = V().currentTime;
  if (d && t > 3) { PROG[P.x.id] = { p: Math.round((t / d) * 100), e: P.ep, it: P.x }; ls.set('av_prog', PROG); }
}

/* ---------- البيانات ---------- */
let rq = 0, st = 0;
async function load(reset = true) {
  const id = ++rq;
  if (S.tab === 'lib' && !S.q) { S.load = false; S.err = ''; render(); return; }
  if (reset) { S.page = 1; S.items = []; }
  S.load = true; S.err = ''; render(true);
  try {
    const type = S.tab === 'lib' ? 'all' : S.tab;
    const r = await fetch(`${API}/catalog?${new URLSearchParams({ type, sort: S.sort, q: S.q, page: S.page })}`);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    const j = await r.json();
    if (id !== rq) return;
    j.items.forEach((x) => DB.set(x.id, x));
    S.items = reset ? j.items : S.items.concat(j.items);
    S.more = j.more;
  } catch (e) {
    if (id !== rq) return;
    S.err = String(e.message || e);
  }
  S.load = false; render(true);
}

/* ---------- العرض ---------- */
function setNav() {
  $('#nav').innerHTML = TABS.map((t) => `<button class="${S.tab === t.id && !S.q ? 'on' : ''}" data-t="${t.id}">${ICO(t.i)}<span>${t.n}</span></button>`).join('');
}
function card(x) {
  const f = favs.has(x.id);
  return `<article class="card" data-id="${esc(x.id)}"><div class="po ${x.cover ? 'has' : ''}" data-i="${esc(x.name[0])}" style="background:${bg(hue(x.id))}">${x.cover ? `<img src="${img(x.cover)}" alt="" loading="lazy">` : ''}<button class="hb ${f ? 'on' : ''}" data-f="${esc(x.id)}" aria-label="المفضلة">${ICO('heart')}</button><span class="rt">${ICO('star', 'f')}${x.rate || '—'}</span><span class="t">${esc(x.name)}</span></div><h4>${esc(x.name)}</h4><p>${esc(x.type)} · ${x.year || '—'}</p></article>`;
}
function row(x) {
  const p = PROG[x.id];
  return `<div class="row" data-id="${esc(x.id)}"><div class="th" style="${thumb(x)}"></div><div class="t"><b>${esc(x.name)}</b><small>${esc(x.type)}${p ? ` · الحلقة ${p.e}` : ''}</small>${p ? `<div class="pg"><i style="width:${p.p}%"></i></div>` : ''}</div></div>`;
}
function lib() {
  const w = Object.values(PROG).map((r) => r.it), fv = [...favs.values()];
  const tabs = [['fav', 'المفضلة'], ['watch', 'أتابع الآن'], ['plan', 'أخطط'], ['done', 'مكتمل'], ['hist', 'السجل']];
  const items = S.lib === 'fav' ? fv : S.lib === 'watch' ? w : [];
  const msg = { fav: 'أضف أعمالك المفضلة بالضغط على القلب.', watch: 'لا توجد أعمال قيد المتابعة.', plan: 'لم تضف شيئاً إلى قائمة التخطيط.', done: 'لم تكمل أي عمل بعد.', hist: 'سجل المشاهدة فارغ.' };
  return `<h1 class="h1">مكتبتي</h1><p class="sub">مفضلتك وقائمتك وآخر لحظة توقفت عندها.</p><div class="stats"><div class="stat"><b>${fv.length}</b><small>المفضلة</small></div><div class="stat"><b>${w.length}</b><small>أتابعها</small></div><div class="stat"><b>0</b><small>مكتملة</small></div></div><div class="seg">${tabs.map(([k, v]) => `<button class="${S.lib === k ? 'on' : ''}" data-l="${k}">${v}</button>`).join('')}</div>${items.length ? items.map(row).join('') : `<div class="empty">${ICO('heart')}<span>${msg[S.lib]}</span></div>`}`;
}
function browse() {
  const a = S.onlyFav ? S.items.filter((x) => favs.has(x.id)) : S.items;
  const ft = !S.q && S.items.length ? [...S.items].sort((p, q) => q.rate - p.rate)[0] : null;
  const cw = !S.q && S.tab !== 'lib' ? Object.values(PROG).find((r) => r.it.cat === S.tab) : null;
  let h = '';
  if (ft) {
    h += `<div class="feat" data-id="${esc(ft.id)}" style="background:${bg(hue(ft.id))}">${ft.cover ? `<img class="cv" src="${img(ft.cover)}" alt="">` : ''}<div class="fm">${ICO('star', 'f')} ${ft.rate || '—'}<span>${ft.year || ''}</span><span>${esc(ft.type)}</span></div><h2 style="direction:ltr;text-align:start">${esc(ft.name)}</h2><div class="fa"><button class="btn p" data-id="${esc(ft.id)}">${ICO('play', 'f')}${ft.cat === 'manga' ? 'ابدأ القراءة' : 'ابدأ المشاهدة'}</button><button class="btn ${favs.has(ft.id) ? 'on' : ''}" data-f="${esc(ft.id)}">${ICO('heart')}المفضلة</button></div></div>`;
  }
  if (cw) {
    h += `<div class="sh"><h3>أكمل من حيث توقفت</h3></div><div class="cw" data-id="${esc(cw.it.id)}"><div class="th" style="${thumb(cw.it)}"></div><div class="t"><b style="direction:ltr;text-align:start">${esc(cw.it.name)}</b><div class="pg"><i style="width:${cw.p}%"></i></div><small>${cw.it.cat === 'manga' ? 'الفصل' : 'الحلقة'} ${cw.e} · ${cw.p}%</small></div><div class="pb">${ICO('play', 'f')}</div></div>`;
  }
  h += `<div class="sh"><h3>${S.q ? 'نتائج البحث' : 'استكشف الأعمال'}<span class="cnt">${a.length}</span></h3><button class="btn ${S.onlyFav ? 'on' : ''}" id="fo">${ICO('heart')}المفضلة</button></div><div class="seg">${SORTS.map(([k, v]) => `<button class="${S.sort === k ? 'on' : ''}" data-s="${k}">${v}</button>`).join('')}</div>`;
  if (S.err && !S.items.length) return h + `<div class="empty">${ICO('search')}<span>تعذر تحميل البيانات: ${esc(S.err)}</span><button class="btn" id="rt">إعادة المحاولة</button></div>`;
  if (S.load && !S.items.length) return h + `<div class="grid">${'<div class="sk"></div>'.repeat(6)}</div>`;
  h += a.length ? `<div class="grid">${a.map(card).join('')}</div>` : `<div class="empty">${ICO('search')}<span>لا توجد نتائج. جرّب كلمة أخرى أو أزل التصفية.</span></div>`;
  if (S.more && !S.onlyFav) h += `<button class="btn" id="mr" style="margin:20px auto 0;display:flex" ${S.load ? 'disabled' : ''}>${S.load ? 'جارٍ التحميل…' : 'تحميل المزيد'}</button>`;
  return h;
}
function render(keep) {
  setNav();
  $('#q').placeholder = TABS.find((x) => x.id === S.tab).ph;
  const m = $('#main'), y = m.scrollTop;
  m.innerHTML = S.tab === 'lib' && !S.q ? lib() : browse();
  m.scrollTop = keep ? y : 0;
}
function ep(x, n) {
  const manga = x.cat === 'manga', p = PROG[x.id] && n < PROG[x.id].e;
  return `<div class="ep" data-p="1"><div class="n">${n}</div><div class="t"><b>${manga ? 'الفصل' : 'الحلقة'} ${n}</b><small>${p ? (manga ? 'تمت القراءة' : 'تمت المشاهدة') : (manga ? 'متاح للقراءة' : '')}</small></div>${ICO('play', 'f')}</div>`;
}
function openDet(id) {
  const x = get(id); if (!x) return;
  S.cur = x;
  const f = favs.has(id), manga = x.cat === 'manga', n = Math.min(x.eps, 40);
  $('#det').innerHTML = `<div class="dh" style="background:${bg(hue(id))}">${x.cover ? `<img class="cv" src="${img(x.cover)}" alt="">` : ''}<button class="back" id="bk" aria-label="رجوع">${ICO('back')}</button></div><div class="dt"><h1>${esc(x.name)}</h1><div class="meta"><span>${ICO('star', 'f')}${x.rate || '—'}</span><span>${x.year || '—'}</span><span>${esc(x.type)}</span>${x.eps > 1 ? `<span>${x.eps} ${manga ? 'فصل' : 'حلقة'}</span>` : ''}</div>${x.genres?.length ? `<div class="meta">${x.genres.map((g) => `<span>${esc(g)}</span>`).join('')}</div>` : ''}<p class="ds">${esc(x.desc) || 'لا يوجد وصف متاح.'}</p><div class="fa" style="margin-bottom:22px"><button class="btn p" data-p="1">${ICO('play', 'f')}${manga ? 'ابدأ القراءة' : 'ابدأ المشاهدة'}</button><button class="btn ${f ? 'on' : ''}" id="df">${ICO('heart')}${f ? 'في المفضلة' : 'أضف للمفضلة'}</button></div>${x.eps > 1 ? `<div class="sh"><h3>${manga ? 'الفصول' : 'الحلقات'}</h3></div>${Array.from({ length: n }, (_, i) => ep(x, i + 1)).join('')}` : ''}</div>`;
  const d = $('#det'); d.classList.add('open'); d.scrollTop = 0;
  $('#bk').onclick = () => d.classList.remove('open');
  $('#df').onclick = () => { tog(id); render(true); openDet(id); };
}

/* ---------- الأحداث ---------- */
$('#main').onclick = (e) => {
  const g = (s) => e.target.closest(s); let t;
  if ((t = g('[data-f]'))) { e.stopPropagation(); tog(t.dataset.f); render(true); return; }
  if ((t = g('[data-s]'))) { S.sort = t.dataset.s; load(); return; }
  if ((t = g('[data-l]'))) { S.lib = t.dataset.l; render(true); return; }
  if (g('#fo')) { S.onlyFav = !S.onlyFav; render(true); return; }
  if (g('#mr')) { S.page++; load(false); return; }
  if (g('#rt')) { load(); return; }
  if ((t = g('[data-id]'))) openDet(t.dataset.id);
};
$('#det').onclick = (e) => {
  if (!e.target.closest('[data-p]')) return;
  if (S.cur?.cat === 'manga') { toast('جارٍ فتح القارئ…'); return; }
  const r = e.target.closest('.ep');
  pOpen(S.cur, r ? +r.querySelector('.n').textContent : 1);
};
$('#nav').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.tab = b.dataset.t; S.q = ''; S.onlyFav = false;
  $('#q').value = ''; $('#sb').classList.remove('has');
  load();
};
$('#q').oninput = (e) => {
  S.q = e.target.value.trim();
  $('#sb').classList.toggle('has', !!e.target.value);
  clearTimeout(st); st = setTimeout(() => load(), 350);
};
$('#cl').onclick = () => { $('#q').value = ''; S.q = ''; $('#sb').classList.remove('has'); load(); $('#q').focus(); };
document.addEventListener('error', (e) => {
  const t = e.target;
  if (t.tagName === 'IMG' && t.parentNode) { t.parentNode.classList.remove('has'); t.remove(); }
}, true);

if (user) {
  $('.user b').textContent = user.global_name || user.username;
  if (user.avatar) $('.av').style.background = `url('${img(`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`)}') center/cover`;
}

/* ---------- المشغّل ---------- */
const P={t:0,dur:1415,on:true,vol:80,mute:false,q:'auto',ep:1,x:null,src:'',subs:false};
const fmt=s=>{s=Math.max(0,s|0);return (s/60|0)+':'+String(s%60).padStart(2,'0')};
const V=()=>$('#vd'),isP=()=>$('#pl').classList.contains('open');
function pOpen(x,n){P.x=x;P.ep=n||1;P.t=0;P.on=true;$('#pt').textContent=x.name;$('#pl').style.background=bg(hue(x.id));$('#pl').classList.add('open');$('#ctl').classList.remove('hide');pPanel(null);pSrc();pUI();pLand()}
async function pLand(){const pl=$('#pl');try{if(!document.fullscreenElement)await pl.requestFullscreen()}catch(e){}try{await screen.orientation.lock('landscape')}catch(e){}pRot()}
function pRot(){$('#pl').classList.toggle('rot',isP()&&window.innerHeight>window.innerWidth)}
addEventListener('resize',()=>setTimeout(pRot,150));document.addEventListener('fullscreenchange',()=>setTimeout(pRot,150));
function pSrc(){const v=V(),pl=$('#pl');pl.classList.toggle('hv',!!P.src);if(P.src){v.src=P.src;v.volume=P.vol/100;v.play().catch(()=>{});P.dur=0}else{try{v.removeAttribute('src');v.load()}catch(e){}P.dur=1415}
 $('#sim').innerHTML=P.src?'':'واجهة المشغّل جاهزة.<br>أضف رابط فيديو مباشر (MP4) تملك حق عرضه من الإعدادات ليبدأ التشغيل.'}
function pUI(){const v=V(),t=P.src?v.currentTime||0:P.t,d=P.src?v.duration||0:P.dur;
 $('#pe').textContent='الحلقة '+P.ep;$('#tc').textContent=fmt(t);$('#td').textContent=fmt(d);$('#sk').value=d?t/d*1000:0;
 const ic=n=>`<svg class="i f"><use href="#${n}"/></svg>`,pl=P.on?ic('pause'):ic('play');$('#bp').innerHTML=pl;$('#bp2').innerHTML=pl;
 $('#bv').innerHTML=`<svg class="i"><use href="#${P.mute?'mute':'vol'}"/></svg><span>الصوت</span>`;$('#bs').classList.toggle('on',P.subs)}
setInterval(()=>{if(!isP())return;if(!P.src&&P.on){P.t=Math.min(P.dur,P.t+1);if(P.t>=P.dur)P.on=false}pUI()},1000);
function pPlay(){P.on=!P.on;if(P.src){P.on?V().play():V().pause()}pUI()}
function pSeek(d){if(P.src)V().currentTime=Math.max(0,V().currentTime+d);else P.t=Math.min(P.dur,Math.max(0,P.t+d));pUI()}
function pEp(n){const m=Math.min(P.x.eps,9999);if(n<1||n>m){toast('لا توجد حلقة أخرى');return}P.ep=n;P.t=0;P.on=true;if(P.src){V().currentTime=0;V().play()}pUI()}
function pPanel(k){const e=$('#pn');if(!k||e.dataset.k===k&&e.classList.contains('open')){e.className='pnl';e.dataset.k='';return}
 e.dataset.k=k;e.className='pnl open';const x=P.x,X=`<button data-pn="" aria-label="إغلاق"><svg class="i"><use href="#x"/></svg></button>`;
 if(k==='eps'){const n=Math.min(x.eps,40);e.innerHTML=`<div class="ph"><h3>الحلقات</h3>${X}</div><p class="sub">${x.eps} حلقة · اختر الحلقة</p>`+Array.from({length:n},(_,i)=>`<button class="er ${P.ep===i+1?'on':''}" data-e="${i+1}"><span>${String(i+1).padStart(2,'0')}</span><b>الحلقة ${i+1}</b><small>${P.ep===i+1?'قيد التشغيل':''}</small></button>`).join('')}
 else if(k==='set'){e.innerHTML=`<div class="ph"><h3>إعدادات المشغل</h3>${X}</div><label>جودة المشاهدة</label><div class="chips">${[['auto','تلقائي'],['1080','1080p'],['720','720p'],['480','480p']].map(([a,b])=>`<button class="${P.q===a?'on':''}" data-q="${a}">${b}</button>`).join('')}</div><label>مستوى الصوت</label><input type="range" id="vl" min="0" max="100" value="${P.vol}"><label>رابط الفيديو (MP4)</label><input type="url" id="vu" placeholder="https://" value="${P.src}"><button class="btn p" data-a="apply" style="width:100%;justify-content:center">تطبيق</button>`}
 else if(k==='room'){e.innerHTML=`<div class="ph"><h3>غرفة المشاهدة</h3>${X}</div><p class="sub" style="display:flex;justify-content:space-between;align-items:center">المشاهدة الجماعية<button class="btn" data-a="invite">دعوة</button></p><div class="pw"><i></i>Agent Ra3d 👑</div><p class="sub">المضيف: Agent Ra3d · 1 مشارك</p><p class="sub" style="margin-top:12px">المضيف يقود المشاهدة؛ الجودة والصوت محليان لكل مشارك.</p><div class="pa"><button class="btn red" data-a="end">إنهاء</button><button class="btn" data-a="sync">مزامنة الآن</button></div>`}
 else{e.innerHTML=`<div class="ph"><h3>داخل الأكتيفيتي · 1</h3>${X}</div><div class="pw" style="margin:14px 0"><i></i>Agent Ra3d · الأونر</div><p class="sub">التصفح والبحث والتشغيل بيدك.</p><button class="btn" data-a="sync" style="width:100%;justify-content:center;margin-top:12px">تحديث المزامنة</button>`}}
$('#pl').onclick=e=>{const g=s=>e.target.closest(s);let t;
 if(t=g('[data-pn]')){pPanel(t.dataset.pn);return}
 if(t=g('[data-e]')){pEp(+t.dataset.e);pPanel('eps');return}
 if(t=g('[data-q]')){P.q=t.dataset.q;pPanel('set');pPanel('set');toast('الجودة: '+t.textContent);return}
 if(t=g('[data-a]')){const a=t.dataset.a;
  if(a==='back'){saveProg();P.on=false;try{V().pause()}catch(x){}if(document.fullscreenElement)document.exitFullscreen();$('#pl').classList.remove('open');try{screen.orientation.unlock()}catch(x){}pRot()}
  else if(a==='play')pPlay();else if(a==='b10')pSeek(-10);else if(a==='f10')pSeek(10);
  else if(a==='next')pEp(P.ep+1);else if(a==='rep'){if(P.src)V().currentTime=0;P.t=0;pUI()}
  else if(a==='vol'){P.mute=!P.mute;V().muted=P.mute;pUI()}
  else if(a==='subs'){P.subs=!P.subs;toast(P.subs?'الترجمة: تعمل':'الترجمة: متوقفة');pUI()}
  else if(a==='fs'){try{document.fullscreenElement?document.exitFullscreen():$('#pl').requestFullscreen()}catch(x){toast('ملء الشاشة غير متاح')}}
  else if(a==='apply'){P.src=$('#vu').value.trim();pSrc();pUI();toast(P.src?'تم تحميل الفيديو':'تمت إزالة الرابط')}
  else if(a==='invite')toast('تم نسخ رابط الدعوة');else if(a==='sync')toast('تمت المزامنة');else if(a==='end'){toast('تم إنهاء الغرفة');pPanel(null)}
  return}
 if(!g('.pnl')&&!g('.pb2'))$('#ctl').classList.toggle('hide')};
$('#pl').oninput=e=>{if(e.target.id==='sk'){const d=P.src?V().duration:P.dur;if(!d)return;const t=e.target.value/1000*d;P.src?V().currentTime=t:P.t=t;pUI()}else if(e.target.id==='vl'){P.vol=+e.target.value;V().volume=P.vol/100}};
V().addEventListener('ended',()=>{P.on=false;pUI()});

load();
