const EMPTY='Will be online when the course is active';
const LABEL={draft:'Draft',open:'Open',closed:'Closed'};
const COPY={temporarily_unavailable:'Live Courses are temporarily unavailable.',courses_unavailable:'Live Courses are temporarily unavailable.',site_access_required:'Could not verify your site membership. Sign in again.',site_check_required:'Could not verify this browser. Refresh and try again.',sign_in_required:'Sign in to view Live Courses.',verify_email:'Verify your email address first.',incorrect_password:'That course password did not match.',try_later:'Too many tries. Wait 10 minutes before trying again.',course_title:'Enter a course name up to 100 characters.',course_title_taken:'That course name is already in use.',course_limit:'You can save up to 24 courses. Delete an unused course first.',course_missing:'That course is no longer available.',course_changed:'The course changed. Go back to the list and reopen it.',close_to_edit:'Close this course before editing it.',course_password_first:'Set a password before opening this course.',password_length:'Use a password of 8 to 128 characters.',course_material_first:'Add text or a material link before opening the course.',course_body:'Course text is too long.',course_links:'Give every link a label and a full https:// address.',course_not_open:'That course is no longer open.'};
function el(tag,text,attrs={}){const n=document.createElement(tag);if(text)n.textContent=text;for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);return n;}
function button(text,fn,style='eo-secondary'){const n=el('button',text,{type:'button',class:style});n.addEventListener('click',fn);return n;}
function label(text,field){const n=el('label','',{class:'lt-label'});n.append(el('span',text),field);return n;}
function status(card,text=''){const n=el('p',text,{class:'lt-status',role:'status'});card.append(n);return n;}
function nav(...nodes){const n=el('div','',{class:'lt-actions'});n.append(...nodes);return n;}
export function makeCourses({endpoint,user,appProof,showPanel,call}){
 let active=null;
 function cancel(){if(active){active.abort.abort();active=null;}}
 function fresh(title){cancel();const mount=el('div','',{class:'lt-panel'});showPanel(title,mount);const run={abort:new AbortController(),mount,uid:user()?.uid,busy:false,course:null};active=run;return run;}
 function pane(run,title){const card=el('section','',{class:'eo-card lt-card'});card.append(el('h2',title));run.mount.replaceChildren(card);return card;}
 const same=run=>active===run&&!run.abort.signal.aborted&&run.uid===user()?.uid;
 async function api(path,data,run){
  let out;
  if(call)out=await call('/courses'+path,data,run);
  else{
   const u=user();if(!u||u.uid!==run.uid)throw Error('sign_in_required');
   let proof;try{proof=await appProof();}catch{}if(!proof)throw Error('site_check_required');
   const token=await u.getIdToken();if(!same(run))throw Error('course_changed');
   const res=await fetch(endpoint+'/courses'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,'X-Firebase-AppCheck':proof},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',signal:run.abort.signal});
   out=await res.json();
  }
  if(!same(run))throw Error('course_changed');if(!out.ok)throw Error(out.error);return out;
 }
 function report(run,notice,error){if(same(run)){notice.textContent=COPY[error.message]||COPY.temporarily_unavailable;notice.classList.add('lt-error');}}
 async function member(){
  const run=fresh('Live Courses'),card=pane(run,'Live Courses'),msg=status(card,'Checking available courses…');
  try{
   const {courses}=await api('/catalog',{},run);msg.textContent=courses.length?'Choose a course and enter its password.':EMPTY;
   for(const c of courses)card.append(button(c.title,()=>gate(run,c),'eo-secondary lt-exam-pick'));
   if(!courses.length)card.append(button('Check again',member));
  }catch(e){report(run,msg,e);if(same(run))card.append(button('Try again',member));}
 }
 function gate(run,c){
  const card=pane(run,c.title);status(card,'Enter the password for this course.');
  const pw=el('input','',{type:'password',required:'',maxlength:'128',autocomplete:'off'}), form=el('form'),go=el('button','View course',{type:'submit',class:'eo-primary'});
  form.append(label('Course password',pw),go);card.append(form);
  const note=status(card);card.append(button('Back to courses',member));pw.focus({preventScroll:true});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(run.busy||!same(run))return;
   const password=pw.value;pw.value='';run.busy=go.disabled=true;note.textContent='Checking…';
   try{const {course}=await api('/content',{course:c.id,password},run);preview(run,course,member);}
   catch(err){report(run,note,err);if(same(run))pw.focus({preventScroll:true});}
   finally{run.busy=go.disabled=false;}
  });
 }
 function preview(run,c,back){
  const card=pane(run,c.title);
  if(c.body){const text=el('div',c.body);text.style.whiteSpace='pre-wrap';text.style.overflowWrap='anywhere';card.append(text);}
  if(c.links.length){const list=el('ul','',{class:'lt-review'});for(const l of c.links){try{const u=new URL(l.url);if(u.protocol!=='https:'||u.username||u.password)continue;const item=el('li');item.append(el('a',l.label,{href:u.href,target:'_blank',rel:'noopener noreferrer'}));list.append(item);}catch{}}if(list.children.length)card.append(list);}
  card.append(nav(button('Back to courses',back)));
 }
 async function admin(note=''){
  const run=fresh('Manage Courses'),card=pane(run,'Manage Courses'),msg=status(card,'Loading courses…');
  try{
   const {courses}=await api('/admin',{action:'list'},run);
   msg.textContent=note||(courses.length?'Select a course to manage its materials and access.':'No courses yet. Add one to get started.');
   for(const c of courses){const row=el('section','',{class:'lt-exam-row'});const b=button('Manage course',()=>choose(run,c));b.setAttribute('aria-label','Manage '+c.title);row.append(el('h3',c.title),el('p',LABEL[c.state],{class:'lt-status'}),b);card.append(row);}
   card.append(nav(button('Add course',()=>newCourse(run),'eo-primary')));
  }catch(e){report(run,msg,e);if(same(run))card.append(button('Try again',()=>admin()));}
 }
 function newCourse(run){
  const card=pane(run,'Add course'),name=el('input','',{type:'text',maxlength:'100',required:'',autocomplete:'off'}),form=el('form');
  const go=el('button','Create course',{type:'submit',class:'eo-primary'}), back=button('Cancel',()=>admin());const msg=status(card,'Start with a name. Add materials and a separate password before opening the course.');
  form.append(label('Course name',name),nav(back,go));card.append(form);const note=status(card);name.focus({preventScroll:true});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(run.busy||!same(run))return;run.busy=go.disabled=back.disabled=true;msg.textContent='Creating draft…';
   try{const {course}=await api('/admin',{action:'create',title:name.value},run);run.course={...course,body:'',links:[]};edit(run);}
   catch(err){msg.textContent='Add a course draft.';report(run,note,err);}finally{run.busy=go.disabled=back.disabled=false;}
  });
 }
 async function choose(run,c){
  if(run.busy||!same(run))return;run.busy=true;
  const card=pane(run,c.title),msg=status(card,'Loading course…');
  try{const out=await api('/admin',{action:'read',course:c.id},run);run.course=out.course;control(run);}
  catch(e){report(run,msg,e);if(same(run))card.append(nav(button('Back to courses',()=>admin())));}
  finally{run.busy=false;}
 }
 function control(run,note=''){
  const c=run.course,card=pane(run,c.title);status(card,'Status: '+LABEL[c.state]+'. '+(c.passwordRequired?'Password set.':'No password set.'));
  if(note)status(card,note);
  const actions=nav();
  if(c.state==='open')actions.append(button('Close course',()=>confirm(run,'close')));
  else{
   actions.append(button('Edit course',()=>edit(run)));
   const open=button('Open course',()=>confirm(run,'open'),'eo-primary');open.disabled=!c.passwordRequired||(!c.body.trim()&&!c.links.length);actions.append(open);
   if(open.disabled)status(card,'Add course material and set a password before opening.');
  }
  if(c.body||c.links.length)actions.append(button('Preview materials',()=>preview(run,c,()=>control(run))));
  actions.append(button('Delete course',()=>confirm(run,'delete'),'eo-secondary lt-error'),button('Back to courses',()=>admin()));card.append(actions);
 }
 function edit(run){
  const c=run.course,card=pane(run,'Edit course');status(card,c.title);
  const form=el('form'),name=el('input','',{type:'text',maxlength:'100',required:'',autocomplete:'off'}),body=el('textarea','',{rows:'7',maxlength:'48000'}),links=el('div','',{role:'group','aria-label':'Material links'});
  name.value=c.title;body.value=c.body;
  form.append(label('Course name',name),label('Course text',body),el('h3','Material links (optional)'),links);
  const add=button('Add material link',()=>{if(links.children.length<12)appendLink();});
  function appendLink(saved={}){
   const row=el('div','',{class:'lt-exam-row'}),title=el('input','',{type:'text',maxlength:'100',autocomplete:'off'}),url=el('input','',{type:'url',maxlength:'1200',placeholder:'https://',autocomplete:'off'});
   title.value=saved.label||'';url.value=saved.url||'';
   row.append(label('Link label',title),label('Link address',url),button('Remove link row',()=>{row.remove();add.disabled=links.children.length>=12;}));links.append(row);add.disabled=links.children.length>=12;
  }
  for(const l of c.links)appendLink(l);
  form.append(add);const mode=el('select','',{'aria-label':'Course password'}), pw=el('input','',{type:'password',minlength:'8',maxlength:'128',autocomplete:'new-password'});
  mode.append(el('option',c.passwordRequired?'Keep current password':'Leave password unset',{value:'keep'}),el('option','Set a new password',{value:'replace'}));
  const pwLabel=label('New course password (8–128 characters)',pw);pwLabel.hidden=true;
  mode.addEventListener('change',()=>{pwLabel.hidden=mode.value!=='replace';pw.required=!pwLabel.hidden;if(pwLabel.hidden)pw.value='';});form.append(label('Course password',mode),pwLabel);
  const go=el('button','Save course',{type:'submit',class:'eo-primary'}), back=button('Cancel',()=>control(run));form.append(nav(back,go));card.append(form);const msg=status(card);
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(run.busy||!same(run))return;
   const materials=[...links.children].map(row=>{const [label,url]=row.querySelectorAll('input');return {label:label.value,url:url.value};}).filter(x=>x.label.trim()||x.url.trim());
   if(materials.some(x=>!x.label.trim()||!/^https:\/\//i.test(x.url.trim()))){report(run,msg,Error('course_links'));return;}
   const password=mode.value==='replace'?pw.value:undefined;pw.value='';run.busy=go.disabled=back.disabled=true;msg.textContent='Saving…';
   try{const out=await api('/admin',{action:'save',course:c.id,version:c.version,title:name.value,body:body.value,links:materials,passwordMode:mode.value,password},run);run.course=out.course;control(run,'Course saved.');}
   catch(err){report(run,msg,err);}finally{run.busy=go.disabled=back.disabled=false;}
  });
 }
 function confirm(run,action){
  const c=run.course,title={delete:'Delete course',open:'Open course',close:'Close course'}[action],card=pane(run,title+'?');
  card.append(el('p',c.title));status(card,{delete:'Permanently deletes only this course, its materials and its password. Other courses stay.',open:'Shows this course in the list. Learners need this course’s password to open its materials.',close:'Stops new access and removes the course from the list. Its materials and password stay saved.'}[action]);
  const back=button('Cancel',()=>control(run)), go=button(title,async()=>{
   if(run.busy||!same(run))return;run.busy=go.disabled=back.disabled=true;msg.textContent='Working…';
   try{const out=await api('/admin',{action,course:c.id,version:c.version,confirm:action==='delete'},run);if(action==='delete'){await admin('The selected course was deleted.');return;}run.course=out.course;control(run);}
   catch(err){report(run,msg,err);}finally{run.busy=go.disabled=back.disabled=false;}
  },action==='delete'?'eo-secondary lt-error':'eo-primary');card.append(nav(back,go));const msg=status(card);
 }
 return {member,admin,cancel};
}
