// VIP-only presentation: recognize explicit distractor headings, never infer missing labels.
export function vipExplanationLines(item, hideDuplicate=false) {
  let text=String(item?.explanation??'');
  const options=item?.options, key=item?.answer;
  if (!Array.isArray(options)||options.length!==4||!Number.isInteger(key)||key<0||key>3) return text;
  const expected='ABCD'[key];
  const normalize=s=>String(s).normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/[.:;\s]+$/,'').trim().toLowerCase();
  const opening=/^\s*Correct\s+Answer\s*:\s*([A-D])[.)]\s+([\s\S]*?)(?:\s+)(?:Explanation(?:\s+of\s+the\s+Correct\s+Answer)?|Rationale)\s*:\s*/i.exec(text);
  if(hideDuplicate&&opening&&opening[1].toUpperCase()===expected&&normalize(opening[2])===normalize(options[key])) text=text.slice(opening[0].length);
  const headers=[...text.matchAll(/\b(?:(?:Why\s+(?:the\s+)?(?:other\s+)?(?:answers|options|choices)\s+are\s+(?:wrong|incorrect))|(?:Explanation\s+of\s+(?:the\s+)?(?:wrong|incorrect)\s+(?:answers|options|choices)))\s*:?\s*(?=(?:\*\s+Incorrect\s+Answer\s*:\s*)?[A-D](?:[.)]\s|\s+is\s+wrong\s*:))/gi)];
  if(headers.length>1)return text;
  const listOnly=/(?<!\S)\*\s+Incorrect\s+Answer\s*:\s*[A-D][.)]\s+/i.exec(text);
  if(!headers.length&&!listOnly)return text;
  const start=headers.length?headers[0].index+headers[0][0].length:listOnly.index;
  const rest=text.slice(start), marker=headers.length?/(?<!\S)(?:\*\s+Incorrect\s+Answer\s*:\s*)?([A-D])(?:[.)]\s+|\s+is\s+wrong\s*:\s*)/g:/(?<!\S)\*\s+Incorrect\s+Answer\s*:\s*([A-D])[.)]\s+/gi;
  const markers=[...rest.matchAll(marker)];
  const got=markers.map(m=>m[1].toUpperCase()).sort().join(''), wanted='ABCD'.replace(expected,'');
  if(got!==wanted||!markers.length||rest.slice(0,markers[0].index).trim()||markers.some((m,i)=>!rest.slice(m.index+m[0].length,markers[i+1]?.index??rest.length).trim()))return text;
  // Add only whitespace and keep list prefixes and wording intact.
  for(const m of [...markers].reverse()){
    const i=start+m.index;
    if(i>0&&!/\n[\t ]*$/.test(text.slice(0,i)))text=text.slice(0,i)+'\n'+text.slice(i);
  }
  return text;
}

