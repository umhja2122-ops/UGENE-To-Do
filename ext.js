/* UGENE To Do 1.4 - إضافات: أندرويد أصلي + سحابة ومزامنة + مساعد ذكي.
   يُحمَّل بعد السكربت الرئيسي ويعدّل دوالّه عبر الإحاطة (wrapping) دون تغيير منطقها. */
(()=>{
'use strict';

/* ================= أساسيات ================= */
const C0=S.cfg;
C0.cloud=Object.assign({url:'',token:'',auto:true,who:''},C0.cloud);
C0.ai=Object.assign({mode:'off',key:'',model:'claude-sonnet-5-5',ok:false,anon:true,notes:false},C0.ai);
C0.geo=Object.assign({on:false,lat:0,lng:0,r:200,enter:true,exit:true},C0.geo);
if(C0.alarm==null)C0.alarm=true;
if(C0.bio==null)C0.bio=false;
if(!S.sy)S.sy={rev:0,pu:0,h:{},k:{},del:[],dev:rid(),last:0};

const css=document.createElement('style');
css.textContent=`.ans{white-space:pre-wrap;line-height:1.8;padding:1rem;margin-top:.8rem}.fq{display:flex;gap:.4rem;flex-wrap:wrap;margin:.6rem 0}
.fq .chp{cursor:pointer}.txa{width:100%;min-height:4.5rem;font:inherit;padding:.6rem .7rem;border-radius:12px;border:1px solid var(--ln,#dde7ef);background:var(--bg,#fff);color:inherit;box-sizing:border-box}
.qrb{display:flex;justify-content:center;padding:.6rem}.qrb svg{width:190px;height:190px;border-radius:10px;background:#fff}
.mini{font-size:.8rem;opacity:.75}.lgx{max-height:48vh;overflow:auto;font-size:.88rem;line-height:1.7}.lgx div{border-top:1px solid var(--ln,#dde7ef);padding:.25rem 0}`;
document.head.append(css);

const NT=(m,o)=>{const Y=P('SystemTools');return Y&&typeof Y[m]==='function'?Y[m](o||{}):Promise.reject(new Error('native-only'))};
const err=e=>String((e&&e.message)||e||'');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const san=s=>String(s||'').trim().replace(/[\\/:*?"<>|\s]+/g,'-').slice(0,40)||'x';
const dlg=(title,...c)=>{const d=$('#dlg');d.replaceChildren(h('div',{class:'grab'}),h('h2',{},title),...c.flat());if(!d.open)d.showModal();return d};
const closeRow=(...extra)=>h('div',{class:'acts'},...extra,btn('إغلاق','pri',()=>$('#dlg').close()));
const field=(label,el)=>h('label',{class:'fld'},h('span',{},label),el);
const input=(v,a={})=>h('input',Object.assign({value:v==null?'':v},a));
const copyT=async s=>{try{await navigator.clipboard.writeText(s);msg('نُسخ')}catch(e){msg('تعذر النسخ')}};
const needNative=()=>{if(!N){msg('هذه الميزة متاحة في تطبيق أندرويد فقط');return true}return false};
const setc=(k,v)=>{S.cfg[k]=v;lsave()};
const segc=(opts,val,fn)=>h('div',{class:'seg'},opts.map(o=>h('button',{class:val===o[0]?'on':'',onclick:()=>fn(o[0])},o[1])));
const aid=s=>{let x=0;for(const c of String(s))x=(x*31+c.charCodeAt(0))>>>0;return 1000+(x%400000000)};

/* ================= لقطة المهام + منبّه إلزامي ================= */
function snapshot(){
  const T=TD();
  const op=S.tasks.filter(t=>t.status!=='done'&&t.due&&t.due<=addDays(T,7)).sort(byDue).slice(0,40);
  return JSON.stringify({tasks:op.map(t=>({t:t.title,r:rname(t.rid),d:t.due,tm:t.time||'',p:t.pri?1:0})),up:S.tasks.filter(t=>t.status==='done'&&!(t.pc&&t.tg)).length});
}
let snapT;
const snapSoon=()=>{if(!N)return;clearTimeout(snapT);snapT=setTimeout(()=>NT('setSnapshot',{json:snapshot()}).catch(()=>{}),800)};

async function nativeAlarms(){
  if(!N)return;
  const now=Date.now();
  const list=S.cfg.alarm?S.tasks.filter(t=>t.pri&&t.status!=='done'&&t.due).map(t=>({id:aid(t.id),at:new Date(t.due+'T'+(t.time||'09:00')+':00').getTime(),title:'★ عاجل: '+t.title,body:rname(t.rid)+(t.time?' - '+fmtT(t.time):''),tid:t.id})).filter(a=>a.at>now).slice(0,40):[];
  await NT('setAlarms',{list});
}
const _sched1=sched1;
sched1=async function(){
  let e1;try{await _sched1()}catch(e){e1=e}
  try{await nativeAlarms()}catch(e){}
  if(e1)throw e1;
};

async function pullAcks(){
  try{
    const r=await NT('getAcks');let n=0;
    (r.list||[]).forEach(a=>{const t=taskOf(a.tid);if(t){logT(t,'أُكِّد المنبّه الإلزامي');n++}});
    if(n)save();
  }catch(e){}
}

async function alarmPerm(){
  if(needNative())return;
  let s={};try{s=await NT('alarmStatus')}catch(e){}
  const row=(ok,t,kind)=>h('div',{class:'kv'},h('span',{},(ok?'✅ ':'⚠️ ')+t),ok?'':btn('فتح الإعداد',()=>NT('openSettings',{kind}).catch(()=>{})));
  dlg('أذونات المنبّه الإلزامي',row(s.notif!==false,'الإشعارات مسموحة','app'),row(s.exact!==false,'التنبيه في الوقت الدقيق','exact'),row(s.fullScreen!==false,'العرض فوق شاشة القفل','fullscreen'),
    row(false,'استثناء البطارية (يمنع إيقاف المنبّه في الخلفية)','battery'),h('p',{class:'mini'},'في بعض الهواتف (شاومي، هواوي، أوبو...) فعّل أيضاً «التشغيل التلقائي» للتطبيق من إعدادات الهاتف.'),closeRow());
}
const testAlarm=async()=>{if(needNative())return;try{await NT('testAlarm');msg('سيرن المنبّه بعد 8 ثوانٍ. أغلق الشاشة لتجربته فوق القفل')}catch(e){msg('تعذر: '+err(e))}};

/* ================= الموقع (تذكير حسب المكان) ================= */
async function geoDlg(){
  if(needNative())return;
  const g=S.cfg.geo;
  const st=h('p',{class:'mini'},g.on?`موقع المختبر محفوظ (نصف القطر ${g.r} م).`:'لم يُحدَّد موقع المختبر بعد.');
  const apply=async on=>{
    g.on=on;lsave();
    try{await NT('setGeofence',{on,lat:g.lat,lng:g.lng,r:g.r,enter:g.enter,exit:g.exit})}catch(e){msg('تعذر: '+err(e))}
  };
  dlg('تذكير حسب المكان',
    h('p',{class:'ln'},'عند وصولك المختبر تظهر مهام اليوم، وعند خروجك يذكّرك بالنتائج التي لم تُرفع. يعمل في الخلفية بلا فتح التطبيق.'),st,
    btn('اعتبر موقعي الحالي هو المختبر','pri',async()=>{
      try{
        const p=await NT('requestLocation');
        if(!p.granted){msg('لم يُمنح إذن الموقع');return}
        const l=await NT('getLocation');
        g.lat=l.lat;g.lng=l.lng;await apply(true);
        st.textContent=`حُفظ الموقع (دقة ${Math.round(l.acc)} م). `+(p.bg?'':'مهم: افتح إعدادات التطبيق ← الموقع ← «السماح طوال الوقت» ليعمل في الخلفية.');
        if(!p.bg)NT('openSettings',{kind:'app'}).catch(()=>{});
      }catch(e){msg('تعذر تحديد الموقع: '+err(e))}
    }),
    h('div',{class:'lbl'},'نصف القطر'),segc([[100,'100 م'],[200,'200 م'],[400,'400 م']],g.r,async v=>{g.r=v;lsave();if(g.on)await apply(true);geoDlg()}),
    toggle('تنبيه عند الوصول (مهام اليوم)',g.enter,async v=>{g.enter=v;lsave();if(g.on)await apply(true)}),
    toggle('تنبيه عند المغادرة (نتائج لم تُرفع)',g.exit,async v=>{g.exit=v;lsave();if(g.on)await apply(true)}),
    closeRow(g.on?btn('إيقاف',()=>apply(false).then(()=>$('#dlg').close())):''));
}

/* ================= البصمة ================= */
let bioAsked=false;
async function bioPrompt(){
  try{await NT('biometric',{title:'UGENE To Do',cancel:'استخدم الرمز'});$('#lock').hidden=true}catch(e){}
}
const _lock=lockNow;
lockNow=function(){
  _lock();
  if(S.cfg.bio&&N){
    $('#lock').append(btn('استخدم البصمة','pri',bioPrompt));
    if(!bioAsked){bioAsked=true;bioPrompt()}
  }
};
new MutationObserver(()=>{if($('#lock').hidden)bioAsked=false}).observe($('#lock'),{attributes:true,attributeFilter:['hidden']});
async function bioToggle(v){
  if(!v){setc('bio',false);return}
  try{
    if(!S.cfg.pin){msg('فعّل قفل الرمز (PIN) أولاً، فهو البديل إن فشلت البصمة');render();return}
    const a=await NT('biometricAvailable');
    if(!a.ok){msg('لا توجد بصمة مسجّلة في هذا الهاتف');render();return}
    await NT('biometric',{title:'تأكيد تفعيل البصمة',cancel:'إلغاء'});
    setc('bio',true);msg('فُعّلت البصمة');
  }catch(e){msg('لم تُفعَّل البصمة');render()}
}

/* ================= الملفات المشاركة والمرفقات ================= */
const FLB=['','صورة جل','جدول Ct','نتائج جهاز','صورة','تقرير','أخرى'];
const fileIcon=f=>/^image\//.test(f.mime||'')?'🖼 ':/pdf/.test(f.mime||'')?'📄 ':'📎 ';
async function pullInbox(){
  if(!N)return;
  try{const r=await NT('getLaunch');if(r.url)route(r.url)}catch(e){}
  try{const r=await NT('getShared');if(r.list&&r.list.length)shareDlg(r.list)}catch(e){}
  pullAcks();
}
function newTaskFrom(title){
  const t={id:rid(),rid:'',title,status:'active',due:TD(),time:'',wait:'',notes:'',steps:[]};
  S.tasks.push(t);return t;
}
function shareDlg(list){
  const files=list.filter(x=>x.path),texts=list.filter(x=>x.text);
  const open=S.tasks.filter(t=>t.status!=='done').sort(byDue).concat(S.tasks.filter(t=>t.status==='done').sort((a,b)=>(b.doneAt||'')>(a.doneAt||'')?1:-1).slice(0,15));
  const sel=h('select',{},h('option',{value:''},'＋ مهمة جديدة من هذه الملفات'),open.map(t=>h('option',{value:t.id},(t.status==='done'?'✔ ':'')+rname(t.rid)+': '+t.title)));
  const lb=h('select',{},FLB.map(x=>h('option',{value:x},x||'نوع الملف (اختياري)')));
  const rows=[];
  if(files.length)rows.push(h('p',{class:'ln'},'ملفات مشاركة إلى UGENE: '+files.length),...files.map(f=>h('div',{class:'kv'},h('span',{},fileIcon(f)+f.name),h('span',{class:'mini'},Math.round((f.size||0)/1024)+' ك.ب'))),field('أرفقها بمهمة',sel),field('نوع الملف',lb));
  if(texts.length)rows.push(h('p',{class:'ln'},'نص مشارَك: '+texts[0].text.slice(0,120)),btn('إضافته كمهمة جديدة',()=>{const t=newTaskFrom(texts[0].text.split('\n')[0].slice(0,70));t.notes=texts[0].text;save();$('#dlg').close();show(t)}));
  const acts=[];
  if(files.length){
    acts.push(btn('إرفاق','pri',async()=>{
      let t=taskOf(sel.value);if(!t)t=newTaskFrom('نتائج '+files[0].name.replace(/\.[^.]+$/,''));
      for(const f of files){
        let p=f.path;
        try{const r=await NT('moveFile',{from:f.path,to:'att/'+t.id+'/'+f.name});p=r.path}catch(e){}
        (t.files=t.files||[]).push({id:rid(),n:f.name,mime:f.mime,size:f.size,path:p,lb:lb.value,at:Date.now(),up:false});
        logT(t,'أُرفق ملف: '+f.name);
      }
      save();$('#dlg').close();msg('أُرفقت '+files.length+' ملفات');
      uploadAll();
    }));
    if(files.some(f=>/^image\//.test(f.mime||'')))acts.push(btn('حوّل الصورة إلى مهام (ذكاء)',()=>{$('#dlg').close();aiFromPath(files.find(f=>/^image\//.test(f.mime||'')).path)}));
  }
  dlg('ملفات مشاركة',...rows,closeRow(...acts));
}
function attBlock(t){
  const fl=t.files||[],pend=fl.filter(f=>!f.up&&f.path).length;
  const row=f=>h('div',{class:'kv'},h('span',{},(f.up?'☁ ':'')+fileIcon(f)+f.n+(f.lb?' · '+f.lb:'')),
    h('span',{class:'acts',style:'margin:0'},f.path?btn('فتح',()=>NT('openFile',{path:f.path,mime:f.mime||'*/*'}).catch(()=>msg('تعذر الفتح'))):'',
      btn('حذف',()=>{if(f.path)NT('deleteFile',{path:f.path}).catch(()=>{});t.files=t.files.filter(x=>x!==f);save();show(t)})));
  return h('div',{},h('div',{class:'lbl'},'المرفقات'+(fl.length?' ('+fl.length+')':'')),...fl.map(row),
    h('div',{class:'acts'},btn('+ رفع ملف إلى السيرفر',()=>pickFile(t)),pend?btn('رفع '+pend+' بانتظار الرفع',async()=>{await uploadAll(true);show(t)}):''));
}
const _show=show;
show=function(t){
  _show(t);
  const a=[...$('#dlg').querySelectorAll('.acts')].pop();
  if(a)a.before(attBlock(t));
};
const _finish=finish;
finish=function(t,f){_finish(t,f);if(t.status==='done')autoMark(t)};

/* تسمية موحدة: الباحث_التجربة_التاريخ */
const extOf=n=>(String(n).match(/\.[A-Za-z0-9]{1,6}$/)||[''])[0];
const stdName=(t,f,i)=>`${san(rname(t.rid))}_${san(t.title)}_${t.due||TD()}${i>0?'_'+(i+1):''}${extOf(f.n)}`;
const upUrl=(t,name)=>base()+'/api/upload?dir='+encodeURIComponent(rname(t.rid))+'&name='+encodeURIComponent(name);
function autoMark(t){
  if(t.status==='done'&&t.files&&t.files.length&&t.files.every(f=>f.up)&&!(t.pc&&t.tg)){t.pc=true;t.tg=true;logT(t,'عُلّمت «رُفعت» تلقائياً بعد رفع كل الملفات');save()}
}
let upBusy=false;
async function uploadAll(manual){
  if(upBusy||!cloudOn()){if(manual&&!cloudOn())msg('اضبط السحابة أولاً');return}
  if(!N)return;
  upBusy=true;let ok=0,bad=0;
  try{
    for(const t of S.tasks){
      for(const [i,f] of (t.files||[]).entries()){
        if(f.up||!f.path)continue;
        try{
          const name=stdName(t,f,i);
          const r=await NT('uploadFile',{url:upUrl(t,name),path:f.path,headers:{Authorization:'Bearer '+cl().token,'X-Who':encodeURIComponent(who())}});
          if(r.code<200||r.code>=300)throw new Error('HTTP '+r.code);
          f.up=true;f.rn=name;logT(t,'رُفع إلى السيرفر: '+name);ok++;
        }catch(e){bad++}
      }
      if(t.files&&t.files.length)autoMark(t);
    }
  }finally{upBusy=false}
  if(ok){save()}
  if(manual)msg(ok||bad?`رُفع ${ok}${bad?' · فشل '+bad:''}`:'لا ملفات بانتظار الرفع');
}
function pickFile(t){
  if(!cloudOn()){msg('اضبط السحابة أولاً لرفع الملفات');return}
  const i=h('input',{type:'file',multiple:true});
  i.onchange=async()=>{
    for(const f of i.files){
      try{
        const idx=(t.files||[]).length,rec={id:rid(),n:f.name,mime:f.type,size:f.size,up:false,at:Date.now()},name=stdName(t,rec,idx);
        const r=await fetch(upUrl(t,name),{method:'POST',headers:{Authorization:'Bearer '+cl().token,'X-Who':encodeURIComponent(who())},body:f});
        if(!r.ok)throw new Error('HTTP '+r.status);
        rec.up=true;rec.rn=name;(t.files=t.files||[]).push(rec);logT(t,'رُفع إلى السيرفر: '+name);
      }catch(e){msg('تعذر رفع '+f.name+': '+err(e))}
    }
    autoMark(t);save();if($('#dlg').open)show(t);
  };
  i.click();
}

/* ================= QR وملصقات وشرائح NFC ================= */
const uS=c=>'ugene://s/'+encodeURIComponent(c),uE=id=>'ugene://e/'+id,uF=n=>'ugene://f/'+encodeURIComponent(n);
const frz=x=>String(x.loc||'').split(/[\/|،]/)[0].trim();
function labelsDoc(items){
  const cells=items.map(i=>`<div class="l">${QR.svg(i.u,200,'M')}<div class="t"><b>${esc(i.a)}</b>${esc(i.b||'')}<br>${esc(i.c||'')}</div></div>`).join('');
  return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>@page{margin:8mm}body{margin:0;font-family:Arial,Tahoma,sans-serif}.g{display:flex;flex-wrap:wrap;gap:3mm}.l{width:62mm;height:28mm;border:1px dashed #999;display:flex;align-items:center;gap:2mm;padding:2mm;box-sizing:border-box;page-break-inside:avoid}.l svg{width:23mm;height:23mm;flex:none}.t{font-size:9pt;line-height:1.3;overflow:hidden}.t b{display:block;font-size:12pt;direction:ltr;text-align:right}</style></head><body><div class="g">${cells}</div></body></html>`;
}
function printLabels(items){
  if(!items.length){msg('لا توجد عناصر للطباعة');return}
  const html=labelsDoc(items);
  if(N)return NT('printHtml',{html,name:'UGENE-labels'}).catch(e=>msg('تعذرت الطباعة: '+err(e)));
  const w=window.open('','_blank');
  if(!w){msg('اسمح بالنوافذ المنبثقة للطباعة');return}
  w.document.write(html);w.document.close();setTimeout(()=>w.print(),400);
}
const qrEl=u=>{const d=h('div',{class:'qrb'});d.innerHTML=QR.svg(u,190,'M');return d};
function tagDlg(item){
  const nfc=h('p',{class:'mini'});
  dlg('ملصق وشريحة: '+item.a,qrEl(item.u),h('p',{class:'mini',dir:'ltr',style:'text-align:center'},item.u),
    h('div',{class:'acts'},btn('طباعة ملصق QR','pri',()=>printLabels([item])),btn('كتابة شريحة NFC',async()=>{
      if(needNative())return;
      nfc.textContent='قرّب الشريحة من ظهر الهاتف…';
      try{await NT('writeNfc',{text:item.u});nfc.textContent='تمت الكتابة. لمس الشريحة سيفتح هذا العنصر.'}catch(e){nfc.textContent=err(e)==='cancel'?'':'تعذرت الكتابة: '+err(e)}
    }),btn('نسخ الرابط',()=>copyT(item.u))),nfc,
    h('p',{class:'mini'},'يعمل مسح الرمز بكاميرا الهاتف أيضاً: يفتح UGENE مباشرة على هذا العنصر.'),closeRow());
}
const sItem=x=>({u:uS(x.code),a:x.code,b:x.name,c:x.loc||''});
const eItem=q=>({u:uE(q.id),a:q.name,b:q.loc||'',c:'جهاز'});
const fItem=n=>({u:uF(n),a:n,b:'فريزر / مخزن',c:''});
function tagsDlg(){
  const fr=[...new Set(S.samples.map(frz).filter(Boolean))];
  dlg('ملصقات وشرائح',
    h('div',{class:'lbl'},'الفريزرات والمخازن (من أماكن العينات)'),...(fr.length?fr.map(n=>h('div',{class:'kv'},h('span',{},n),btn('ملصق',()=>tagDlg(fItem(n))))):[h('p',{class:'mini'},'اكتب مكان تخزين العينات بصيغة «فريزر -80 / رف 2 / صندوق 3» وسيظهر الفريزر هنا.')]),
    h('div',{class:'lbl'},'الأجهزة'),...(S.equip.length?S.equip.map(q=>h('div',{class:'kv'},h('span',{},q.name),btn('ملصق',()=>tagDlg(eItem(q))))):[h('p',{class:'mini'},'لا أجهزة بعد.')]),
    closeRow(btn('ملصقات كل العينات',()=>printLabels(S.samples.map(sItem)))));
}
async function scanQR(){
  try{const r=await NT('scanCode');route(r.text)}
  catch(e){if(err(e)==='cancel')return;manualCode()}
}
function manualCode(){
  const i=input('',{placeholder:'رمز العينة مثل S-0001',dir:'ltr'});
  dlg('البحث برمز',field('أدخل الرمز أو الصق رابط الملصق',i),closeRow(btn('فتح','pri',()=>{const v=i.value.trim();$('#dlg').close();if(v)route(v)})));
}

/* ================= الروابط العميقة ================= */
function route(u){
  u=String(u||'').trim();
  const m=/^ugene:\/\/([a-z])\/(.+)$/i.exec(u);
  if(!m){const s=S.samples.find(x=>x.code.toLowerCase()===u.toLowerCase());return s?sampleDlg(s):msg('رمز غير معروف: '+u.slice(0,40))}
  const k=m[1].toLowerCase();let id=m[2];try{id=decodeURIComponent(id)}catch(e){}
  if(k==='s'){const s=S.samples.find(x=>x.code===id);return s?sampleDlg(s):msg('لا توجد عينة بالرمز '+id)}
  if(k==='e'){const q=S.equip.find(x=>x.id===id);return q?equipDlg(q):msg('الجهاز غير موجود')}
  if(k==='f')return freezerDlg(id);
  if(k==='t'){const t=taskOf(id);return t?show(t):msg('المهمة غير موجودة')}
  msg('رابط غير مدعوم');
}
function sampleDlg(x){
  const stB=(v,l)=>btn(l,x.st===v?'pri':'',()=>{x.st=v;save();sampleDlg(x)});
  dlg('عينة '+x.code,h('p',{class:'ln'},x.name),h('div',{class:'kv'},h('span',{},'النوع'),h('span',{},x.type||'-')),h('div',{class:'kv'},h('span',{},'المكان'),h('span',{},x.loc||'-')),h('div',{class:'kv'},h('span',{},'الباحث'),h('span',{},rname(x.rid))),
    x.notes?h('p',{class:'mini'},x.notes):'',h('div',{class:'lbl'},'الحالة'),h('div',{class:'acts'},stB('av','متاحة'),stB('use','قيد الاستخدام'),stB('out','مستهلكة')),
    closeRow(btn('تعديل',()=>editSample(x)),btn('ملصق',()=>tagDlg(sItem(x)))));
}
function equipDlg(q){
  const T=TD(),bs=S.books.filter(b=>b.eq===q.id&&b.date>=T&&b.date<=addDays(T,7)).sort((a,b)=>(a.date+a.time)>(b.date+b.time)?1:-1);
  dlg('جهاز: '+q.name,q.loc?h('p',{class:'ln'},'📍 '+q.loc):'',h('div',{class:'lbl'},'حجوزات الأسبوع'),
    ...(bs.length?bs.map(b=>h('div',{class:'kv'},h('span',{},rname(b.rid)),h('span',{},rel(b.date)+' '+fmtT(b.time)))):[h('p',{class:'mini'},'لا حجوزات.')]),
    closeRow(btn('حجز الآن (60 د)','pri',()=>{
      const d=new Date(),m5=Math.ceil(d.getMinutes()/5)*5,dt=new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),m5),tm=String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');
      const b={id:rid(),eq:q.id,rid:'',date:T,time:tm,dur:60,notes:''};
      if(bkConf(b).length&&!confirm('الجهاز محجوز في هذا الوقت. احجز رغم ذلك؟'))return;
      S.books.push(b);save();equipDlg(q);msg('تم الحجز');
    }),+q.every?btn('تمت الصيانة',()=>{q.last=TD();save();msg('سُجّلت الصيانة')}):'',btn('ملصق',()=>tagDlg(eItem(q)))));
}
function freezerDlg(name){
  const l=S.samples.filter(x=>frz(x).toLowerCase()===name.toLowerCase());
  dlg('📦 '+name,h('p',{class:'ln'},l.length+' عينة'),h('div',{class:'lgx'},...(l.length?l.map(x=>h('div',{},h('b',{},x.code),'  '+x.name,h('span',{class:'mini'},'  ·  '+(x.loc||'')+' · '+rname(x.rid)+' · '+({av:'متاحة',use:'قيد الاستخدام',out:'مستهلكة'}[x.st])))):[h('p',{class:'mini'},'لا عينات مسجلة هنا.')])),
    closeRow(btn('ملصق',()=>tagDlg(fItem(name))),btn('طباعة ملصقات العينات',()=>printLabels(l.map(sItem)))));
}
const _sampCard=sampCard;
sampCard=function(x){const el=_sampCard(x);el.append(btn('QR',()=>tagDlg(sItem(x))));return el};
const _equipCard=equipCard;
equipCard=function(q){const el=_equipCard(q);const a=el.querySelector('.acts');if(a)a.append(btn('QR / NFC',()=>tagDlg(eItem(q))),btn('فتح',()=>equipDlg(q)));return el};
const _vSamples=vSamples;
vSamples=function(){
  const a=_vSamples();
  a.splice(1,0,h('div',{class:'acts',style:'margin-top:.4rem'},btn('📷 مسح QR',scanQR),btn('ملصقات وشرائح NFC',tagsDlg),btn('بحث برمز',manualCode)));
  return a;
};

/* ================= السحابة والمزامنة ================= */
const CK=['researchers','tasks','items','samples','inv','runs','protos','mixes','lists','equip','books'];
const cl=()=>S.cfg.cloud;
const cloudOn=()=>!!(cl().url&&cl().token);
const base=()=>cl().url.trim().replace(/\/+$/,'');
const who=()=>cl().who||('جهاز '+S.sy.dev.slice(0,4));
async function api(p,o={}){
  const ctl=new AbortController(),tm0=setTimeout(()=>ctl.abort(),o.timeout||25000);
  try{
    const r=await fetch(base()+p,{method:o.method||'GET',signal:ctl.signal,headers:{Authorization:'Bearer '+cl().token,'Content-Type':'application/json','X-Who':encodeURIComponent(who())},body:o.body?JSON.stringify(o.body):undefined});
    const t=await r.text();let j;try{j=JSON.parse(t)}catch(e){j={error:t.slice(0,120)}}
    if(!r.ok)throw new Error((j.error&&j.error.message)||j.error||('HTTP '+r.status));
    return j;
  }finally{clearTimeout(tm0)}
}

/* تتبّع التغييرات: بصمة لكل سجل، و«قبر» لما حُذف */
const strip=(k,r)=>k==='lists'?JSON.stringify({n:r.name,t:r.time,i:(r.items||[]).map(x=>x.t)}):JSON.stringify(r,(a,v)=>(a==='_u'||a==='_r'||a==='cal'||a==='snz')?undefined:v);
function stamp(){
  try{
    if(!S.sy)S.sy={rev:0,pu:0,h:{},k:{},del:[],dev:rid(),last:0};
    const sy=S.sy,now=Date.now(),seen={};
    for(const k of CK){
      if(!Array.isArray(S[k]))continue;
      for(const r of S[k]){
        if(!r||!r.id)continue;
        seen[r.id]=1;
        const hs=strip(k,r);
        if(sy.h[r.id]!==hs){sy.h[r.id]=hs;sy.k[r.id]=k;r._u=now}
        if(sy.del.length){const i=sy.del.findIndex(d=>d.id===r.id);if(i>=0){sy.del.splice(i,1);r._u=Math.max(r._u||0,now)}}
      }
    }
    for(const id in sy.h){if(!seen[id]){sy.del.push({k:sy.k[id],id,u:now});delete sy.h[id];delete sy.k[id]}}
  }catch(e){}
}
function applyRemote(res){
  const sy=S.sy;let n=0;
  for(const k of CK){
    const l=res.changes&&res.changes[k];if(!l)continue;
    if(!Array.isArray(S[k]))S[k]=[];
    for(const r of l){
      const i=S[k].findIndex(x=>x.id===r.id),loc=i>=0?S[k][i]:null;
      if(loc&&(loc._u||0)>=(r._u||0))continue;
      const nr=Object.assign({},r);delete nr._r;
      if(loc){if('cal' in loc)nr.cal=loc.cal;if('snz' in loc)nr.snz=loc.snz}
      if(k==='lists'){const old=(loc&&loc.items)||[];nr.items=(nr.items||[]).map(x=>({t:x.t,d:!!(old.find(y=>y.t===x.t)||{}).d}));nr.day=TD()}
      if(i>=0)S[k][i]=nr;else S[k].push(nr);
      sy.h[nr.id]=strip(k,nr);sy.k[nr.id]=k;n++;
    }
  }
  for(const d of res.del||[]){
    const l=S[d.k];if(!Array.isArray(l))continue;
    const i=l.findIndex(x=>x.id===d.id);
    if(i>=0&&(l[i]._u||0)<=d.u){l.splice(i,1);delete sy.h[d.id];delete sy.k[d.id];n++}
  }
  return n;
}
const hasData=()=>['tasks','researchers','samples','inv','items','equip','books'].some(k=>(S[k]||[]).length);
function firstDlg(){
  return new Promise(res=>{
    const d=dlg('أول مزامنة',h('p',{class:'ln'},'السيرفر يحتوي بيانات سابقة، وهذا الجهاز يحتوي بيانات أيضاً. ماذا تفعل؟'),
      h('p',{class:'mini'},'«استبدال» مناسب للجهاز الجديد (يتطابق مع السيرفر). «دمج» يجمع البيانات معاً وقد تتكرر الإعدادات الافتراضية.'),
      closeRow(btn('استبدال ببيانات السيرفر','pri',()=>{d.onclose=null;d.close();res('replace')}),btn('دمج',()=>{d.onclose=null;d.close();res('merge')})));
    d.onclose=()=>res(null);
  });
}
let syncing=false,syncQ=false,syT;
async function syncNow(manual){
  if(!cloudOn()){if(manual)msg('اضبط رابط السيرفر والرمز أولاً');return}
  if(syncing){syncQ=true;return}
  syncing=true;
  try{
    stamp();
    const sy=S.sy;
    if(sy.rev===0&&!sy.first){
      const me=await api('/api/me');
      if(me.rev>0){
        const mode=hasData()?await firstDlg():'replace';
        if(!mode)throw new Error('أُلغيت المزامنة الأولى');
        if(mode==='replace'){CK.forEach(k=>{S[k]=[]});sy.h={};sy.k={};sy.del=[];sy.pu=Date.now()}
      }
      sy.first=1;
    }
    const push={},cut=sy.pu||0;
    for(const k of CK){const l=(S[k]||[]).filter(r=>(r._u||0)>cut);if(l.length)push[k]=l}
    const t0=Date.now(),sent=sy.del.slice();
    const res=await api('/api/sync',{method:'POST',body:{dev:sy.dev,who:who(),since:sy.rev,push,del:sent}});
    if(res.rev<sy.rev){sy.rev=0;sy.pu=0;syncQ=true}
    else{
      const n=applyRemote(res);
      sy.rev=res.rev;sy.pu=t0;sy.del=sy.del.filter(d=>!sent.includes(d));sy.last=Date.now();sy.err='';
      lsave();
      if(n){render();sched().catch(()=>{});snapSoon()}
    }
    reqSync();uploadAll();
    if(manual)msg('تمت المزامنة');
  }catch(e){
    S.sy.err=err(e);lsave();
    if(manual)msg('تعذرت المزامنة: '+err(e));
  }finally{
    syncing=false;
    if(syncQ){syncQ=false;syncSoon()}
  }
}
const syncSoon=()=>{if(!cloudOn()||!cl().auto)return;clearTimeout(syT);syT=setTimeout(()=>syncNow(false),3500)};
const syncTxt=()=>!cloudOn()?'غير مفعّلة':S.sy.err?'خطأ: '+S.sy.err.slice(0,40):S.sy.last?'آخر مزامنة '+new Date(S.sy.last).toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'}):'لم تتم بعد';

const _save=save;
save=function(){
  stamp();
  try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}
  render();clearTimeout(tm);tm=setTimeout(()=>sched().catch(()=>{}),500);
  snapSoon();syncSoon();
};

function cloudDlg(){
  const c=cl(),u=input(c.url,{placeholder:'http://192.168.1.10:8787',dir:'ltr'}),t=input(c.token,{type:'password',dir:'ltr'}),w=input(c.who,{placeholder:'مثال: هاتف أيمن'}),st=h('p',{class:'mini'});
  const read=()=>{c.url=u.value.trim();c.token=t.value.trim();c.who=w.value.trim();lsave()};
  dlg('السحابة وسيرفر المختبر',h('p',{class:'ln'},'اربط التطبيق بسيرفر المختبر (مجلد server في المشروع) لتتزامن بياناتك بين الهاتف واللابتوب، وتُرفع النتائج تلقائياً، ويستلم المختبر طلبات الباحثين.'),
    field('رابط السيرفر',u),field('الرمز السري (TOKEN)',t),field('اسم هذا الجهاز أو اسمك (يظهر في سجل التدقيق)',w),
    toggle('مزامنة تلقائية بعد كل تعديل',c.auto,v=>{c.auto=v;lsave()}),st,
    closeRow(btn('اختبار الاتصال',async()=>{read();st.textContent='جارٍ الاتصال…';try{const r=await api('/api/me');st.textContent=`متصل بـ «${r.lab}» · الذكاء على السيرفر: ${r.ai?'متاح':'غير مضبوط'}`}catch(e){st.textContent='فشل: '+err(e)}}),
      btn('حفظ ومزامنة','pri',()=>{read();$('#dlg').close();syncNow(true)}),
      cloudOn()?btn('فصل',()=>{c.url='';c.token='';S.sy.rev=0;S.sy.pu=0;S.sy.first=0;lsave();$('#dlg').close();render()}):''));
}
const ACT={add:'أضاف',edit:'عدّل',del:'حذف',upload:'رفع ملفاً',request:'طلب جديد من البوابة',ai:'استخدم المساعد الذكي'};
const KN={researchers:'باحثاً',tasks:'مهمة',items:'مادة منتظرة',samples:'عينة',inv:'صنفاً',runs:'مؤقتاً',protos:'بروتوكولاً',mixes:'مزيجاً',lists:'قائمة',equip:'جهازاً',books:'حجزاً'};
async function auditDlg(){
  if(!cloudOn()){msg('اضبط السحابة أولاً');return}
  const box=h('div',{class:'lgx'},'جارٍ التحميل…');
  dlg('سجل التدقيق',box,closeRow());
  try{
    const r=await api('/api/audit?limit=200');
    box.replaceChildren(...(r.list.length?r.list.map(e=>h('div',{},new Date(e.t).toLocaleString('ar',{dateStyle:'short',timeStyle:'short'})+' · '+(e.who||e.dev||'؟')+': '+(ACT[e.act]||e.act.replace('request-','طلب: '))+' '+(KN[e.k]||'')+(e.title?' «'+e.title+'»':'')+(e.note?' ('+e.note+')':''))):[h('p',{class:'mini'},'السجل فارغ.')]));
  }catch(e){box.textContent='تعذر التحميل: '+err(e)}
}

/* ================= بوابة الباحثين ================= */
let REQ=[],reqAt=0;
const RST={new:'جديد',accepted:'مقبول',inprogress:'قيد التنفيذ',waiting:'بانتظار مواد/عينات',done:'جاهز',rejected:'مرفوض'};
async function loadReq(){const j=await api('/api/requests');REQ=j.list||[];S.reqNew=REQ.filter(r=>r.status==='new').length;reqAt=Date.now()}
function vReq(){
  if(!cloudOn())return [h('p',{class:'empty',style:'margin-top:1rem'},'اضبط السحابة ليصلك طلبات الباحثين القادمة من بوابة المختبر.'),btn('إعداد السحابة','pri',cloudDlg)];
  const box=h('div'),fill=()=>box.replaceChildren(...(REQ.length?REQ.map(reqCard):[h('p',{class:'empty'},'لا طلبات بعد.')]));
  if(Date.now()-reqAt>20000)loadReq().then(()=>{if(view==='lab'&&sub==='req')fill()}).catch(e=>box.replaceChildren(h('p',{class:'empty'},'تعذر التحميل: '+err(e))));
  fill();
  return [h('p',{class:'ln',style:'margin-top:1rem'},'رابط البوابة للباحثين: '+base()+'/portal'),h('div',{class:'acts'},btn('نسخ الرابط',()=>copyT(base()+'/portal')),btn('تحديث',()=>{reqAt=0;render()})),box];
}
function reqCard(r){
  const wa=(r.phone||'').replace(/\D/g,'');
  return h('div',{class:'card',style:'cursor:default;flex-wrap:wrap'},h('div',{class:'bd'},h('b',{class:'tt'},r.type+' · '+r.name),
    h('div',{class:'meta'},h('span',{class:'chip'+(r.status==='new'?' mg':'')},RST[r.status]||r.status),r.date?h('span',{},'الموعد: '+r.date):'',h('span',{},'رمز '+r.code)),
    r.samples?h('div',{class:'meta'},'العينات: '+r.samples):'',r.materials?h('div',{class:'meta'},'المواد: '+r.materials):'',r.notes?h('div',{class:'meta'},r.notes):''),
    h('div',{class:'acts',style:'width:100%;margin:.2rem 0 0'},r.status==='new'?btn('قبول وتحويل إلى مهمة','pri',()=>acceptReq(r)):'',btn('تحديث الحالة',()=>reqStatusDlg(r)),
      wa?btn('واتساب',()=>window.open('https://wa.me/'+wa+'?text='+encodeURIComponent('بخصوص طلبك ('+r.type+'): '),'_blank')):''));
}
async function acceptReq(r){
  try{
    let rs=S.researchers.find(x=>x.name.trim()===r.name.trim());
    if(!rs){rs={id:rid(),name:r.name,field:'',phone:(r.phone||'').replace(/\D/g,'')};S.researchers.push(rs)}
    const tp=Object.values(TPL).find(x=>x.n===r.type||x.n.includes(r.type)||r.type.includes(x.n));
    const t={id:rid(),rid:rs.id,title:tp?tp.n:r.type,status:'active',due:r.date||TD(),time:'',wait:r.materials||'',
      notes:[r.samples&&'العينات: '+r.samples,r.materials&&'المواد: '+r.materials,r.notes&&'ملاحظات: '+r.notes,'طلب بوابة: '+r.code].filter(Boolean).join('\n'),
      steps:tp?tp.s.map(x=>({t:x,d:false})):[],req:r.id};
    S.tasks.push(t);save();
    await api('/api/requests/'+r.id,{method:'POST',body:{status:'accepted',msg:'',who:who(),tid:t.id}});
    r.status='accepted';reqAt=0;msg('أُضيفت المهمة وأُبلغ الباحث');render();
  }catch(e){msg('تعذر: '+err(e))}
}
function reqStatusDlg(r){
  const s=h('select',{},Object.entries(RST).map(([k,v])=>h('option',{value:k,selected:k===r.status},v))),m=h('textarea',{class:'txa',placeholder:'رسالة تظهر للباحث (اختياري)'});
  dlg('حالة الطلب',field('الحالة',s),field('رسالة للباحث',m),closeRow(btn('حفظ','pri',async()=>{
    try{await api('/api/requests/'+r.id,{method:'POST',body:{status:s.value,msg:m.value,who:who()}});$('#dlg').close();reqAt=0;render()}catch(e){msg('تعذر: '+err(e))}})));
}
const RMAP={active:'inprogress',waiting:'waiting',done:'done'};
async function reqSync(){
  if(!cloudOn())return;
  for(const t of S.tasks){
    if(!t.req)continue;
    const started=t.run||t.spent||(t.steps||[]).some(x=>x.d),st=t.status==='active'&&!started?'accepted':(RMAP[t.status]||'inprogress'),m=t.status==='waiting'?(t.wait?'بانتظار: '+t.wait:'تأجّلت إلى '+rel(t.due)):t.status==='done'?'تجربتك جاهزة':'',key=st+'|'+m;
    if(t.rs===key)continue;
    try{await api('/api/requests/'+t.req,{method:'POST',body:{status:st,msg:m,who:who()}});t.rs=key;lsave()}catch(e){break}
  }
}

/* ================= المساعد الذكي (Claude) ================= */
const AI=()=>S.cfg.ai;
const aiReady=()=>AI().ok&&((AI().mode==='key'&&!!AI().key)||(AI().mode==='server'&&cloudOn()));
const TITLES=['دكتور','دكتورة','الدكتور','الدكتورة','مهندس','المهندس','مهندسة','أستاذ','الأستاذ','الاستاذ'];
const aliasList=()=>S.researchers.map((r,i)=>({n:r.name.trim(),a:'باحث_'+(i+1),id:r.id}));
function anonText(s){
  if(!AI().anon)return String(s);
  let o=String(s);
  aliasList().forEach(x=>{
    const parts=[x.n,...x.n.split(/\s+/).filter(p=>p.length>=3&&!TITLES.includes(p))].sort((a,b)=>b.length-a.length);
    parts.forEach(p=>{if(p)o=o.split(p).join(x.a)});
  });
  return o;
}
function deanon(s){
  if(!AI().anon)return String(s);
  let o=String(s);
  aliasList().sort((a,b)=>b.a.length-a.a.length).forEach(x=>{o=o.split(x.a).join(x.n)});
  return o;
}
const rAlias=id=>!id?'-':AI().anon?'باحث_'+(S.researchers.findIndex(r=>r.id===id)+1):rname(id);
function aiData(days){
  const T=TD(),A=anonText,N0=AI().notes;
  const tasks=S.tasks.filter(t=>t.status!=='done'||(t.doneAt&&diff(t.doneAt)>-days)).slice(0,160).map(t=>({
    id:t.id,who:rAlias(t.rid),title:A(t.title),status:t.status,due:t.due||'',time:t.time||'',urgent:!!t.pri,waiting_for:A(t.wait||''),done_at:t.doneAt||'',
    steps:(t.steps||[]).length?(t.steps.filter(x=>x.d).length+'/'+t.steps.length):'',hours:+(spentOf(t)/36e5).toFixed(1),postponed:t.pp||0,
    results_not_uploaded:t.status==='done'&&!(t.pc&&t.tg),notes:N0?A((t.notes||'').slice(0,200)):undefined}));
  return {today:T,tasks,
    waiting_items:S.items.filter(w=>w.st==='waiting').map(w=>({name:A(w.name),who:rAlias(w.rid),expected:w.exp||''})),
    inventory_alerts:S.inv.filter(invBad).map(x=>({name:A(x.name),qty:x.qty,min:x.min,expires:x.exp||''})),
    bookings_next7:S.books.filter(b=>b.date>=T&&b.date<=addDays(T,7)).map(b=>({equipment:eqName(b.eq),date:b.date,time:b.time,minutes:+b.dur||60,who:rAlias(b.rid)})),
    running_timers:S.runs.map(r=>({name:A(r.name||''),ends:r.end?new Date(r.end).toTimeString().slice(0,5):''}))};
}
const AI_SYS='أنت مساعد داخل تطبيق إدارة مهام لمختبر علمي اسمه UGENE To Do. تتلقى بيانات المختبر بصيغة JSON. أجب بالعربية الفصحى المبسطة وبإيجاز ودقة. اعتمد على البيانات المرفقة فقط ولا تخترع مهاماً أو أسماء أو أرقاماً؛ وإن لم تجد الإجابة فقل ذلك. التواريخ بصيغة YYYY-MM-DD. قد تظهر أسماء الباحثين بصيغة باحث_1 وهي أسماء مستعارة: استخدمها كما هي.';
async function aiCall(system,content,max){
  const a=AI();
  if(!aiReady())throw new Error('المساعد غير مفعّل. افتح إعداداته.');
  const body={model:a.model||'claude-sonnet-5-5',max_tokens:max||1500,system,messages:[{role:'user',content}]};
  let j;
  if(a.mode==='server')j=await api('/api/ai',{method:'POST',body,timeout:120000});
  else{
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':a.key,'anthropic-version':'2023-06-01','content-type':'application/json','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(body)});
    j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(r.status===401?'مفتاح API غير صالح':(j.error&&j.error.message)||('HTTP '+r.status));
  }
  const t=(j.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n').trim();
  if(!t)throw new Error('رد فارغ من المساعد');
  return t;
}
const dayName=()=>new Date().toLocaleDateString('ar',{weekday:'long'});
const jsonOf=t=>{const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('تعذر فهم رد المساعد');return JSON.parse(t.slice(a,b+1))};

let AIQ='',AIV=null; // AIV: {text} | {plan}
function aiDlg(){
  const a=AI(),k=input(a.key,{type:'password',dir:'ltr',placeholder:'sk-ant-...'}),m=input(a.model,{dir:'ltr'});
  const keyF=field('مفتاح Claude API (يُحفظ على هذا الجهاز فقط)',k),srvNote=h('p',{class:'mini'},'الوضع «عبر سيرفر المختبر»: يبقى المفتاح على السيرفر (متغير ANTHROPIC_API_KEY) ولا يصل إلى الهواتف.');
  const draw=()=>{keyF.hidden=a.mode!=='key';srvNote.hidden=a.mode!=='server'};
  const modes=h('div');
  const drawModes=()=>modes.replaceChildren(segc([['off','معطّل'],['server','عبر سيرفر المختبر'],['key','بمفتاحي']],a.mode,v=>{a.mode=v;lsave();drawModes();draw()}));
  drawModes();draw();
  dlg('المساعد الذكي والخصوصية',
    h('p',{class:'ln'},'عند ضغطك أحد أزرار المساعد تُرسَل بياناتك المختارة عبر الإنترنت إلى خدمة Claude (Anthropic): عناوين المهام وحالاتها ومواعيدها وأسماء المواد والأجهزة، وملاحظاتك إن فعّلتها، والصور التي تلتقطها. لا يُرسَل شيء في الخلفية. لا ترسل بيانات بحثية سرية إلا إن سمحت بذلك سياسة مختبرك.'),
    toggle('أفهم وأوافق على إرسال هذه البيانات عند الاستخدام',a.ok,v=>{a.ok=v;lsave()}),
    toggle('إخفاء أسماء الباحثين (تُستبدل بـ باحث_1... وتُعاد في الرد)',a.anon,v=>{a.anon=v;lsave()}),
    toggle('تضمين ملاحظات المهام (تحسّن الإجابات لكنها تكشف تفاصيل أكثر)',a.notes,v=>{a.notes=v;lsave()}),
    h('div',{class:'lbl'},'طريقة الاتصال'),modes,keyF,srvNote,field('النموذج',m),
    h('p',{class:'mini'},'ملاحظة: الصور تُرسَل كما هي ولا يمكن إخفاء الأسماء المكتوبة فيها. يمكنك مراجعة استهلاكك من لوحة Anthropic.'),
    closeRow(btn('اختبار','',async()=>{a.key=k.value.trim();a.model=m.value.trim()||'claude-sonnet-5-5';lsave();try{const t=await aiCall('أجب بكلمة واحدة.','قل: جاهز',20);msg('المساعد يعمل: '+t.slice(0,20))}catch(e){msg('فشل: '+err(e))}}),
      btn('حفظ','pri',()=>{a.key=k.value.trim();a.model=m.value.trim()||'claude-sonnet-5-5';lsave();$('#dlg').close();render()})));
}
async function aiRun(label,fn){
  if(!aiReady()){aiDlg();return}
  AIV={text:'⏳ '+label+'…'};render();
  try{await fn()}catch(e){AIV={text:'تعذر: '+err(e)}}
  render();
}
const askAI=q=>aiRun('جارٍ التفكير',async()=>{
  const t=await aiCall(AI_SYS,`اليوم: ${TD()} (${dayName()})\n\nبيانات المختبر:\n${JSON.stringify(aiData(35))}\n\nالسؤال: ${anonText(q)}`,1500);
  AIV={text:deanon(t)};
});
function shrink(file){
  return new Promise((res,rej)=>{
    const u=URL.createObjectURL(file),im=new Image();
    im.onload=()=>{const m=1600,s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.82).split(',')[1])};
    im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('تعذر قراءة الصورة'))};im.src=u;
  });
}
function aiPhoto(){
  if(!aiReady()){aiDlg();return}
  const i=h('input',{type:'file',accept:'image/*'});
  i.onchange=async()=>{const f=i.files[0];if(!f)return;aiRun('جارٍ قراءة الصورة',async()=>{const b=await shrink(f);await aiImg(b)})};
  i.click();
}
async function aiFromPath(path){
  if(!aiReady()){aiDlg();return}
  aiRun('جارٍ قراءة الصورة',async()=>{const r=await NT('imageB64',{path,max:1600});await aiImg(r.b64)});
}
async function aiImg(b64){
  const prompt=`الصورة لطلب تجارب أو قائمة مهام مكتوبة (بخط اليد أو على سبورة أو مطبوعة) في مختبر. استخرج منها المهام. أعد JSON فقط بلا أي نص آخر وبهذا الشكل:
{"tasks":[{"title":"","researcher":"","due":"YYYY-MM-DD أو فارغ","time":"HH:MM أو فارغ","notes":"","steps":[""]}],"unclear":"ما لم تستطع قراءته"}
اليوم هو ${TD()} (${dayName()}). حوّل عبارات مثل «غداً» و«الأحد القادم» إلى تواريخ. لا تخترع ما ليس مكتوباً، واترك الحقل فارغاً إن لم يوجد. أسماء الباحثين كما كُتبت.`;
  const t=await aiCall('أنت تقرأ صور المهام المخبرية بدقة وتعيد JSON فقط.',[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}},{type:'text',text:prompt}],2000);
  const j=jsonOf(t);
  AIV={text:j.tasks&&j.tasks.length?'وجدت '+j.tasks.length+' مهمة. راجعها قبل الإضافة.':'لم أجد مهاماً في الصورة.'+(j.unclear?'\n'+j.unclear:'')};
  if(j.tasks&&j.tasks.length)setTimeout(()=>tasksReview(j.tasks,j.unclear),50);
}
const matchR=n=>{n=String(n||'').trim();if(!n)return null;return S.researchers.find(r=>r.name.includes(n)||n.includes(r.name))||S.researchers.find(r=>n.split(/\s+/).some(p=>p.length>=3&&!TITLES.includes(p)&&r.name.includes(p)))||null};
function tasksReview(list,unclear){
  const rows=list.map(x=>{
    const m=matchR(x.researcher),on=h('input',{type:'checkbox',checked:true}),ti=input(x.title||''),du=input(/^\d{4}-\d{2}-\d{2}$/.test(x.due||'')?x.due:'',{type:'date'}),
      rs=h('select',{},h('option',{value:''},'بدون باحث'),S.researchers.map(r=>h('option',{value:r.id,selected:m&&m.id===r.id},r.name)),x.researcher&&!m?h('option',{value:'new:'+x.researcher,selected:true},'＋ باحث جديد: '+x.researcher):'');
    return {x,on,ti,du,rs,el:h('div',{class:'gb',style:'padding:.7rem;margin:.5rem 0'},h('label',{class:'sw'},h('span',{},'إضافة'),on),ti,rs,du,(x.steps&&x.steps.length)?h('p',{class:'mini'},x.steps.length+' خطوات'):'')};
  });
  dlg('مهام مقروءة من الصورة',h('p',{class:'ln'},'راجع الأسماء والتواريخ قبل الإضافة، فالقراءة قد تخطئ.'),unclear?h('p',{class:'mini'},'غير واضح: '+unclear):'',...rows.map(r=>r.el),
    closeRow(btn('إضافة المحدد','pri',()=>{
      let n=0;
      rows.forEach(r=>{
        if(!r.on.checked||!r.ti.value.trim())return;
        let id=r.rs.value;
        if(id.startsWith('new:')){const rs={id:rid(),name:id.slice(4),field:''};S.researchers.push(rs);id=rs.id}
        const tm=/^\d{1,2}:\d{2}$/.test(r.x.time||'')?r.x.time.padStart(5,'0'):'';
        S.tasks.push({id:rid(),rid:id,title:r.ti.value.trim(),status:'active',due:r.du.value||TD(),time:tm,wait:'',notes:r.x.notes||'',steps:(r.x.steps||[]).filter(Boolean).map(s=>({t:s,d:false}))});n++;
      });
      $('#dlg').close();if(n){save();msg('أُضيفت '+n+' مهام')}
    })));
}
const aiPlan=()=>aiRun('جارٍ ترتيب يومك',async()=>{
  const T=TD(),d=aiData(1),now=new Date(),hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  d.tasks=d.tasks.filter(t=>t.status!=='done'&&((t.due&&t.due<=T)||t.urgent));
  const t=await aiCall(AI_SYS,`اليوم: ${T} (${dayName()}) والساعة الآن ${hm}.\n\nالبيانات:\n${JSON.stringify(d)}\n\nرتّب يوم العمل. أعد JSON فقط: {"plan":[{"id":"معرّف المهمة","time":"HH:MM","why":"سبب قصير"}],"conflicts":["..."],"tips":"نصيحة موجزة"}
القواعد: المتأخرة والعاجلة أولاً؛ استغل فترات الانتظار (المؤقتات الجارية وفترات الحضانة المذكورة في الخطوات) لإنجاز مهام أخرى؛ لا تضع مهمتين على جهاز محجوز في وقت واحد؛ احترم الأوقات المحددة سلفاً؛ ابدأ من الآن وحتى 17:00؛ استخدم معرّفات المهام كما هي.`,1500);
  const j=jsonOf(t);
  AIV={plan:{plan:(j.plan||[]).filter(p=>taskOf(p.id)),conflicts:(j.conflicts||[]).map(deanon),tips:deanon(j.tips||'')}};
});
function aiReport(days){
  return aiRun('جارٍ كتابة التقرير',async()=>{
    const T=TD(),inP=t=>t.doneAt&&diff(t.doneAt)>-days,done=S.tasks.filter(inP),open=S.tasks.filter(t=>t.status!=='done');
    const late=open.filter(t=>t.due&&t.due<T),per={};
    S.researchers.forEach(r=>{per[rAlias(r.id)]={done:done.filter(t=>t.rid===r.id).length,open:open.filter(t=>t.rid===r.id).length,late:late.filter(t=>t.rid===r.id).length}});
    const stats={period_days:days,done:done.length,open:open.length,late:late.length,postponements:S.tasks.reduce((a,t)=>a+(t.pp||0),0),hours:+S.tasks.reduce((a,t)=>a+spentOf(t)/36e5,0).toFixed(1),results_not_uploaded:S.tasks.filter(t=>t.status==='done'&&!(t.pc&&t.tg)).length,per_researcher:per,
      delayed:late.concat(open.filter(t=>t.pp&&!late.includes(t))).slice(0,40).map(t=>({who:rAlias(t.rid),title:anonText(t.title),due:t.due||'',postponed:t.pp||0,reason_field:anonText(t.wait||''),notes:AI().notes?anonText((t.notes||'').slice(0,160)):undefined}))};
    const kind=days>=28?'شهرياً':'أسبوعياً';
    const t=await aiCall(AI_SYS,`اكتب تقريراً ${kind} رسمياً موجزاً بالعربية موجهاً لمدير المختبر، من الأرقام والبيانات التالية فقط.\nالأقسام: 1) ملخص تنفيذي في جملتين، 2) ما أُنجز، 3) ما تأخر وأسباب التأخر (استنتج السبب من حقول الانتظار والتأجيل والملاحظات، وإن لم يتوفر سبب فاكتب «لم يُسجَّل سبب»)، 4) نقاط تحتاج قراراً أو مساعدة، 5) خطة ${days>=28?'الشهر':'الأسبوع'} القادم.\nلا تستخدم جداول ولا رموزاً زخرفية ولا تخترع أرقاماً.\n\nتاريخ اليوم: ${T}\n\nالبيانات:\n${JSON.stringify(stats)}`,2500);
    AIV={text:deanon(t),share:true};
  });
}
function vAI(){
  const a=AI();
  if(!aiReady())return [h('p',{class:'ln',style:'margin-top:1rem'},'المساعد يجيب عن أسئلتك حول مهامك، ويحوّل صور الطلبات إلى مهام، ويرتّب يومك، ويكتب تقارير الأسبوع والشهر. يحتاج إنترنت ومفتاحاً وموافقتك على خصوصية البيانات.'),btn('إعداد المساعد','pri',aiDlg)];
  const q=h('textarea',{class:'txa',placeholder:'اسأل: ماذا بقي لدي مع د. علي هذا الأسبوع؟',oninput:e=>{AIQ=e.target.value}});q.value=AIQ;
  const out=h('div',{class:'gb ans'});
  if(AIV&&AIV.plan){
    const p=AIV.plan;
    out.append(h('b',{},'خطة اليوم'),...(p.plan.length?p.plan.map(x=>{const t=taskOf(x.id);return h('div',{class:'kv'},h('span',{},(x.time||'--:--')+'  '+t.title,h('small',{style:'display:block;opacity:.7'},rname(t.rid)+(x.why?' · '+x.why:''))))}):[h('p',{},'لا مهام تحتاج ترتيباً.')]),
      ...(p.conflicts.length?[h('b',{},'تعارضات'),...p.conflicts.map(c=>h('div',{},'• '+c))]:[]),p.tips?h('p',{},'💡 '+p.tips):'',
      p.plan.length?h('div',{class:'acts'},btn('تطبيق الأوقات (ينقل المتأخرة إلى اليوم)','pri',()=>{p.plan.forEach(x=>{const t=taskOf(x.id);if(t&&/^\d{1,2}:\d{2}$/.test(x.time||'')){t.time=x.time.padStart(5,'0');t.due=TD()}});save();msg('طُبّقت الأوقات')})):'');
  }else if(AIV)out.append(AIV.text,AIV.share?h('div',{class:'acts'},btn('نسخ',()=>copyT(AIV.text)),btn('مشاركة',()=>shareTxt('تقرير-'+TD()+'.txt',AIV.text))):'');
  else out.append(h('span',{class:'mini'},'اكتب سؤالك أو اختر أحد الأزرار.'));
  return [h('div',{class:'fq'},['ماذا بقي لدي هذا الأسبوع؟','ما المتأخر ولماذا؟','ما الذي ينتظر مواد؟','أي نتائج لم تُرفع بعد؟'].map(x=>h('button',{class:'chp',onclick:()=>{AIQ=x;askAI(x)}},x))),
    q,h('div',{class:'acts'},btn('اسأل','pri',()=>{if(q.value.trim())askAI(q.value.trim())})),
    h('div',{class:'acts'},btn('📷 صوّر طلباً ← مهام',aiPhoto),btn('رتّب يومي',aiPlan)),h('div',{class:'acts'},btn('تقرير أسبوعي',()=>aiReport(7)),btn('تقرير شهري',()=>aiReport(30)),btn('الإعدادات',aiDlg)),out];
}

