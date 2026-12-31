/* Reads an ABG printout photo ON THE DEVICE into the ABG form as a draft to be checked.
   Nothing is uploaded. Loaded only when the user taps the photo button.
   Models: PaddleOCR PP-OCRv4 (Apache-2.0), run with onnxruntime-web (MIT). */
(function(){
var BASE=(document.currentScript&&document.currentScript.src||'ocr/abg-photo.js').replace(/abg-photo\.js.*$/,'');
var engine=null;

function script(src){ return new Promise(function(ok,no){ var s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=function(){no(new Error('load '+src));}; document.head.appendChild(s); }); }
async function bytes(name){
  var url=BASE+name+'?v=1', c=null;
  try{ c=await caches.open('abg-ocr-v1'); var hit=await c.match(url); if(hit) return await hit.arrayBuffer(); }catch(e){}
  var r=await fetch(url); if(!r.ok) throw new Error('load '+name);
  try{ if(c) await c.put(url,r.clone()); }catch(e){}
  return await r.arrayBuffer();
}
function load(){
  if(!engine) engine=(async function(){
    if(!window.ort) await script(BASE+'ort.wasm.min.js');
    ort.env.wasm.wasmPaths=new URL(BASE,location.href).href; ort.env.wasm.numThreads=1;
    var det=await ort.InferenceSession.create(await bytes('det.onnx'),{executionProviders:['wasm']});
    var rec=await ort.InferenceSession.create(await bytes('rec.onnx'),{executionProviders:['wasm']});
    var dict=new TextDecoder().decode(await bytes('dict.txt')).split('\n'); dict.unshift(''); dict.push(' ');
    return {det:det,rec:rec,dict:dict};
  })().catch(function(e){ engine=null; throw e; });
  return engine;
}

function canvas(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function tensor(c,mean,std){
  var w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data,f=new Float32Array(3*w*h);
  for(var i=0;i<w*h;i++) for(var k=0;k<3;k++) f[k*w*h+i]=(d[i*4+2-k]/255-mean[k])/std[k];
  return new ort.Tensor('float32',f,[1,3,h,w]);
}
/* text boxes from the detector's probability map: connected areas, with the slope of each */
async function detect(E,img){
  var s=Math.min(1,1280/Math.max(img.width,img.height)), w=Math.max(32,Math.round(img.width*s/32)*32), h=Math.max(32,Math.round(img.height*s/32)*32);
  var c=canvas(w,h); c.getContext('2d').drawImage(img,0,0,w,h);
  var feed={}; feed[E.det.inputNames[0]]=tensor(c,[0.485,0.456,0.406],[0.229,0.224,0.225]);
  var out=(await E.det.run(feed))[E.det.outputNames[0]].data;
  var seen=new Uint8Array(w*h), stack=[], boxes=[], fx=img.width/w, fy=img.height/h;
  for(var p=0;p<w*h;p++){
    if(seen[p]||out[p]<0.3) continue;
    var x0=w,y0=h,x1=0,y1=0,n=0,sum=0,sx=0,sy=0,sxx=0,syy=0,sxy=0; stack.push(p); seen[p]=1;
    while(stack.length){
      var q=stack.pop(),x=q%w,y=(q-x)/w; n++; sum+=out[q]; sx+=x; sy+=y; sxx+=x*x; syy+=y*y; sxy+=x*y;
      if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;
      var nb=[x>0?q-1:-1,x<w-1?q+1:-1,y>0?q-w:-1,y<h-1?q+w:-1];
      for(var j=0;j<4;j++){ var m=nb[j]; if(m>=0&&!seen[m]&&out[m]>=0.3){ seen[m]=1; stack.push(m); } }
    }
    if(n<20||sum/n<0.5||y1-y0<3) continue;
    var cx=sx/n, cy=sy/n, vx=sxx/n-cx*cx, vy=syy/n-cy*cy, cv=sxy/n-cx*cy;
    var bw=x1-x0+1,bh=y1-y0+1, grow=n*1.6/(2*(bw+bh));
    var X0=Math.max(0,(x0-grow)*fx), Y0=Math.max(0,(y0-grow)*fy), X1=Math.min(img.width,(x1+grow)*fx), Y1=Math.min(img.height,(y1+grow)*fy);
    boxes.push({x:X0,y:Y0,w:X1-X0,h:Y1-Y0,angle:0.5*Math.atan2(2*cv,vx-vy),wide:bw/bh>3});
  }
  return boxes;
}
async function recognise(E,img,b){
  var w=Math.max(16,Math.min(1200,Math.round(48*b.w/b.h))), c=canvas(Math.max(w,96),48), g=c.getContext('2d');
  g.fillStyle='rgb(128,128,128)'; g.fillRect(0,0,c.width,48); g.drawImage(img,b.x,b.y,b.w,b.h,0,0,w,48);
  var feed={}; feed[E.rec.inputNames[0]]=tensor(c,[0.5,0.5,0.5],[0.5,0.5,0.5]);
  var t=(await E.rec.run(feed))[E.rec.outputNames[0]], T=t.dims[1], N=t.dims[2], d=t.data, text='', last=0, low=1;
  for(var i=0;i<T;i++){
    var best=0,v=d[i*N]; for(var k=1;k<N;k++) if(d[i*N+k]>v){ v=d[i*N+k]; best=k; }
    if(best&&best!==last){ text+=E.dict[best]; if(/[0-9.\-]/.test(E.dict[best])) low=Math.min(low,v); }
    last=best;
  }
  b.text=text.trim(); b.score=low; return b;
}

async function lines(file){
  var E=await load();
  var bmp=await createImageBitmap(file,{imageOrientation:'from-image'});
  var s=Math.min(2,1800/Math.max(bmp.width,bmp.height)), img=canvas(Math.round(bmp.width*s),Math.round(bmp.height*s));
  img.getContext('2d').drawImage(bmp,0,0,img.width,img.height);
  var boxes=await detect(E,img);
  /* straighten a tilted printout before reading, so a label and its value sit on one row */
  var a=boxes.filter(function(b){return b.wide;}).map(function(b){return b.angle;}).sort(function(p,q){return p-q;});
  var tilt=a.length?a[a.length>>1]:0;
  if(Math.abs(tilt)>0.008&&Math.abs(tilt)<0.35){
    var r=canvas(img.width,img.height), g=r.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,r.width,r.height);
    g.translate(r.width/2,r.height/2); g.rotate(-tilt); g.drawImage(img,-img.width/2,-img.height/2); img=r;
    boxes=await detect(E,img);
  }
  for(var i=0;i<boxes.length;i++) await recognise(E,img,boxes[i]);
  return boxes.filter(function(b){return b.text;});
}

/* ---------- turning the text boxes into form values ---------- */
var F={
  ph:{label:'pH',lo:6.5,hi:8}, pco2:{label:'PaCO2',lo:5,hi:200}, pao2:{label:'PaO2',lo:10,hi:700}, hco3:{label:'HCO3 (actual)',lo:2,hi:70},
  be:{label:'Base excess',lo:-35,hi:35}, na:{label:'Sodium',lo:90,hi:200}, k:{label:'Potassium',lo:1,hi:10}, cl:{label:'Chloride',lo:60,hi:170},
  glu:{label:'Glucose',lo:10,hi:1500}, lac:{label:'Lactate',lo:0,hi:35}, hb:{label:'Hemoglobin',lo:3,hi:25}, sao2:{label:'SaO2',lo:10,hi:100},
  fio2:{label:'FiO2',lo:21,hi:100}, cohb:{label:'COHb',lo:0,hi:80}, methb:{label:'MetHb',lo:0,hi:80}, p50:{label:'P50',lo:10,hi:50}
};
function key(t){
  var s=t.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[₂]/g,'2').replace(/[₃]/g,'3').replace(/[⁻–—−]/g,'-').replace(/[⁺]/g,'+');
  if(/\(t\)$/.test(s)) return null;
  s=s.replace(/^[^a-z]+/,'');
  var z=s.replace(/o/g,'0').replace(/[:.,;'`]+$/,'');
  return pick(z) || (/^[lit|]./.test(z)?pick(z.slice(1)):null);  /* an up or down arrow read as a letter */
}
function pick(z){
  if(z==='ph') return 'ph';
  if(/^f[i1]?0[2,]?\(.{1,2}\)$/.test(z)||z==='fi02') return 'fio2';
  if(/^p(c02|002|c0|c0z|cq2)$/.test(z)) return 'pco2';
  if(/^p(02|0z|0)$/.test(z)) return 'pao2';
  if(/^[c0]?h[c0]?[0q]3?[-]?/.test(z)&&/h.?[0q]/.test(z)) return /st/.test(z)?'std':'hco3';
  if(/^[c0]?(b[ae]se|be)\(?ec[ft]\)?[c0]?$/.test(z)||/^abec?$/.test(z)) return 'be';
  if(/^c?(base|be)(\(b\)c?)?$/.test(z)) return 'beb';
  if(/^[c0]?na[+*]?$/.test(z)) return 'na';
  if(/^c?k[+*]?$/.test(z)) return 'k';
  if(/^c?c[l1it]?-+$/.test(z)||/^c?c[l1i]$/.test(z)||z==='cc') return 'cl';
  if(/^[c0]?glu(c0se)?$/.test(z)) return 'glu';
  if(/^c?lac(tate)?$/.test(z)) return 'lac';
  if(/^c?t?hb$/.test(z)) return 'hb';
  if(/^s02?$/.test(z)) return 'sao2';
  if(/^f?c0hb$/.test(z)) return 'cohb';
  if(/^f?methb$/.test(z)) return 'methb';
  if(/^p50[ec]?$/.test(z)) return 'p50';
  return null;
}
function number(t){
  var m=t.replace(/\s+/g,'').replace(/^[↑↓]/,'').replace(/°c$/i,'').replace(/[−–—]/g,'-').replace(',','.').match(/^(-?\d+(?:\.\d+)?)(?:[↑↓*+]|[tTlLhH]$)*$/);
  return m?parseFloat(m[1]):null;
}
function parse(boxes){
  function mid(b){ return b.y+b.h/2; }
  var out={values:{},missed:{},notes:[]}, seen={}, kpa=boxes.some(function(b){return /kpa/i.test(b.text);});
  var venous=boxes.some(function(b){return /venous/i.test(b.text);});
  var temp=boxes.filter(function(b){return /temp.*corr/i.test(b.text);})[0], after=temp?boxes.filter(function(b){return mid(b)>mid(temp)+temp.h&&/status|values$/i.test(b.text.replace(/\s+/g,''));}).sort(function(a,b){return mid(a)-mid(b);})[0]:null;
  var labels=boxes.filter(function(b){
    if(temp&&mid(b)>mid(temp)&&(!after||mid(b)<mid(after))) return false;
    var m=b.text.match(/^(.*?[a-z)+\-\]])\s*[:=]?\s+(-?\d+[.,]?\d*\s*[↑↓]?)$/i);
    if(!key(b.text)&&m&&key(m[1])){ b.inline=m[2]; b.text=m[1]; }
    b.key=key(b.text); return !!b.key;
  });
  var nums=boxes.filter(function(b){ return !b.key && /\d/.test(b.text); });
  function nearest(l){
    var best=null,bd=1e9;
    nums.forEach(function(n){ var dy=Math.abs(mid(n)-mid(l)), sc=dy+0.06*(n.x-l.x); if(n.x>l.x+l.w*0.7&&dy<0.65*Math.max(l.h,n.h)&&sc<bd){ bd=sc; best=n; } });
    return best;
  }
  labels.sort(function(a,b){return mid(a)-mid(b);}).forEach(function(l){
    var n=l.inline?{text:l.inline,score:l.score,y:l.y,h:l.h,x:l.x,w:l.w}:nearest(l);
    if(!n){ if(l.key!=='std') out.missed[l.key]=1; return; }
    if(/\d\s*-\s*\d/.test(n.text.replace(/^-/,''))) return; /* a reference range, not a result */
    var k=l.key, v=number(n.text), unit=boxes.filter(function(u){return u!==n&&u.x>n.x&&Math.abs(mid(u)-mid(n))<0.75*n.h;}).map(function(u){return u.text;}).join(' ').toLowerCase().replace(/\s+/g,'');
    if(k==='std'){ if(v!==null) out.std=v; return; }
    if(v===null||n.score<0.6){ out.missed[k]=1; return; }
    var raw=v;
    if(k==='glu'){ if(/mmo/.test(unit)) v=Math.round(v*18); else if(!/mg/.test(unit)){ out.missed[k]=1; out.notes.push('Glucose '+raw+': the unit could not be read, so it was not entered.'); return; } if(/mmo/.test(unit)) out.notes.push('Glucose '+raw+' mmol/L was converted to '+v+' mg/dL.'); }
    if(k==='hb'){ if(/^g\/l/.test(unit)) v=v/10; else if(!/g\/d/.test(unit)||/mg/.test(unit)){ out.missed[k]=1; out.notes.push('Hemoglobin '+raw+': the unit could not be read, so it was not entered.'); return; } }
    if(venous&&(k==='pao2'||k==='sao2')) return;
    if(k==='pco2'||k==='pao2'||k==='p50'){
      if(/kpa/.test(unit)){ v=Math.round(v*75.0062)/10; out.notes.push(F[k].label+' '+raw+' kPa was converted to '+v+' mmHg.'); }
      else if(kpa&&!/mmhg/.test(unit)){ out.missed[k]=1; out.notes.push(F[k].label+' '+raw+': this report uses kPa and the unit on this row could not be read, so it was not entered.'); return; }
    }
    var f=F[k==='beb'?'be':k];
    if(v<f.lo||v>f.hi||(k==='ph'&&!/\.\d\d/.test(n.text.replace(',','.')))){ out.missed[k]=1; return; }
    if(seen[k]!==undefined&&seen[k]!==v){ out.missed[k]=1; delete out.values[k]; out.notes.push(f.label+' appears twice with different numbers, so it was not entered.'); return; }
    if(out.missed[k]) return;
    seen[k]=v; out.values[k]=v;
  });
  if(out.values.be===undefined&&!out.missed.be&&out.values.beb!==undefined) out.values.be=out.values.beb;
  delete out.values.beb; delete out.missed.beb;
  if(out.std!==undefined&&out.values.hco3===undefined) out.notes.push('Standard HCO3 '+out.std+' was read but not entered: these rules use actual HCO3. With the HCO3 box empty, it is calculated from pH and PaCO2.');
  if(venous){ delete out.missed.pao2; delete out.missed.sao2; out.notes.unshift('THIS REPORT SAYS VENOUS. PaO2 and saturation were not entered. These rules are for arterial blood.'); }
  ['ph','pco2','pao2','hco3','be','na','k','cl'].forEach(function(k){ if(out.values[k]===undefined&&!(venous&&k==='pao2')&&!(k==='hco3'&&out.std!==undefined)) out.missed[k]=1; });
  Object.keys(out.values).forEach(function(k){ delete out.missed[k]; });
  return out;
}

/* ---------- form: fill as a draft, calculate only after the user confirms ---------- */
var run=0;
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function inputs(box){ return [].slice.call(box.querySelectorAll('[data-k]')); }
function reset(box){ inputs(box).forEach(function(el){ if(el.type==='checkbox') el.checked=false; else el.value=''; el.style.outline=''; }); }
function refresh(box){ var el=box.querySelector('[data-k="ph"]'); el.dispatchEvent(new Event('input',{bubbles:true})); }
async function start(box,file){
  var me=++run, panel=box.querySelector('.abgphoto'), url=URL.createObjectURL(file);
  box.dataset.pending='1'; reset(box); refresh(box);
  panel.innerHTML='<div class="cnote">Reading the photo on this device. Nothing is uploaded. The first time takes longer while the reader downloads.</div>';
  function done(html){ panel.innerHTML=html; }
  try{
    var out=parse(await lines(file));
    if(me!==run) return;
    var got=Object.keys(out.values), missed=Object.keys(out.missed);
    var ven=box.querySelector('[data-k="ven"]'); if(ven) ven.checked=out.notes.some(function(n){return /VENOUS/.test(n);});
    got.forEach(function(k){ var el=box.querySelector('[data-k="'+k+'"]'); if(el){ el.value=out.values[k]; el.style.outline='3px solid #ffc857'; } });
    done('<div class="cnote"><b>Draft read from your photo. Check every value against the report before calculating.</b><br>'+
      (got.length?got.map(function(k){return esc(F[k].label)+': <b>'+out.values[k]+'</b>';}).join('<br>'):'<b>No values could be read.</b> Type them in.')+
      (missed.length?'<br><br><b>Not read, type it if it is on the report:</b> '+missed.map(function(k){return esc(F[k].label);}).join(', '):'')+
      (out.notes.length?'<br><br>'+out.notes.map(esc).join('<br>'):'')+
      '<br><br>Fields not listed were left empty. You can correct any box below.</div>'+
      '<img alt="Your report photo" src="'+url+'" style="display:block;width:100%;border-radius:8px;margin:8px 0">'+
      '<button type="button" class="go abgok">I checked the values: calculate</button> <button type="button" class="go abgno">Discard</button>');
    panel.querySelector('.abgok').onclick=function(){ delete box.dataset.pending; inputs(box).forEach(function(el){el.style.outline='';}); panel.innerHTML=''; refresh(box); box.querySelector('.cres').scrollIntoView({block:'start'}); };
    panel.querySelector('.abgno').onclick=function(){ delete box.dataset.pending; reset(box); panel.innerHTML=''; refresh(box); };
  }catch(e){
    if(me!==run) return;
    delete box.dataset.pending; refresh(box);
    done('<div class="cnote">The photo could not be read on this device. Type the values instead.</div>');
  }
}
window.ABGPhoto={start:start,parse:parse,lines:lines};
})();
