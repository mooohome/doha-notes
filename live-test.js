const COPY={temporarily_unavailable:'Live Test is unavailable right now. Try again in a moment.',not_ready:'Live Test is not set up yet.',identity_unavailable:'Could not verify your sign-in. Try again.',membership_unavailable:'Could not check your site membership. Try again.',site_access_required:'Could not verify this site session. Refresh the page and sign in if needed.',site_check_required:'Could not verify this browser. Reload the site and try again.',sign_in_required:'Sign in again to open Live Test.',verify_email:'Verify your email address first.',not_open:'Live Test is not open now.',incorrect_password:'That password did not match.',try_later:'Too many tries. Wait 10 minutes before trying again.',changed_reload:'Live Test changed. Reopen it to see the current state.',reload_delete:'Refresh this page before using Delete.',add_password_first:'Set this exam’s password before opening it.',test_missing:'This Live Test is no longer available.',exam_title:'Enter an exam name of 1–80 characters.',exam_title_taken:'That name is already in use. Choose another.',exam_limit:'You can have up to 20 named exams. Delete an unused exam to add another.',start_required:'Start this Live Test first.',already_submitted:'You already submitted this Live Test.',invalid_questions:'Fill in a question, four different choices and the correct answer for each item.',stop_to_edit:'Stop the current Live Test before changing its questions or password.',password_length:'Use a password with at least 8 characters (maximum 128).',add_questions_first:'Save at least one question before opening Live Test.',too_many_words:'This test is too large. Shorten the questions or explanations.',section_not_empty:'The site section has existing items or metadata. Nothing on the site was removed. Check the section before deleting it.',section_remove_failed:'The test is closed, but its shortcut still needs to be removed. Try Finish removing the section.'};
const A=['A','B','C','D'];
const empty=()=>({stem:'',choices:['','','',''],answer:-1,explanation:''});
function node(tag,text='',attrs={}){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  for(const [k,v] of Object.entries(attrs))if(v!==undefined)el.setAttribute(k,v);
  return el;
}
function button(text,run,cls='eo-secondary'){
  const b=node('button',text,{type:'button',class:cls});
  b.addEventListener('click',run);return b;
}
function label(text,input){const l=node('label','',{class:'lt-label'});l.append(node('span',text),input);return l;}
const cloned = arr=>arr.map(q=>({...q,choices:q.choices.slice()}));
export function planLiveTileRemoval(data,id){
  const fail=()=>{throw Object.assign(new Error(),{code:'section_not_empty'});};
  if(!Array.isArray(data?.sections)||data.sections.some(s=>!s||typeof s.id!=='string'))fail();
  const hits=data.sections.filter(s=>s.id===id);
  if(hits.length>1||hits.some(s=>!Array.isArray(s.items)||s.items.length||Object.keys(s).some(k=>!['id','title','items','order'].includes(k))||(Object.hasOwn(s,'order')&&!Number.isFinite(s.order))))fail();
  const patch={sections:data.sections.filter(s=>s.id!==id),liveTestRemoved:true};
  if(data.hiddenSecs!==undefined){if(!Array.isArray(data.hiddenSecs))fail();patch.hiddenSecs=data.hiddenSecs.filter(k=>k!==id);}
  for(const k of ['subs','renames','hiddenSubs'])if(data[k]!==undefined){
    if(!data[k]||typeof data[k]!=='object'||Array.isArray(data[k]))fail();
    if(Object.hasOwn(data[k],id)){patch[k]={...data[k]};delete patch[k][id];}
  }
  return patch;
}
export function makeLiveTest({endpoint,user,appProof=async()=>null,showPanel,deleted=()=>{},preflightRemove=async()=>{},removeTile=async()=>{},call}) {
  let active=null;
  function cancel(){if(active){active.cancelled=true; active.abort.abort(); clearTimeout(active.timer); active=null;}}
  async function api(path,data,run) {
    let result;
    const payload=run.exam?{...data,exam:run.exam}:data;
    if(call)result=await call(path,payload,run.abort.signal);
    else {
      if(!endpoint)throw Object.assign(new Error(),{code:'not_ready'});
      const u=user();
      if(!u||u.uid!==run.uid)throw Object.assign(new Error(),{code:'sign_in_required'});
      let proof;
      try{proof=await appProof();}catch{}
      if(!proof)throw Object.assign(new Error(),{code:'site_check_required'});
      const token=await u.getIdToken();
      if(run.cancelled||u.uid!==user()?.uid)throw Object.assign(new Error(),{code:'changed_reload'});
      const res=await fetch(endpoint+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,'X-Firebase-AppCheck':proof},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error',signal:run.abort.signal});
      result=await res.json();
    }
    if(run.cancelled||run.uid!==user()?.uid)throw Object.assign(new Error(),{code:'changed_reload'});
    if(!result.ok)throw Object.assign(new Error(),{code:result.error,remainingMs:result.remainingMs});
    return result;
  }
  function fresh(title){cancel(); const mount=node('div','',{class:'lt-panel'});showPanel(title,mount,cancel); const run={mount,uid:user()?.uid,abort:new AbortController(),timer:0};active=run;return run;}
  function pane(run,title){const card=node('section','',{class:'eo-card lt-card'});card.append(node('h2',title));run.mount.replaceChildren(card);return card;}
  function status(card,text='',bad=false){const st=node('p',text,{class:bad?'lt-error':'lt-status',role:bad?'alert':'status'});card.append(st);return st;}
  function message(err){return COPY[err.code]||COPY.temporarily_unavailable;}
  function placeExamName(run,card){if(run.title&&run.title!=='Live Test')card.append(node('p',run.title,{class:'lt-status'}));}
  async function member() {
    const run=fresh('Live Test');
    const card=pane(run,'Live Test');status(card,'Checking available exams…');
    try {
      const list=await api('/catalog',{},run);
      if(list.sectionDeleted){deleted();status(pane(run,'Live Test'),'This section was removed.');return;}
      if(list.exams.length===1){await enterExam(run,list.exams[0]);return;}
      const options=pane(run,'Choose an exam');
      if(!list.exams.length){status(options,'No Live Test is open right now.');options.append(button('Check again',member));return;}
      status(options,'Pick the exam you want to enter. Each exam has its own password.');
      for(const e of list.exams)options.append(button(e.title+(e.state==='paused'?' (paused)':''),()=>enterExam(run,e),'eo-secondary lt-exam-pick'));
    }catch(err){if(!run.cancelled){const card=pane(run,'Live Test');status(card,message(err),true);card.append(button('Try again',member));}}
  }
  async function enterExam(run,exam) {
    if(run.cancelled||run.selecting)return;
    run.selecting=true;run.exam=exam.id;run.title=exam.title;
    const card=pane(run,exam.title);status(card,'Checking test status…');
    try{const state=await api('/status',{},run);if(state.state==='deleted')deleted();showMember(run,state);}
    catch(err){if(!run.cancelled){const c=pane(run,exam.title);status(c,message(err),true);c.append(button('Back to exams',member));}}
    finally{run.selecting=false;}
  }
  function showMember(run,s){
    run.round=s.round;
    if(s.done){const card=pane(run,run.title||'Live Test');status(card,'You already submitted this test.');card.append(button('Back to exams',member));return;}
    if(s.started&&(s.state==='open'||s.state==='paused')){countdown(run,s.remainingMs);return;}
    const card=pane(run,run.title||'Live Test');
    if(s.state!=='open'){status(card,s.state==='paused'?'This test is paused for new attempts.':s.state==='deleted'?'Live Test was removed.':'This test is not open yet.');card.append(button('Back to exams',member));return;}
    status(card,'After you enter, you can start immediately or wait up to one minute. Answers and explanations appear after Submit.');
    const form=node('form');const pw=node('input','',{type:'password',id:'lt-member-code',autocomplete:'off',maxlength:'128'});
    if(s.passwordRequired){pw.required=true;form.append(label('Live Test password',pw));}
    const go=node('button','Start Live Test',{type:'submit',class:'eo-primary'});form.append(go);card.append(form);
    const notice=status(card);
    card.append(button('Back to exams',member));
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();if(go.disabled)return;
      const entered=s.passwordRequired?pw.value:'';
      pw.value='';go.disabled=true;notice.textContent='Checking…';
      try {const started=await api('/start',{round:run.round,password:entered,entryMode:'choice'},run);if(started.done){showMember(run,{done:true});return;}countdown(run,started.remainingMs);}
      catch(err){if(!run.cancelled){notice.textContent=message(err);go.disabled=false;if(s.passwordRequired)pw.focus();}}
    });
  }
  function countdown(run,left){
    clearTimeout(run.timer); if(run.cancelled)return;
    if(!(left>0)){void questions(run);return;}
    const card=pane(run,'Get ready');placeExamName(run,card);const count=node('p','',{class:'lt-timer',role:'timer','aria-label':'Time until Live Test begins'});
    card.append(count,node('p','Start now, or wait for the first question to open automatically. Keep this page open.'));
    const notice=status(card);
    let opened=false;
    const open=()=>{if(opened||run.cancelled)return;opened=true;clearTimeout(run.timer);void questions(run);};
    const start=button('Start now',async()=>{
      start.disabled=true;notice.textContent='Starting…';
      try{await api('/begin',{round:run.round},run);open();}
      catch(err){if(!opened&&!run.cancelled){notice.textContent=message(err);start.disabled=false;}}
    },'eo-primary');
    card.insertBefore(start,notice);
    const end=performance.now()+left;
    function tick(){const remaining=end-performance.now();if(run.cancelled)return;
      if(remaining<=0){open();return;}
      count.textContent=`${Math.min(60,Math.ceil(remaining/1000))} seconds`;run.timer=setTimeout(tick,Math.min(remaining,200));
    }
    tick();
  }
  async function questions(run){
    if(run.cancelled)return;
    const card=pane(run,'Live Test');status(card,'Opening your questions…');
    try {const r=await api('/questions',{round:run.round},run);run.list=r.questions;run.picks=new Array(r.questions.length).fill(-1);run.i=0;quiz(run);}
    catch(err){if(!run.cancelled){if(err.code==='countdown'){countdown(run,err.remainingMs);return;}const c=pane(run,'Live Test');status(c,message(err),true);c.append(button('Check test status',member));}}
  }
  function quiz(run){
    const q=run.list[run.i];
    const card=pane(run,`Question ${run.i+1} of ${run.list.length}`);placeExamName(run,card);
    card.append(node('p',q.stem,{class:'lt-stem'}));
    const answers=node('fieldset','',{class:'lt-answers'});answers.append(node('legend','Choose one answer'));
    q.choices.forEach((text,i)=>{
      const choice=node('input','',{type:'radio',name:'lt-choice',value:i});choice.checked=run.picks[run.i]===i;
      choice.addEventListener('change',()=>{run.picks[run.i]=i;});
      const l=node('label','',{class:'lt-choice'});l.append(choice,node('span',`${A[i]}. ${text}`));answers.append(l);
    });card.append(answers);
    const nav=node('div','',{class:'lt-actions'});
    const previous=button('Previous',()=>{run.i--;quiz(run);});previous.disabled=run.i===0;nav.append(previous);
    if(run.i<run.list.length-1)nav.append(button('Next',()=>{run.i++;quiz(run);},'eo-primary'));
    else nav.append(button('Submit',()=>confirmSubmit(run),'eo-primary'));
    card.append(nav);
  }
  function confirmSubmit(run){
    const unanswered=run.picks.filter(i=>i<0).length;
    const card=pane(run,'Submit Live Test?');
    status(card,unanswered?`${unanswered} ${unanswered===1?'question is':'questions are'} unanswered. Answers cannot be changed after you submit.`:'Answers cannot be changed after you submit.');
    const nav=node('div','',{class:'lt-actions'}); const recent=button('Keep working',()=>quiz(run));
    const submit=button('Submit answers',async()=>{
      submit.disabled=recent.disabled=true;notice.textContent='Submitting…';
      try {review(run,await api('/submit',{round:run.round,picks:run.picks},run));}
      catch(err){if(!run.cancelled){notice.textContent=message(err);submit.disabled=recent.disabled=false;}}
    },'eo-primary'); nav.append(recent,submit);card.append(nav);const notice=status(card);
  }
  function review(run,result){
    const card=pane(run,`Result: ${result.score} / ${result.total}`);placeExamName(run,card);
    status(card,'Review your answers below.');
    result.questions.forEach((q,i)=>{
      const section=node('section','',{class:'lt-review'});
      section.append(node('h3',`${i+1}. ${q.stem}`));
      q.choices.forEach((choice,j)=>{
        const cls=j===q.answer?'lt-correct':result.picks[i]===j?'lt-error':'';
        section.append(node('p',`${A[j]}. ${choice}${j===q.answer?' (Correct answer)':''}${result.picks[i]===j?' (Your choice)':''}`,{class:cls}));
      });
      if(result.picks[i]<0)section.append(node('p','Not answered.'));
      if(q.explanation)section.append(node('p',q.explanation));card.append(section);
    });
  }
  const stateName={draft:'Draft',open:'Open',paused:'Paused',stopped:'Stopped'};
  async function admin(initialAction='manage',note=''){
    const run=fresh('Manage Live Test');const card=pane(run,'Manage Live Test');status(card,'Loading exams…');
    try{
      const list=await api('/admin',{action:'catalog'},run);
      run.revision=list.revision;
      if(list.sectionDeleted){deletedPane(run);return;}
      if(initialAction==='delete-section'){confirmBulk(run,true,list.exams.length);return;}
      const direct=['pause','stop'].includes(initialAction);
      const view=pane(run,direct?(initialAction==='stop'?'Choose an exam to stop':'Choose an exam to pause or resume'):'Manage Live Test');
      if(note)status(view,note);
      const entries=direct?list.exams.filter(e=>e.state==='open'||e.state==='paused'):list.exams;
      if(!entries.length)status(view,direct?'There are no open or paused exams.':'No exams yet. Add one to get started.');
      else status(view,direct?'Only the selected exam will change.':'Open an exam to edit it or manage its state. Several exams can be open at the same time.');
      for(const e of entries){
        const row=node('section','',{class:'lt-exam-row'});
        row.append(node('h3',e.title),node('p',stateName[e.state]||e.state,{class:'lt-status'}));
        row.append(button(direct?(initialAction==='stop'?'Stop this exam':e.state==='paused'?'Resume this exam':'Pause this exam'):'Manage exam',()=>choose(run,e,direct?initialAction:null), 'eo-secondary'));
        row.lastElementChild.setAttribute('aria-label',(direct?row.lastElementChild.textContent:'Manage')+' '+e.title);view.append(row);
      }
      const actions=node('div','',{class:'lt-actions'});
      if(direct)actions.append(button('Back to exams',()=>admin()));
      else{
        actions.append(button('Add exam',()=>create(run),'eo-primary'));
        if(list.exams.length)actions.append(button('Delete all exams',()=>confirmBulk(run,false,list.exams.length),'eo-secondary lt-error'));
      }
      view.append(actions);
    }catch(err){if(!run.cancelled){const view=pane(run,'Manage Live Test');status(view,message(err),true);view.append(button('Try again',()=>admin(initialAction)));}}
  }
  async function choose(run,exam,action){
    if(run.selecting||run.cancelled)return;
    run.selecting=true;run.exam=exam.id;run.title=exam.title;
    const card=pane(run,exam.title);status(card,'Loading exam…');
    try{run.config=await api('/admin',{action:'read'},run);run.draft=cloned(run.config.questions);if(action)confirmAction(run,action);else control(run);}
    catch(err){if(!run.cancelled){const c=pane(run,exam.title);status(c,message(err),true);c.append(button('Back to exams',()=>admin()));}}
    finally{run.selecting=false;}
  }
  function create(run){
    const card=pane(run,'Add exam');
    status(card,'Give the exam a name. You can add its questions and set its password before opening it.');
    const form=node('form'), title=node('input','',{type:'text',maxlength:'80',required:'',autocomplete:'off'});
    const nav=node('div','',{class:'lt-actions'}), back=button('Cancel',()=>admin()), save=node('button','Create exam',{type:'submit',class:'eo-primary'});
    nav.append(back,save);form.append(label('Exam name',title),nav);card.append(form);const notice=status(card);
    form.addEventListener('submit',async ev=>{ev.preventDefault();if(save.disabled)return;save.disabled=back.disabled=true;notice.textContent='Creating…';
      try{const out=await api('/admin',{action:'create',title:title.value},run);await choose(run,out.exam);}
      catch(err){if(!run.cancelled){notice.textContent=message(err);save.disabled=back.disabled=false;}}});
    title.focus({preventScroll:true});
  }
  function deletedPane(run,note){
    const card=pane(run,'Live Test section removed');status(card,note||'The Live Test exams are closed.');
    if(run.removed)return;
    const finish=button('Finish removing the section',async()=>{
      finish.disabled=true;
      try{await removeTile();run.removed=true;deleted(true);deletedPane(run,'Live Test was removed from the site.');}
      catch(err){if(!run.cancelled)deletedPane(run,COPY.section_remove_failed);}
    });card.append(finish);
  }
  function confirmBulk(run,section,count){
    const name=section?'Delete Live Test section':'Delete all exams';
    const card=pane(run,name+'?');
    status(card,section?'Permanently removes the Live Test section, all its exams, questions, passwords and attempts. This does not affect Online Exam.':`Deletes ${count===1?'the saved exam':`all ${count} exams`}, their questions and passwords, and ends and clears their attempts. The Live Test section stays so you can add new exams.`);
    const nav=node('div','',{class:'lt-actions'}), back=button('Cancel',()=>admin());
    const commit=button(name,async()=>{
      commit.disabled=back.disabled=true;notice.textContent='Working…';
      try{
        if(section)await preflightRemove();
        await api('/admin',{action:section?'delete-section':'delete-all',revision:run.revision,confirm:true},run);
        if(!section){await admin('manage','All Live Test exams were deleted. The section is still on the site.');return;}
        try{await removeTile();run.removed=true;deleted(true);deletedPane(run,'Live Test was removed from the site.');}
        catch(err){if(!run.cancelled)deletedPane(run,COPY.section_remove_failed);}
      }catch(err){if(!run.cancelled){notice.textContent=message(err);commit.disabled=back.disabled=false;}}
    },'eo-secondary lt-error');nav.append(back,commit);card.append(nav);const notice=status(card);
  }
  function control(run,note){
    const card=pane(run,run.title||'Manage Live Test');const {state}=run.config;
    status(card,note||{draft:'Draft. Members cannot start until you open it.',open:'Open for new attempts.',paused:'Paused for new attempts. Started attempts can finish.',stopped:'Stopped. Members cannot start or submit.'}[state]);
    if(state==='deleted'){deletedPane(run);return;}
    const bar=node('div','',{class:'lt-actions'});
    if(['draft','stopped'].includes(state)){
      bar.append(button('Edit questions and password',()=>edit(run)));
      const open=button('Open exam',()=>confirmAction(run,'open'),'eo-primary');
      open.disabled=!run.config.questions.length||(run.exam!=='original'&&!run.config.passwordRequired);bar.append(open);
      if(open.disabled)status(card,run.config.questions.length?'Set a password before opening this exam.':'Add at least one question before opening this exam.');
    }
    if(state==='open')bar.append(button('Pause',()=>confirmAction(run,'pause')));
    if(state==='paused')bar.append(button('Resume',()=>confirmAction(run,'resume')));
    if(state==='open'||state==='paused')bar.append(button('Stop',()=>confirmAction(run,'stop')));
    bar.append(button('Delete this exam',()=>confirmAction(run,'reset-test'),'eo-secondary lt-error'),button('Back to exams',()=>admin()));card.append(bar);
  }
  function edit(run){
    if(!['draft','stopped'].includes(run.config.state)){control(run,COPY.stop_to_edit);return;}
    const form=node('form');const card=pane(run,'Edit Live Test');placeExamName(run,card);
    status(card,'Enter four choices for each question and choose the correct answer. Saving makes a draft; it does not open the test.');card.append(form);
    const ws=node('div');form.append(ws);
    function paint(){ws.replaceChildren();run.draft.forEach((q,i)=>{
      const box=node('fieldset','',{class:'lt-edit-question'});box.append(node('legend',`Question ${i+1}`));
      const stem=node('textarea','',{rows:'3',maxlength:'1800',required:''});stem.value=q.stem;stem.addEventListener('input',()=>q.stem=stem.value);
      box.append(label('Question',stem));
      A.forEach((a,j)=>{const option=node('input','',{maxlength:'350',required:''});option.value=q.choices[j];option.addEventListener('input',()=>q.choices[j]=option.value);box.append(label(`Choice ${a}`,option));});
      const correct=node('select','',{required:''});correct.append(node('option','Select an answer',{value:''}));
      A.forEach((a,j)=>correct.append(node('option',a,{value:j})));correct.value=q.answer<0?'':q.answer;correct.addEventListener('change',()=>q.answer=correct.value===''?-1:Number(correct.value));box.append(label('Correct answer',correct));
      const why=node('textarea','',{rows:'2',maxlength:'2400'});why.value=q.explanation;why.addEventListener('input',()=>q.explanation=why.value);box.append(label('Explanation (optional)',why));
      box.append(button(`Remove question ${i+1}`,()=>{run.draft.splice(i,1);paint();}));ws.append(box);
    });
    add.disabled=run.draft.length>=50;}
    const add=button('Add question',()=>{run.draft.push(empty());paint();ws.lastElementChild?.scrollIntoView({block:'start'});ws.lastElementChild?.querySelector('textarea')?.focus({preventScroll:true});});
    form.append(add);paint();
    const mode=node('select');mode.append(node('option',run.config.passwordRequired?'Keep current password':run.exam==='original'?'No password':'Leave password unset for this draft',{value:'keep'}),node('option','Set a new password',{value:'replace'}));
    if(run.exam==='original'&&run.config.passwordRequired)mode.append(node('option','Remove password',{value:'remove'}));
    form.append(label('Password protection',mode));
    const pw=node('input','',{type:'password',minlength:'8',maxlength:'128',autocomplete:'new-password'});
    const pl=label('New Live Test password (8–128 characters)',pw);pl.hidden=true;form.append(pl);
    mode.addEventListener('change',()=>{pl.hidden=mode.value!=='replace';pw.required=!pl.hidden;if(pl.hidden)pw.value='';});
    const row=node('div','',{class:'lt-actions'}), save=node('button','Save draft',{type:'submit',class:'eo-primary'});
    const back=button('Cancel',()=>{if(window.confirm('Discard changes to this draft?')){run.draft=cloned(run.config.questions);control(run);}});row.append(back,save);form.append(row);
    const notice=status(card);
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();if(save.disabled)return;save.disabled=back.disabled=true;notice.textContent='Saving…';
      const password=mode.value==='replace'?pw.value:undefined;pw.value='';
      try {const updated=await api('/admin',{action:'save',version:run.config.version,questions:run.draft,passwordMode:mode.value,password},run);
        run.config={...updated,questions:cloned(run.draft)};control(run,'Draft saved. It is not open yet.');}
      catch(err){if(!run.cancelled){notice.textContent=message(err);save.disabled=back.disabled=false;}}
    });
  }
  function confirmAction(run,action){
    if(run.config.state==='deleted'){deletedPane(run);return;}
    if(action==='pause'&&run.config.state==='paused')action='resume';
    const titles={open:'Open exam',pause:'Pause exam',resume:'Resume exam',stop:'Stop exam','reset-test':'Delete this exam'};
    if(!titles[action]){control(run);return;}
    const clearing=action==='reset-test';
    const text={open:'Allows verified site members to start '+(run.config.passwordRequired?'with this exam’s password.':'without an exam password.'),pause:'Blocks new attempts. People who already started can finish.',resume:'Lets eligible members start again.',stop:'Ends active attempts and prevents new ones. Your questions and password remain saved.','reset-test':'Deletes only this exam, its questions and password, and ends and clears its attempts. Other Live Test exams and the section stay.'};
    const card=pane(run,`${titles[action]}?`);placeExamName(run,card);status(card,text[action]);const nav=node('div','',{class:'lt-actions'});
    const back=button('Cancel',()=>control(run));const commit=button(titles[action],async()=>{
      commit.disabled=back.disabled=true;notice.textContent='Working…';
      try{
        const next=await api('/admin',{action,version:run.config.version,confirm:clearing},run);
        if(clearing){run.config.questions=[];run.draft=[];await admin('manage','The selected exam was deleted.');return;}
        run.config={...run.config,...next};control(run);
      }catch(err){if(!run.cancelled){notice.textContent=message(err);commit.disabled=back.disabled=false;}}
    },clearing?'eo-secondary lt-error':'eo-primary');nav.append(back,commit);card.append(nav);const notice=status(card);
  }
  return {member,admin,cancel};
}