// VIP response formatting only. Never infer an option from prose or position.
export function vipReviewParts(item) {
  const text=String(item?.explanation??''), options=item?.options, key=item?.answer;
  if(!Array.isArray(options)||options.length!==4||!Number.isInteger(key)||key<0||key>3)return null;
  const correct='ABCD'[key];
  const norm=s=>String(s).normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/[.:;\s]+$/,'').trim().toLowerCase();
  const headings=[...text.matchAll(/\b(?:Why\s+(?:the\s+)?(?:other\s+)?(?:answers|options|choices)\s+are\s+(?:wrong|incorrect)|Explanation\s+of\s+(?:the\s+)?(?:wrong|incorrect)\s+(?:answers|options|choices))\s*:?\s*(?=(?:\*\s+Incorrect\s+Answer\s*:\s*)?[A-D](?:[.)]\s|\s+is\s+wrong\s*:))/gi)];
  const list=/(?<!\S)\*\s+Incorrect\s+Answer\s*:\s*[A-D][.)]\s+/i.exec(text);
  if(headings.length>1)return null;
  function entries(s,rx,want){
    const marks=[...s.matchAll(rx)], keys=marks.map(m=>m[1].toUpperCase());
    if(!marks.length||keys.slice().sort().join('')!==want||s.slice(0,marks[0].index).trim())return null;
    const parts=marks.map((m,i)=>s.slice(m.index+m[0].length,marks[i+1]?.index??s.length).trim());
    if(parts.some(s=>!s))return null;
    return Object.fromEntries(keys.map((k,i)=>[k,parts[i]]));
  }
  if(headings.length||list){
    const stop=headings[0]?.index??list.index;
    const start=stop+(headings[0]?.[0].length??0);
    const marker=headings.length?/(?<!\S)(?:\*\s+Incorrect\s+Answer\s*:\s*)?([A-D])(?:[.)]\s+|\s+is\s+wrong\s*:\s*)/g:/(?<!\S)\*\s+Incorrect\s+Answer\s*:\s*([A-D])[.)]\s+/gi;
    const parts=entries(text.slice(start),marker,'ABCD'.replace(correct,''));
    const open=/^\s*Correct\s+Answer\s*:?\s+([A-D])[.)]\s+/i.exec(text);
    if(!parts||!open||open[1].toUpperCase()!==correct||open[0].length>=stop)return null;
    let rationale=text.slice(open[0].length,stop).trim();
    const duplicate=/^([\s\S]+?)\s+(?:Explanation(?:\s+of\s+the\s+Correct\s+Answer)?|Rationale)\s*:?\s+/i.exec(rationale);
    if(duplicate&&norm(duplicate[1])===norm(options[key])&&rationale.slice(duplicate[0].length).trim())rationale=rationale.slice(duplicate[0].length).trim();
    if(!rationale)return null;
    parts[correct]=rationale;
    return 'ABCD'.split('').map(k=>parts[k]);
  }
  // An alternate import shape uses four separately and explicitly labeled rationales.
  const top=/^\s*Correct\s+Answer\s*:\s*([A-D])\b\s*(?:Explanations?\s*:\s*)?(?:[*•]\s*)?(?:\r?\n\s*)+(?=Rationale\s+for\b)/i.exec(text);
  if(!top||top[1].toUpperCase()!==correct)return null;
  const parts=entries(text.slice(top[0].length),/(?:(?<!\S)[*•][\t ]*(?:\r?\n[\t ]*)+|^|(?<=\n))[\t ]*Rationale\s+for\s+([A-D])\s*:\s*/gi,'ABCD');
  return parts?'ABCD'.split('').map(k=>parts[k]):null;
}
export function vipReviewHtml(item,esc){
  const parts=vipReviewParts(item), key=item?.answer;
  if(!parts){
    const option=item?.options?.[key];
    return (option!=null?'<div class="qex ok"><b>Correct answer: '+('ABCD'[key]??'')+'.</b> '+esc(option)+'</div>':'')+(item?.explanation?'<div class="qex vip-explanation">'+esc(vipExplanationLines(item))+'</div>':'');
  }
  return parts.map((text,i)=>'<div class="qex vip-explanation'+(i===key?' ok':'')+'"><b>'+'ABCD'[i]+(i===key?' (correct answer)':'')+'.</b> '+esc(text)+'</div>').join('');
}