/* ================= الإعدادات والواجهة ================= */
function extraSettings(){
  const c=S.cfg,nat=N?'':'  (أندرويد)';
  return [
    grp('المنبّه الإلزامي والموقع'+nat,
      toggle('منبّه إلزامي للمهام العاجلة ★ (يرن ويتكرر حتى تؤكد)',c.alarm,v=>{setc('alarm',v);sched().catch(()=>{})}),
      lnk('اختبار المنبّه الآن','يرن بعد 8 ثوانٍ',testAlarm),
      lnk('أذونات المنبّه','الإشعارات والوقت الدقيق وفوق القفل والبطارية',alarmPerm),
      lnk('تذكير حسب المكان',c.geo.on?'مفعّل':'غير مفعّل',geoDlg)),
    grp('الأمان',toggle('فتح القفل بالبصمة'+nat,c.bio,bioToggle)),
    grp('ملصقات وشرائح NFC',lnk('ملصقات QR وشرائح NFC','للعينات والفريزرات والأجهزة',tagsDlg),lnk('مسح رمز QR','يفتح العينة أو الجهاز مباشرة',scanQR),
      h('p',{class:'ln',style:'padding:.2rem 1rem'},'ويدجت «مهام اليوم»: اضغط مطولاً على الشاشة الرئيسية للهاتف ← الأدوات (Widgets) ← UGENE To Do.')),
    grp('السحابة وسيرفر المختبر',lnk('إعداد المزامنة والرفع',syncTxt(),cloudDlg),lnk('مزامنة الآن','',()=>syncNow(true)),lnk('رفع النتائج المعلّقة','',()=>uploadAll(true)),
      lnk('سجل التدقيق','من فعل ماذا ومتى',auditDlg),lnk('طلبات الباحثين'+(S.reqNew?' ('+S.reqNew+' جديد)':''),'بوابة المختبر',()=>{view='lab';sub='req';fresh=1;render()})),
    grp('المساعد الذكي',lnk('إعدادات المساعد والخصوصية',aiReady()?'مفعّل':'غير مفعّل',aiDlg),lnk('فتح المساعد','',()=>{view='lab';sub='ai';fresh=1;render()})),
  ];
}
const _vSet=vSet;
vSet=function(){const a=_vSet();a.splice(Math.max(0,a.length-1),0,...extraSettings());return a};

