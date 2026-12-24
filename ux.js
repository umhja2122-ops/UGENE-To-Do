/* 1.5: إنجاز بضغطة واحدة، ألوان للباحثين والمهام، تقرير اليوم PDF إلى واتساب. */
(()=>{
'use strict';
const NT=(m,o)=>{const Y=P('SystemTools');return Y?Y[m](o||{}):Promise.reject(new Error('native-only'))};
S.cfg.wa=Object.assign({phone:'',on:true,time:'17:00'},S.cfg.wa);

/* ---------- علامة الصح تُتمّ المهمة بكل تفاصيلها ---------- */
const complete=t=>{(t.steps||[]).forEach(x=>x.d=true);t.pc=true;t.tg=true;t.wait='';t.snz=0};
const _finish=finish;
finish=function(t){
  const before=new Set(S.tasks.map(x=>x.id));
  complete(t);_finish(t,true);
  const nx=S.tasks.find(x=>!before.has(x.id));
  if(nx){nx.later=1;nx.files=[];delete nx.req;delete nx.rs;save()}
};
const _save=save;
save=function(){S.tasks.forEach(t=>{if(t.status==='done')complete(t)});_save()};

/* ---------- الألوان ---------- */
const PAL=['#1c7ed6','#d6336c','#2b8a3e','#e8590c','#7048e8','#0c8599','#a61e4d','#5c940d','#9c36b5','#1864ab','#d9480f','#087f5b'];
const hash=s=>{let x=0;for(const c of String(s))x=(x*31+c.charCodeAt(0))>>>0;return x};
const rColor=id=>{const i=S.researchers.findIndex(r=>r.id===id);return i<0?'#868e96':PAL[i%PAL.length]};
const tColor=t=>PAL[hash(t.title)%PAL.length];
const css=document.createElement('style');
css.textContent=`.card.clr{border-inline-start:6px solid var(--tc);border-radius:18px;background-image:linear-gradient(to left,color-mix(in srgb,var(--rc) 13%,transparent),transparent 70%);box-shadow:0 4px 16px color-mix(in srgb,var(--rc) 16%,transparent)}
.card.clr .av{background:var(--rc);color:#fff}.card.clr .rn{color:var(--rc);font-weight:700}.card.clr .ck{border-color:var(--tc)}.card.clr .ck.on{background:var(--tc);color:#fff}
.tabs2{display:flex;gap:.4rem;margin:.8rem 0}.tabs2 button{flex:1}`;
document.head.append(css);
const _card=card;
card=function(t){
  const el=_card(t),c=el.classList.contains('card')?el:el.querySelector('.card');
  c.classList.add('clr');c.style.setProperty('--rc',rColor(t.rid));c.style.setProperty('--tc',tColor(t));
  const av=c.querySelector('.av');if(av&&av.nextElementSibling)av.nextElementSibling.classList.add('rn');
  if(t.status==='done'){
    c.querySelectorAll('.chip,.pg').forEach(x=>x.remove());
    const m=c.querySelector('.meta');if(m)m.append(h('span',{class:'chip'},'أُنجزت '+(t.doneAt===TD()?'اليوم':t.doneAt||'')));
  }
  return el;
};
const _vRes=vRes;
vRes=function(){const a=_vRes();let i=0;a.flat().forEach(n=>{const v=n&&n.querySelector&&n.querySelector('.av2');if(v){v.style.background=PAL[i++%PAL.length];v.style.color='#fff'}});return a};

/* ---------- تبويبا المهام / المكتملة، وقسم المكتملة اليوم ---------- */
const _vTasks=vTasks;
vTasks=function(){
  const n=S.tasks.filter(t=>t.status==='done').length,tab=(v,l)=>h('button',{class:fS===v?'pri':'',onclick:()=>{fS=v;render()}},l);
  return [h('div',{class:'tabs2'},tab('open','المهام'),tab('done','المكتملة ('+n+')')),..._vTasks()];
};
const _vToday=vToday;
vToday=function(){
  const a=_vToday(),d=S.tasks.filter(t=>t.status==='done'&&t.doneAt===TD());
  a.push(sec('المكتملة اليوم',d),h('div',{class:'acts'},btn('📄 تقرير اليوم إلى واتساب','pri',sendReport)));
  return a;
};

/* ---------- تقرير اليوم PDF ---------- */
function reportPages(){
  const W=1240,H=1754,M=80,pages=[];let cv,g,y;
  const font=(s,b)=>g.font=`${b?'700 ':''}${s}px system-ui,"Noto Sans Arabic",sans-serif`;
  const page=()=>{cv=document.createElement('canvas');cv.width=W;cv.height=H;g=cv.getContext('2d');g.direction='rtl';g.textAlign='right';g.textBaseline='top';g.fillStyle='#fff';g.fillRect(0,0,W,H);pages.push(cv);y=M};
  const room=n=>{if(y+n>H-M)page()};
  const wrap=(s,w)=>{const out=[];let l='';String(s).split(/\s+/).forEach(word=>{const x=l?l+' '+word:word;if(g.measureText(x).width>w&&l){out.push(l);l=word}else l=x});if(l)out.push(l);return out};
  const T=TD(),all=S.tasks,done=all.filter(t=>t.status==='done'&&t.doneAt===T),open=all.filter(t=>t.status!=='done'&&!isLater(t)),
    late=open.filter(t=>t.due&&t.due<T).sort(byDue),now=open.filter(t=>t.due===T).sort(byDue);
  page();
  g.fillStyle='#0f6e9e';g.fillRect(0,0,W,210);g.fillStyle='#fff';font(52,1);g.fillText('التقرير اليومي - مختبر يوجين العلمي',W-M,50);
  font(30);g.fillText(new Date().toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'}),W-M,135);y=250;
  [['منجزة اليوم',done.length,'#2b8a3e'],['متبقية اليوم',now.length,'#1c7ed6'],['متأخرة',late.length,'#c92a2a']].forEach((b,i)=>{
    const w=340,x=W-M-w-i*(w+30);g.fillStyle=b[2];g.fillRect(x,y,w,150);g.fillStyle='#fff';font(58,1);g.fillText(b[1],x+w-30,y+15);font(28);g.fillText(b[0],x+w-30,y+95)});
  y+=190;
  const section=(title,rows,color)=>{
    room(150);g.fillStyle=color;g.fillRect(M,y+52,W-2*M,4);font(36,1);g.fillText(title+' ('+rows.length+')',W-M,y);y+=80;
    if(!rows.length){font(28);g.fillStyle='#868e96';g.fillText('لا يوجد',W-M,y);y+=60;return}
    rows.forEach(r=>{
      font(30,1);const a=wrap(r.a,W-2*M-50);font(24);const b=wrap(r.b,W-2*M-50),hh=a.length*44+b.length*36+22;
      room(hh);g.fillStyle=r.c;g.fillRect(W-M-10,y+4,10,hh-20);
      g.fillStyle='#14232f';font(30,1);a.forEach(l=>{g.fillText(l,W-M-32,y);y+=44});
      g.fillStyle='#5c6f80';font(24);b.forEach(l=>{g.fillText(l,W-M-32,y);y+=36});y+=22;
    });y+=20;
  };
  const row=t=>({a:(t.pri?'★ ':'')+t.title,b:rname(t.rid)+(t.due?'  |  '+(t.status==='done'?'أُنجزت':rel(t.due))+(t.time?' '+fmtT(t.time):''):''),c:rColor(t.rid)});
  section('ما أُنجز اليوم',done.map(row),'#2b8a3e');
  section('متبقي لليوم',now.map(row),'#1c7ed6');
  section('المتأخرة',late.map(row),'#c92a2a');
  section('مواد وعينات منتظرة',S.items.filter(w=>w.st==='waiting').map(w=>({a:w.name,b:rname(w.rid)+(w.exp?'  |  المتوقع: '+w.exp:''),c:rColor(w.rid)})),'#e8590c');
  section('حسب الباحث',S.researchers.map(r=>({a:r.name,b:`أنجز اليوم: ${done.filter(t=>t.rid===r.id).length}  |  مفتوحة: ${open.filter(t=>t.rid===r.id).length}  |  متأخرة: ${late.filter(t=>t.rid===r.id).length}`,c:rColor(r.id)})),'#7048e8');
  return pages;
}
/* PDF بسيط: كل صفحة صورة JPEG، فيظهر العربي كما يرسمه الهاتف */
function pdfB64(pages){
  const parts=[],off=[];let len=0;
  const put=s=>{parts.push(s);len+=s.length};
  const obj=(n,body)=>{off[n]=len;put(n+' 0 obj\n'+body+'\nendobj\n')};
  put('%PDF-1.4\n');
  obj(1,'<</Type/Catalog/Pages 2 0 R>>');
  obj(2,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')}]>>`);
  pages.forEach((c,i)=>{
    const p=3+i*3,jpg=atob(c.toDataURL('image/jpeg',.9).split(',')[1]),d='q 595 0 0 842 0 0 cm /I Do Q';
    obj(p,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${p+2} 0 R>>>>/Contents ${p+1} 0 R>>`);
    obj(p+1,`<</Length ${d.length}>>\nstream\n${d}\nendstream`);
    obj(p+2,`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n${jpg}\nendstream`);
  });
  const x=len,n=off.length;
  put(`xref\n0 ${n}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return btoa(parts.join(''));
}
const digits=p=>String(p||'').replace(/\D/g,'').replace(/^00/,'');
async function sendReport(){
  const phone=digits(S.cfg.wa.phone);
  if(!phone){waDlg();return}
  try{
    const b64=pdfB64(reportPages()),name='UGENE-report-'+TD()+'.pdf';
    if(N){await NT('sharePdf',{b64,name,phone});return}
    const file=new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],name,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file]});return}
    const a=h('a',{href:URL.createObjectURL(file),download:name});a.click();
    window.open('https://wa.me/'+phone,'_blank');msg('نُزّل التقرير، أرفقه في محادثة واتساب');
  }catch(e){msg('تعذر إرسال التقرير: '+((e&&e.message)||e))}
}
function waDlg(){
  const d=$('#dlg'),i=h('input',{type:'tel',dir:'ltr',value:S.cfg.wa.phone,placeholder:'+964 7XX XXX XXXX'});
  d.replaceChildren(h('div',{class:'grab'}),h('h2',{},'رقم واتساب لاستلام التقرير'),h('p',{class:'ln'},'اكتب الرقم مع رمز الدولة، دون الصفر الأول.'),i,
    h('div',{class:'acts'},btn('حفظ','pri',()=>{const p=digits(i.value);if(p.length<8||p[0]==='0')return msg('اكتب الرقم مع رمز الدولة، مثل ‎+964');S.cfg.wa.phone='+'+p;lsave();d.close();render();sched().catch(()=>{})}),btn('إغلاق',()=>d.close())));
  if(!d.open)d.showModal();
}

/* ---------- تذكير يومي يفتح الإرسال ---------- */
const _sched1=sched1;
sched1=async function(){
  await _sched1();
  const LN=P('LocalNotifications'),w=S.cfg.wa;if(!LN||!w.on||!w.phone)return;
  const [hour,minute]=w.time.split(':').map(Number);
  await LN.schedule({notifications:[{id:990001,title:'تقرير اليوم جاهز',body:'اضغط ثم اضغط إرسال في واتساب',schedule:{on:{hour,minute},allowWhileIdle:true},extra:{waReport:1}}]});
};
const LN0=P('LocalNotifications');
if(LN0)try{Promise.resolve(LN0.addListener('localNotificationActionPerformed',e=>{if(((e.notification||{}).extra||{}).waReport)sendReport()})).catch(()=>{})}catch(e){}

const _vSet=vSet;
vSet=function(){
  const w=S.cfg.wa,a=_vSet();
  a.splice(0,0,grp('تقرير واتساب اليومي (PDF)',lnk('رقم واتساب',w.phone||'لم يُضف بعد',waDlg),
    toggle('ذكّرني يومياً لإرسال التقرير',w.on,v=>{w.on=v;lsave();sched().catch(()=>{})}),
    h('label',{class:'sw'},h('span',{},'وقت التذكير'),h('input',{type:'time',value:w.time,onchange:e=>{if(e.target.value){w.time=e.target.value;lsave();sched().catch(()=>{})}}})),
    lnk('إرسال تقرير اليوم الآن','',sendReport)));
  return a;
};

window.UX={reportPages,pdfB64,sendReport};
save();sched().catch(()=>{});
})();