export function makeVIP({$,L,esc,quizTeachingHtml,subHidden,adminMode,db,doc,runTransaction,render,getDocFromServer,setDoc,arrayUnion,me,isAdmin,sections,defaultSubs,setSubs}){
const style=document.createElement('style');style.textContent=`
.row[data-vip-quiz]{background:#167455;border-color:#167455;color:#fff}
.row[data-vip-quiz] .cnt{color:#fff}
#vip-builder{max-width:460px} #vip-builder label{display:block;font-weight:650;margin:16px 0 5px}
#vip-builder select,#vip-builder input{width:100%;min-height:44px;padding:8px;border:1px solid #cbd9df;border-radius:8px;background:#fff;color:#172d3b;font:inherit;box-sizing:border-box}
#vip-builder .go:disabled{background:#dae5e6;color:#586b73;cursor:default}
#vip-run fieldset{border:0;padding:0;min-width:0;margin:12px 0} #vip-run legend{font-weight:700;font-size:1.05rem;margin-bottom:12px;line-height:1.45}
#vip-run .eo-topline{display:flex;justify-content:space-between;align-items:center;gap:12px;font-weight:700}
#vip-run #vip-clock{font-variant-numeric:tabular-nums;background:#e3f3ef;color:#14554d;border-radius:20px;padding:5px 12px}
#vip-run .eo-navigation{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
#vip-run .eo-jump,#vip-run .eo-secondary{min-height:44px;border:1px solid #cbd9df;border-radius:8px;background:white;color:#172d3b;cursor:pointer;font:inherit;padding:6px 11px}
#vip-run .eo-jump{min-width:44px;font-size:.9rem} #vip-run .eo-jump.answered{background:#e1f1ed}
#vip-run .eo-jump[aria-current]{border-color:#168478;box-shadow:inset 0 0 0 1px #168478}
#vip-run .eo-jump.marked,#vip-run #vip-mark[aria-pressed=true]{background:#fff0d1;border-color:#d4912e}
#vip-run .eo-next-row{display:grid;gap:8px} #vip-run .eo-next-row .go{margin:0} #vip-run .eo-next-row .go:disabled{background:#dae5e6;color:#586b73}
#vip-run .eo-finish-area{margin:28px 0 20px;padding-top:16px;border-top:1px solid var(--line)}
#vip-run .eo-finish-title{margin:0 0 8px;font-size:.9rem;font-weight:700;color:var(--mut)}
#vip-run .eo-finish-area .go{width:100%;margin:0}
.vip-explanation{white-space:pre-wrap}
#vip-import-paste{margin:14px 0 4px} #vip-import-paste label{display:block;font-weight:650;margin:10px 0}
#vip-import-paste textarea{display:block;width:100%;padding:8px;border-radius:6px;border:1px solid #cbd9df}`;document.head.append(style);
/* The private VIP bank does not share the standard MCQ pool or the standard quiz list. Finished VIP runs record only the answered question IDs in the owner's own profile doc (bookmarks.a_vipquiz, the same verified per-user write shape as Library marks) and feed the "Not answered before" option. IDs are content hashes: no titles or question text are stored. */
var VIP_MODULES=['Module 1','Module 2'], VIP_RUN=null, VIP_ANSWERED=null, VIP_VIEW=0, VIP_STORE='a_vipquiz';
function vipKey(it){
  var s=it.sub+'|'+it.body,h=0;
  for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))>>>0;}
  return it.sub+'#'+h.toString(36);
}
async function vipAnswered(){
  var u=me(); if(!u||!vipIsAdmin())throw Error('Admin sign-in required.');
  var snap=await getDocFromServer(doc(db,'profiles',u.uid)), set=Object.create(null);
  var ids=snap.data()?.bookmarks?.[VIP_STORE];
  if(Array.isArray(ids))ids.forEach(k=>{if(typeof k==='string')set[k]=true;});
  return set;
}
function vipPool(scope,filter){
  var pool=vipBank(scope);
  if(filter==='unanswered'&&VIP_ANSWERED)pool=pool.filter(it=>!VIP_ANSWERED[vipKey(it)]);
  return pool;
}
function vipMinutes(n){
  var s=n*90,m=Math.floor(s/60),r=s%60;
  return r?m+' min '+r+' sec':m+(m===1?' minute':' minutes');
}
function vipIsAdmin(){ return !!(isAdmin()); }
function vipSection(){ return vipIsAdmin() ? sections().find(s=>s.id==='vipmcq') : null; }
function vipCounts(items){return VIP_MODULES.map(n=>items.filter(it=>it.sub===n).length);}
function vipBank(scope){
  var s=vipSection();
  return (s?s.items||[]:[]).filter(it=>VIP_MODULES.includes(it.sub) && (scope==='both'||scope===it.sub) && !subHidden('vipmcq',it.sub) && Array.isArray(it.options) && it.options.length===4 && Number.isInteger(it.answer) && it.answer>=0 && it.answer<4);
}
function vipParseBatch(text){
  if(new TextEncoder().encode(text).length>700000)throw Error('The file is too large.');
  var batch=JSON.parse(text);
  if(!batch||batch.version!==1||!Array.isArray(batch.items)||!batch.items.length||batch.items.length>500)throw Error('Choose a valid VIP bank file.');
  var names=new Set(), str=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max;
  var items=batch.items.map(it=>{
    if(!it||!VIP_MODULES.includes(it.sub)||!str(it.title,250)||!str(it.body,16000)||!Array.isArray(it.options)||it.options.length!==4||it.options.some(x=>!str(x,4000))||!Number.isInteger(it.answer)||it.answer<0||it.answer>3||!str(it.explanation,16000)||!str(it.teaching,8000)||!it.teaching.startsWith('Source: '))throw Error('The file contains an invalid VIP question.');
    var key=it.sub+'\0'+it.title;if(names.has(key))throw Error('The file contains a duplicate title in a module.');names.add(key);
    var {title,sub,body,options,answer,explanation,teaching}=it;
    return {title,sub,body,options,answer,explanation,teaching};
  });
  if(vipCounts(items).some(n=>n===0))throw Error('The file must contain questions in both modules.');
  return items;
}
function vipPanel(title, html){
  if(!vipSection())return;
  $('ivback').onclick=null;$('ivtitle').textContent=title;
  $('ivbody').style.maxWidth='';$('ivbody').innerHTML=html;
  $('itemview').style.display='block';$('itemview').scrollTop=0;
}
function vipImportPanel(){
  var sec=vipSection();if(!sec||!adminMode())return;
  vipPanel('Import VIP questions','<p>Import a reviewed JSON bank into the empty private VIP section. This does not change MCQ or Online Exam.</p><label>VIP bank file <input type="file" id="vip-file" accept=".json,application/json"></label><details id="vip-import-paste"><summary>Paste two parts instead</summary><p>Paste part 1 and part 2 in order, then check the counts before publishing.</p><label>Part 1 <textarea id="vip-paste-first" rows="3" autocapitalize="off" spellcheck="false"></textarea></label><label>Part 2 <textarea id="vip-paste-second" rows="3" autocapitalize="off" spellcheck="false"></textarea></label><button type="button" class="go" id="vip-paste-check">Check pasted bank</button></details><p role="status" id="vip-import-status"></p><button type="button" class="go" id="vip-save" disabled>Publish to VIP only</button>');
  var f=$('vip-file'), b=$('vip-save'), msg=$('vip-import-status'), items=null;
  var first=$('vip-paste-first'), second=$('vip-paste-second'), check=$('vip-paste-check'), fileGeneration=0;
  function inspect(parsed){items=parsed;var counts=vipCounts(items);msg.textContent='Ready: Module 1: '+counts[0]+'; Module 2: '+counts[1]+'; total: '+items.length+'.';b.disabled=false;}
  function reset(){fileGeneration++;items=null;b.disabled=true;msg.textContent='';}
  [first,second].forEach(el=>el.addEventListener('input',()=>{if(el.disabled)return;f.value='';reset();}));
  check.addEventListener('click',()=>{
    if(!adminMode()||first.disabled)return;
    f.value='';reset();
    try{if(!first.value||!second.value)throw Error('Paste both parts of the same bank.');inspect(vipParseBatch(first.value+second.value));}
    catch(e){msg.textContent='Could not prepare the VIP bank: '+e.message;}
  });
  f.addEventListener('change',async()=>{
    var file=f.files[0];reset();var generation=fileGeneration;first.value='';second.value='';
    if(!file)return;
    try{
      if(file.size>700000)throw Error('The file is too large.');
      var parsed=vipParseBatch(await file.text());
      if(f.files[0]!==file||generation!==fileGeneration)return;
      inspect(parsed);
    }catch(e){if(f.files[0]===file&&generation===fileGeneration)msg.textContent='Could not prepare the VIP bank: '+e.message;}
  });
  b.addEventListener('click',async()=>{
    if(!adminMode()||!items||b.disabled||vipSection()!==sec)return;
    b.disabled=true;f.disabled=true;first.disabled=true;second.disabled=true;check.disabled=true;msg.textContent='Publishing to VIP…';
    try{
      var batch=items, ref=doc(db,'site','vipmcq');
      var subs=await runTransaction(db,async tx=>{
        var snap=await tx.get(ref), current=snap.exists()?snap.data():{};
        if(current.items!==undefined&&(!Array.isArray(current.items)||current.items.length))throw Error('VIP already contains questions. No changes were made.');
        var def=current.subs||JSON.parse(JSON.stringify(defaultSubs()));
        if(def.title!=='Module 1')throw Error('The VIP module layout changed. No changes were made.');
        var extra=Array.isArray(def.extra)?def.extra:[];
        var next={...def,extra:extra.includes('Module 2')?extra:extra.concat('Module 2')};
        tx.set(ref,{items:batch,subs:next},{merge:true});return next;
      });
      if(!vipIsAdmin()||vipSection()!==sec)return;
      sec.items=batch;setSubs(subs);first.value='';second.value='';f.value='';$('vip-import-paste').open=false;render();
      var counts=vipCounts(batch);msg.textContent='Published to VIP only. Module 1: '+counts[0]+'; Module 2: '+counts[1]+'; total: '+batch.length+'.';
    }catch(e){msg.textContent='Could not confirm publication. Check the VIP counts before retrying. '+e.message;f.disabled=false;first.disabled=false;second.disabled=false;check.disabled=false;}
  });
}
async function vipQuiz(){
  if(!vipSection())return;vipQuit();
  var version=++VIP_VIEW;VIP_ANSWERED=null;
  var choices=VIP_MODULES.concat('both').map(v=>'<option value="'+v+'"'+(v==='both'?' selected':'')+'>'+ (v==='both'?'Both modules':v)+'</option>').join('');
  vipPanel('VIP Quiz','<div id="vip-builder"><p>Build a timed quiz from the private VIP modules. You get 1.5 minutes per question.</p><label for="vip-scope">Question bank</label><select id="vip-scope">'+choices+'</select><label for="vip-filter">Questions</label><select id="vip-filter"><option value="all" selected>All questions</option><option value="unanswered">Not answered before</option></select><label for="vip-count">Number of questions</label><input id="vip-count" type="number" min="1" step="1" value="10" inputmode="numeric"><p role="status" id="vip-available">Loading your VIP history…</p><button type="button" class="go" id="vip-start" disabled>Start VIP quiz</button></div>');
  var histErr=false, history;
  try{history=await vipAnswered();}catch(e){histErr=true;}
  if(version!==VIP_VIEW||!vipSection())return;
  VIP_ANSWERED=history||null;
  var scope=$('vip-scope'),filter=$('vip-filter'),count=$('vip-count'),start=$('vip-start');
  if(!scope||!filter||!count||!start)return;
  var update=()=>{
    var all=vipBank(scope.value).length,pool=vipPool(scope.value,filter.value);
    var n=count.valueAsNumber, valid=Number.isInteger(n)&&n>=1&&n<=pool.length;
    count.max=pool.length;
    var txt='';
    if(filter.value==='unanswered'){
      if(histErr){$('vip-available').textContent='VIP history could not be loaded. Reopen VIP Quiz to retry, or choose All questions.';start.disabled=true;return;}
      txt=pool.length+' of '+all+' questions not answered before. ';
      if(!pool.length)txt+='You have answered every question in this bank. Switch to All questions to practice again. ';
    }else txt=all+' questions available. ';
    if(pool.length){
      if(valid)txt+=n+(n===1?' question':' questions')+' · '+vipMinutes(n)+'. The quiz submits at the end of the block.';
      else txt+='Choose between 1 and '+pool.length+(pool.length===1?' question.':' questions.');
    }
    $('vip-available').textContent=txt;
    start.disabled=!valid;
  };
  scope.addEventListener('change',update);filter.addEventListener('change',update);count.addEventListener('input',update);update();
  start.addEventListener('click',()=>{
    var pool=vipPool(scope.value,filter.value), n=count.valueAsNumber;
    if(!Number.isInteger(n)||n<1||n>pool.length||(filter.value==='unanswered'&&histErr))return;
    for(var i=pool.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    VIP_RUN={qs:pool.slice(0,n),picks:Array(n).fill(-1),marks:Array(n).fill(false),i:0,deadline:Date.now()+n*90000,timer:null};
    vipQuestion();
  });
}
function vipQuit(){if(VIP_RUN?.timer)clearInterval(VIP_RUN.timer);VIP_RUN=null;}
function vipQuestion(){
  var r=VIP_RUN;if(!r||!vipSection())return;
  clearInterval(r.timer);var q=r.qs[r.i], pick=r.picks[r.i], n=r.qs.length;
  var nav=r.qs.map((_,i)=>'<button type="button" class="eo-jump'+(r.picks[i]>=0?' answered':'')+(r.marks[i]?' marked':'')+'" data-vip-jump="'+i+'" aria-label="Question '+(i+1)+(r.picks[i]>=0?', answered':', unanswered')+(r.marks[i]?', marked':'')+'"'+(r.i===i?' aria-current="step"':'')+'>'+(i+1)+(r.marks[i]?'<span aria-hidden="true"> ⚑</span>':'')+'</button>').join('');
  var opts=q.options.map((o,i)=>'<label class="qopt'+(i===pick?' sel':'')+'"><input type="radio" name="vip-answer" value="'+i+'"'+(i===pick?' checked':'')+'><span><b>'+L[i]+'.</b> '+esc(o)+'</span></label>').join('');
  vipPanel('VIP Quiz','<div id="vip-run"><div class="eo-topline"><span>Question '+(r.i+1)+' of '+n+'</span><span id="vip-clock" role="timer" aria-label="Time remaining"></span></div><div class="eo-navigation" role="group" aria-label="Go to question">'+nav+'</div><button type="button" class="eo-secondary" id="vip-mark" aria-pressed="'+r.marks[r.i]+'">'+(r.marks[r.i]?'Unmark':'Mark')+'</button><fieldset><legend tabindex="-1">'+esc(q.body)+'</legend>'+opts+'</fieldset><div class="eo-next-row">'+(r.i<n-1?'<button type="button" class="go" id="vip-next"'+(pick<0?' disabled':'')+'>Next</button>':'')+'</div><p>Only the questions you answer are remembered privately on your account, so &ldquo;Not answered before&rdquo; can skip them. Scores and run details are not saved.</p><div class="eo-finish-area" role="group" aria-labelledby="vip-finish-title"><p id="vip-finish-title" class="eo-finish-title">End this quiz</p><button type="button" class="go" id="vip-finish">Finish and review</button></div><button type="button" class="qzdel" id="vip-quit">Quit quiz</button></div>');
  var tick=()=>{if(VIP_RUN!==r)return;if(!vipSection()||!$('vip-clock')){vipQuit();return;}var left=Math.ceil((r.deadline-Date.now())/1000);if(left<=0){vipResult();return;}$('vip-clock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');};
  var live=()=>{if(VIP_RUN!==r)return false;if(Date.now()>=r.deadline){tick();return false;}return true;};
  $('ivbody').querySelectorAll('[name="vip-answer"]').forEach(el=>el.addEventListener('change',()=>{if(!live())return;r.picks[r.i]=+el.value;el.closest('fieldset').querySelectorAll('.qopt').forEach(x=>x.classList.toggle('sel',x.contains(el)));if($('vip-next'))$('vip-next').disabled=false;var btn=$('ivbody').querySelector('[aria-current=step]');btn.classList.add('answered');btn.setAttribute('aria-label','Question '+(r.i+1)+', answered'+(r.marks[r.i]?', marked':''));}));
  $('ivbody').querySelectorAll('[data-vip-jump]').forEach(el=>el.addEventListener('click',()=>{if(live()){r.i=+el.dataset.vipJump;vipQuestion();}}));
  $('vip-mark').addEventListener('click',()=>{if(live()){r.marks[r.i]=!r.marks[r.i];vipQuestion();$('vip-mark')?.focus({preventScroll:true});}});
  $('vip-next')?.addEventListener('click',()=>{if(live()&&r.picks[r.i]>=0){r.i++;vipQuestion();}});
  $('vip-finish').addEventListener('click',()=>{if(live()&&window.confirm('Finish this VIP quiz and review the answers?'))vipResult();});
  $('vip-quit').addEventListener('click',()=>{if(live()&&window.confirm('Quit this VIP quiz?'))vipQuiz();});
  $('ivbody').querySelector('legend').focus({preventScroll:true});r.timer=setInterval(tick,200);tick();
}
async function vipResult(){
  var r=VIP_RUN;if(!r||!vipSection())return;vipQuit();
  var score=r.qs.filter((q,i)=>r.picks[i]===q.answer).length;
  var answered=r.qs.filter((q,i)=>r.picks[i]>=0).map(vipKey);
  var saveErr='';
  if(answered.length)try{
    var u=me&&me();if(!u)throw Error('not signed in');
    await setDoc(doc(db,'profiles',u.uid),{bookmarks:{[VIP_STORE]:arrayUnion(...new Set(answered))}},{merge:true});
  }catch(e){saveErr='The answered-question IDs could not be saved. These questions may still appear under "Not answered before".';}
  if(!$('vip-clock')||$('itemview').style.display==='none'||!vipSection())return;
  vipPanel('VIP Quiz result','<div class="qzscore">Score: '+score+' / '+r.qs.length+'</div>'+(saveErr?'<div class="amsg">'+esc(saveErr)+'</div>':'')+'<button type="button" class="go" id="vip-again">Build another VIP quiz</button>'+r.qs.map((q,i)=>'<div class="qcard"><div class="qnum">Question '+(i+1)+' · '+esc(q.sub)+'</div><p class="qstem">'+esc(q.body)+'</p>'+q.options.map((o,j)=>'<p class="qopt'+(j===q.answer?' ok':j===r.picks[i]?' no':'')+'"><b>'+L[j]+'.</b> '+esc(o)+'</p>').join('')+'<div class="qres" style="display:block"><div class="qverdict '+(r.picks[i]===q.answer?'ok':'no')+'">'+(r.picks[i]===q.answer?'Correct.':r.picks[i]<0?'No answer.':'Not correct.')+'</div>'+vipReviewHtml(q,esc)+quizTeachingHtml(q.teaching,q.body)+'</div></div>').join(''));
  $('vip-again').addEventListener('click',vipQuiz);
}

return {isAdmin:vipIsAdmin, active:()=>!!VIP_RUN, quit:vipQuit, quiz:vipQuiz, importPanel:vipImportPanel, quizAnswered:vipAnswered, isLegacyModule:name=>VIP_MODULES.includes(name), quizInventory:()=>VIP_MODULES.flatMap(name=>vipBank(name)).map(q=>({k:vipKey(q),stem:q.body,options:q.options,answer:q.answer,why:'',wrong:{},teaching:q.teaching||'',more:'',image:'',sub:q.sub,vipLegacy:q}))};
  }