const _vToday=vToday;
vToday=function(){
  const a=_vToday();
  a.splice(3,0,h('div',{class:'acts',style:'margin:.4rem 0'},btn('✨ المساعد',()=>{view='lab';sub='ai';fresh=1;render()}),btn('📷 مسح QR',scanQR),
    cloudOn()&&S.reqNew?btn('📥 طلبات جديدة ('+S.reqNew+')',()=>{view='lab';sub='req';fresh=1;render()}):''));
  return a;
};
SUBS.splice(2,0,['ai','المساعد']);
SUBS.push(['req','الطلبات']);
vLab=function(){
  const M={timers:vTimers,calc:vCalc,wait:vWait,samples:vSamples,inv:vInv,equip:vEquip,lists:vLists,stats:vStats,res:vRes,ai:vAI,req:vReq};
  return [h('div',{class:'hub'},SUBS.map(x=>h('button',{class:'chp'+(sub===x[0]?' on':''),onclick:()=>{sub=x[0];fresh=1;render()}},x[1]+(x[0]==='req'&&S.reqNew?' ('+S.reqNew+')':'')))),...(M[sub]||vTimers)()];
};

/* ================= التشغيل ================= */
document.addEventListener('visibilitychange',()=>{if(!document.hidden){pullInbox();syncSoon()}});
window.addEventListener('focus',()=>pullInbox());
setInterval(()=>{if(!document.hidden){syncNow(false);uploadAll()}},60000);
window.UG={route,syncNow,scanQR,stamp,applyRemote,strip,anonText,deanon,aiData,matchR,jsonOf,labelsDoc,loadReq,acceptReq,reqSync,tagDlg,uS,pickFile,api,askAI,aiPlan,aiReport,tasksReview,aiImg,aiCall,shareDlg,sItem,aiReady,uploadAll,pullInbox,cloudDlg,aiDlg,geoDlg,alarmPerm,nativeAlarms,snapshot,aiFromPath,get REQ(){return REQ}};
render();
snapSoon();
sched().catch(()=>{});
setTimeout(pullInbox,700);
setTimeout(()=>syncNow(false),2500);
if(S.cfg.pin&&S.cfg.bio&&N&&!$('#lock').hidden&&!bioAsked){bioAsked=true;bioPrompt()}
})();
