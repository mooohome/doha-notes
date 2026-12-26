import {journalReplacements} from './vip-release-replace.js?v=1';

// Separate VIP release. Nothing in this module uses site/vipmcq items, profiles or exams.
export const JOURNAL_LABELS = ['Miscellaneous 1', 'Miscellaneous 2', 'Miscellaneous 3'];
export const JOURNAL_COUNT = 1123;
const groupCountText = JOURNAL_COUNT.toLocaleString('en-US');
const totalCountText = (JOURNAL_COUNT * JOURNAL_LABELS.length).toLocaleString('en-US');
const STUDY_BLOCK_SIZE = 50;
const COMBINED_LABEL = 'Miscellaneous 4';
// Miscellaneous 4: the owner asked for Block 4 to hold 53 (151-203), with no short Block 5.
const COMBINED_ENDS = [50, 100, 150, 203];
function blockEnd(name, block) {
  if (name !== COMBINED_LABEL) return (block+1)*STUDY_BLOCK_SIZE;
  return COMBINED_ENDS[block] ?? COMBINED_ENDS[COMBINED_ENDS.length-1] + (block-COMBINED_ENDS.length+1)*STUDY_BLOCK_SIZE;
}
function blockBounds(group, block) {
  return [block ? Math.min(blockEnd(group.name, block-1), group.count) : 0, Math.min(blockEnd(group.name, block), group.count)];
}
function blockCount(group) { let n=0; while (n===0 ? group.count>0 : blockEnd(group.name, n-1)<group.count) n++; return n; }
const blockName = (index, name) => { let b=0; while (index>=blockEnd(name, b)) b++; return `Block ${b+1}`; };
const PAGE_MAX = 40, PAGE_BYTES = 480000, FILE_MAX = 32 * 1024 * 1024;
const bytes = new TextEncoder();
const idOk = s => typeof s === 'string' && /^PMC[1-9]\d{0,15}$/.test(s);
const hashOk = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const normal = s => s.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
function need(ok, msg = 'The VIP journal file has an invalid format.') { if (!ok) throw Error(msg); }
function shape(o, fields) { return o !== null && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === fields.length && fields.every(k => Object.hasOwn(o, k)); }
function text(x, max) { return typeof x === 'string' && !!x.trim() && x.length <= max; }
function four(x, max) { return Array.isArray(x) && x.length === 4 && x.every(s => text(s, max)); }
function httpsUrl(x) {
  if (!text(x, 2048) || /[\s\u0000-\u001f]/u.test(x)) return false;
  try { const u = new URL(x); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}
async function digest(s) {
  const h = await crypto.subtle.digest('SHA-256', bytes.encode(s));
  return Array.from(new Uint8Array(h), n => n.toString(16).padStart(2, '0')).join('');
}
function cleanQuestion(q) {
  need(shape(q, ['articleId','body','options','answer','rationales','teaching','source','sourceUrl']) &&
    idOk(q.articleId) && text(q.body, 4000) && four(q.options, 1200) && new Set(q.options.map(normal)).size === 4 &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && four(q.rationales, 5000) &&
    text(q.teaching, 4000) && text(q.source, 2000) && httpsUrl(q.sourceUrl));
  // Fixed field order for deterministic release IDs and idempotent retries.
  return {articleId:q.articleId,body:q.body,options:q.options,answer:q.answer,rationales:q.rationales,teaching:q.teaching,source:q.source,sourceUrl:q.sourceUrl};
}
export async function prepareJournalRelease(raw) {
  need(bytes.encode(raw).length <= FILE_MAX, 'The VIP journal file must be under 32 MiB.');
  const bundle = JSON.parse(raw);
  need(shape(bundle,['version','groups']) && bundle.version === 1 && Array.isArray(bundle.groups) && bundle.groups.length === 3);
  const pages = [], groupInfo = [], occurrences = new Map(), stems = new Set();
  for (const [i, group] of bundle.groups.entries()) {
    const slot = i + 1;
    need(shape(group,['slot','name','items']) && group.slot === slot && group.name === JOURNAL_LABELS[i] && Array.isArray(group.items) && group.items.length === JOURNAL_COUNT,
      `Expected the three approved Miscellaneous groups with ${groupCountText} questions each.`);
    const seen = new Set(), descriptors = [];
    let payload = [], used = 2;
    async function flush() {
      if (!payload.length) return;
      const json = '[' + payload.join(',') + ']';
      const hash = await digest(json), page = descriptors.length + 1;
      descriptors.push({count:payload.length,hash});
      pages.push({slot,page,json,hash});
      payload = []; used = 2;
    }
    for (const row of group.items) {
      const q = cleanQuestion(row), signature = normal(q.body);
      need(!seen.has(q.articleId), 'A group contains two questions from the same article.');
      need(!stems.has(signature), 'The file contains a duplicate question stem.');
      seen.add(q.articleId); stems.add(signature);
      const sourceKey = JSON.stringify([q.source,q.sourceUrl]);
      const info = occurrences.get(q.articleId);
      need(!info || info.sourceKey === sourceKey, 'An article has different citations across groups.');
      occurrences.set(q.articleId,{count:(info?.count||0)+1,sourceKey});
      const json = JSON.stringify(q), len = bytes.encode(json).length;
      need(len + 2 <= PAGE_BYTES, 'A question is too large to store.');
      if (payload.length >= PAGE_MAX || used + len + (payload.length ? 1 : 0) > PAGE_BYTES) await flush();
      used += len + (payload.length ? 1 : 0); payload.push(json);
    }
    await flush();
    groupInfo.push({slot,name:group.name,count:group.items.length,pages:descriptors});
  }
  need(occurrences.size === JOURNAL_COUNT && [...occurrences.values()].every(v => v.count === 3), `All three groups must contain the same ${groupCountText} articles.`);
  const body = {version:1,groups:groupInfo};
  return {manifest:{...body,release:await digest(JSON.stringify(body))},pages};
}
function checkedManifest(m) {
  const v1 = shape(m,['version','groups','release']) && m.version===1;
  const v2 = shape(m,['version','groups','release','previous','sequence']) && m.version===2 &&
    hashOk(m.previous) && m.previous!==m.release && Number.isSafeInteger(m.sequence) && m.sequence>0;
  need((v1||v2) && hashOk(m.release) && Array.isArray(m.groups) && m.groups.length===3,'The VIP release could not be verified.');
  for (const [i,g] of m.groups.entries()) {
    need(shape(g,['slot','name','count','pages']) && g.slot === i+1 && g.name === JOURNAL_LABELS[i] && g.count === JOURNAL_COUNT &&
      Array.isArray(g.pages) && g.pages.length > 0 && g.pages.length <= JOURNAL_COUNT &&
      g.pages.every(p => shape(p,['count','hash']) && Number.isInteger(p.count) && p.count > 0 && p.count <= PAGE_MAX && hashOk(p.hash)) &&
      g.pages.reduce((n,p)=>n+p.count,0) === g.count, 'The VIP release could not be verified.');
  }
  return m;
}
// The path set is closed. It never calls a collection query, profile read, or legacy bank write.
export function journalStore({db,doc,getDocFromServer,runTransaction}) {
  const control = doc(db,'site','vipmcq','journalControl','active');
  const pageRef = (release,slot,page) => doc(db,'site','vipmcq','journalReleases',release,'groups',`g${slot}`,'pages',`p${page}`);
  async function verifiedManifest(data) {
    const m=checkedManifest(data);
    const groups=m.groups.map(g=>({slot:g.slot,name:g.name,count:g.count,pages:g.pages.map(p=>({count:p.count,hash:p.hash}))}));
    need(await digest(JSON.stringify({version:1,groups}))===m.release,'The VIP release could not be verified.');
    return {...m,groups};
  }
  async function active() {
    const snap=await getDocFromServer(control);
    return snap.exists() ? verifiedManifest(snap.data()) : null;
  }
  async function load(m, slot, page) {
    const descriptor = m.groups[slot-1]?.pages[page-1];
    need(descriptor, 'This question page is not in the release.');
    const d = (await getDocFromServer(pageRef(m.release,slot,page))).data();
    need(shape(d,['json','hash']) && d.hash === descriptor.hash && typeof d.json === 'string' && bytes.encode(d.json).length <= PAGE_BYTES && await digest(d.json) === descriptor.hash, 'The question page could not be verified.');
    const q = JSON.parse(d.json);
    need(Array.isArray(q) && q.length === descriptor.count, 'The question page count is incorrect.');
    return q.map(cleanQuestion);
  }
  async function stage(plan, check, progress) {
    check();
    const current = await active();
    need(!current || current.release === plan.manifest.release, 'A different VIP journal release is already active. It was not changed.');
    for (const [i,p] of plan.pages.entries()) {
      check();
      const ref = pageRef(plan.manifest.release,p.slot,p.page);
      await runTransaction(db, async t => {
        check();
        const d = await t.get(ref);
        check();
        if (!d.exists()) t.set(ref,{json:p.json,hash:p.hash});
        else need(d.data().hash === p.hash && d.data().json === p.json, 'A staged page differs from this file. Nothing was published.');
      });
      check();
      await load(plan.manifest,p.slot,p.page);
      progress(i+1,plan.pages.length);
    }
  }
  async function publish(plan, check) {
    check();
    await runTransaction(db,async t=>{
      check();
      const old = await t.get(control);
      check();
      if (old.exists()) need(checkedManifest(old.data()).release === plan.manifest.release, 'A different VIP journal release is already active. It was not changed.');
      else t.set(control,plan.manifest);
    });
    const saved = await active();
    need(saved?.release === plan.manifest.release, 'Publication could not be confirmed.');
    return saved;
  }
  const replacement=journalReplacements({db,doc,getDocFromServer,runTransaction,control,pageRef,active,load,verifiedManifest,need,shape,hashOk,digest,count:JOURNAL_COUNT});
  return {active,load,stage,publish,replacement};
}

export function makeVipJournals({$,isAdmin,adminMode,store,closeItem,legacyInventory,openLegacy}) {
  let generation = 0, checking = false, catalog, failed = false;
  const panel = () => $('vip-journal-panel');
  function reset() {
    generation++; checking = false; catalog = undefined; failed = false;
    if ($('ivbody').firstElementChild?.classList.contains('vjr-screen')) { $('ivback').onclick=null; closeItem(); }
  }
  function rows() { return isAdmin() ? '<section id="vip-journal-panel" aria-label="Miscellaneous VIP questions"></section>' : ''; }
  function mount() {
    const root = panel();
    if (!root || !isAdmin()) return;
    root.replaceChildren();
    const appendButton = (label, sub, action) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = sub ? 'row subrow' : 'mngadd'; button.textContent = label;
      if (sub) { const count = document.createElement('span'); count.className = 'cnt'; count.textContent = sub; button.append(count); }
      root.append(button); button.addEventListener('click', e=>{e.stopPropagation();action();});
    };
    if (catalog) catalog.groups.forEach(group => appendGroup({...group,load:(start,end)=>loadJournalBlock(catalog,group,start,end)}));
    const legacy = legacyInventory();
    if (legacy.length) appendGroup({name:COMBINED_LABEL,count:legacy.length,load:(start,end)=>legacy.slice(start,end)});
    function appendGroup(group){ appendButton(group.name, `${num(group.count)} ›`, () => browseBlocks(group)); }
    if (failed) appendButton('Retry loading Miscellaneous groups',null,()=>{ catalog=undefined; failed=false; mount(); });
    if (adminMode() && catalog===null) appendButton('Import Miscellaneous VIP questions',null,importPanel);
    if (adminMode() && catalog) {
      appendButton('Replace Miscellaneous 1–3',null,()=>replacementPanel(false));
      if(catalog.version===2) appendButton('Restore previous Miscellaneous release',null,()=>replacementPanel(true));
    }
    if (catalog !== undefined || failed || checking) return;
    checking = true;
    const current = generation;
    store.active().then(m=>{ if (current===generation && isAdmin()) catalog=m; },()=>{if (current===generation && isAdmin()) failed=true;}).finally(()=>{
      if (current===generation) { checking=false; if (isAdmin()) mount(); }
    });
  }
  function open(title, markup) {
    if (!isAdmin()) return null;
    closeItem();
    $('ivtitle').textContent = title; $('ivbody').style.maxWidth = '';
    $('ivbody').innerHTML = markup; $('itemview').style.display = 'block'; $('itemview').scrollTop = 0;
    const root=$('ivbody').firstElementChild;root.classList.add('vjr-screen');return root;
  }
  function live(root) { return isAdmin() && $('itemview').style.display === 'block' && $('ivbody').firstElementChild === root; }
  const num = n => n.toLocaleString('en-US');
  const range = (start,end) => `${num(start+1)}–${num(end)}`;
  function position(el) {
    $('itemview').scrollTop=0;
    el.tabIndex=-1;
    el.focus({preventScroll:true});
  }
  function browseBlocks(group, selected) {
    const root = open(group.name,'<section class="vjr-block-screen"></section>');
    if (!root) return;
    $('ivback').onclick=null;
    const count = blockCount(group);
    const heading = document.createElement('div');
    heading.className='vjr-block-heading';
    const left = document.createElement('div');
    paragraph(left,'vjr-block-kicker',`${count} blocks`);
    const title = document.createElement('h2'); title.textContent='Question blocks'; left.append(title);
    heading.append(left); paragraph(heading,'vjr-block-total',`${num(group.count)} questions`);
    root.append(heading);
    paragraph(root,'vjr-block-caption','Tap a block to open its questions.');
    const grid = document.createElement('div'); grid.className='vjr-block-grid'; root.append(grid);
    for (let block=0;block<count;block++) {
      const [start, end] = blockBounds(group, block);
      const card=button(grid,`Block ${block+1}`,'vjr-block-card',()=>browse(group,block));
      const text=document.createElement('strong'); text.textContent=card.textContent;
      const span=document.createElement('span'); span.textContent=range(start,end);
      card.replaceChildren(text,span);
      if (end-start<STUDY_BLOCK_SIZE) card.classList.add('vjr-last-block');
    }
    const [lastStart, lastEnd] = blockBounds(group, Math.max(count-1, 0));
    const last = lastEnd-lastStart === STUDY_BLOCK_SIZE ? 0 : lastEnd-lastStart;
    paragraph(root,'vjr-block-note',last ? `${STUDY_BLOCK_SIZE} questions per block · ${last} in the final block` : `${STUDY_BLOCK_SIZE} questions per block`);
    if (selected==null) position(title);
    else grid.children[selected]?.focus();
  }
  async function loadJournalBlock(m,group,start,end) {
    let offset=0;
    const reads=[];
    group.pages.forEach(({count},i)=>{
      const first=Math.max(start,offset), last=Math.min(end,offset+count);
      if (first<last) {
        const skip=first-offset, take=last-offset;
        reads.push(store.load(m,group.slot,i+1).then(rows=>rows.slice(skip,take)));
      }
      offset+=count;
    });
    return (await Promise.all(reads)).flat();
  }
  async function browse(group, block, selected) {
    const [start, end] = blockBounds(group, block);
    const root = open(group.name,'<section class="vjr-block-screen"><p role="status">Loading questions…</p></section>');
    if (!root) return;
    const backToBlocks=()=>browseBlocks(group,block);
    $('ivback').onclick=backToBlocks;
    let items;
    try {
      items=await group.load(start,end);
      if (items.length!==end-start) throw Error('Unexpected block size.');
    } catch {
      if (live(root)) {
        root.firstChild.textContent = 'This block could not be loaded or verified.';
        button(root,'Retry','go',()=>browse(group,block));
      }
      return;
    }
    if (!live(root)) return;
    function showList(selected) {
      if (!live(root)) return;
      root.classList.add('vjr-block-screen');
      root.replaceChildren();
      paragraph(root,'vjr-block-kicker',`Block ${block+1} of ${blockCount(group)}`);
      const info=document.createElement('h2'); info.textContent=`Questions ${range(start,end)}`; root.append(info);
      paragraph(root,'vjr-block-caption','Choose a question to start.');
      const grid=document.createElement('div'); grid.className='vjr-question-grid'; root.append(grid);
      items.forEach((q,i)=>{
        const card=button(grid,num(start+i+1),'vjr-question-card',()=>q.vipLegacy ? openLegacy(q.vipLegacy,start+i+1,()=>browse(group,block,i)) : question(q,i));
        card.setAttribute('aria-label',`Question ${num(start+i+1)}`);
      });
      $('ivback').onclick=backToBlocks;
      if (selected==null) position(info);
      else grid.children[selected]?.focus();
    }
    function question(q,i) {
      if (!live(root)) return;
      root.classList.remove('vjr-block-screen');
      root.replaceChildren();
      const number = document.createElement('p'); number.className='qnum'; number.textContent = `Question ${start+i+1}`; root.append(number);
      const choices = document.createElement('fieldset'); choices.style.border='0'; choices.style.padding='0'; choices.style.minWidth='0';
      const stem = document.createElement('legend'); stem.className='qstem'; stem.tabIndex=-1; stem.textContent = q.body; choices.append(stem); root.append(choices); $('itemview').scrollTop=0; stem.focus({preventScroll:true});
      let picked = -1;
      const optionButtons = q.options.map((option,k)=>{
        const b=button(choices,`${'ABCD'[k]}. ${option}`,'row qopt',()=>{
          if(choices.disabled)return;
          picked=k;submit.disabled=false;
          optionButtons.forEach((ob,j)=>{ob.setAttribute('aria-pressed',String(j===k));ob.classList.toggle('sel',j===k);});
        });
        b.setAttribute('aria-pressed','false');return b;
      });
      const submit=button(choices,'Submit','go',()=>{if(picked>=0)reveal(picked);});
      submit.disabled=true;
      $('ivback').onclick=()=>showList(i);
      function reveal(pick) {
        if (!live(root) || choices.disabled) return;
        choices.disabled = true;
        submit.hidden=true;
        optionButtons.forEach((b,k)=>{ if(k===q.answer)b.classList.add('ok'); else if(k===pick)b.classList.add('no'); });
        const review = document.createElement('section'); root.append(review);
        paragraph(review,'qverdict',pick===q.answer ? 'Correct.' : `Not correct. Correct answer: ${'ABCD'[q.answer]}.`);
        q.rationales.forEach((r,k)=>paragraph(review,`qex vip-explanation${k===q.answer?' ok':''}`,`${'ABCD'[k]}${k===q.answer?' (correct answer)':''}. ${r}`));
        paragraph(review,'qex',`Teaching point: ${q.teaching}`);
        const citation = document.createElement('p'), link = document.createElement('a');
        citation.append('Source: '); link.textContent=q.source; link.href=q.sourceUrl; link.target='_blank'; link.rel='noopener noreferrer'; citation.append(link); review.append(citation);
        review.tabIndex=-1;review.focus({preventScroll:true});
      }
    }
    showList(selected);
  }
  function paragraph(root, cls, value) { const p=document.createElement('p');p.className=cls;p.textContent=value;root.append(p); }
  function button(root,text,cls,action) { const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;root.append(b);b.addEventListener('click',action);return b; }
  function importPanel() {
    if (!isAdmin() || !adminMode()) return;
    const root=open('Import Miscellaneous VIP questions','<section><p>Choose the final reviewed JSON bundle. This does not change Miscellaneous 4, VIP quiz history, or Online Exam.</p><label>Reviewed VIP journal bundle <input type="file" accept=".json,application/json"></label><p role="status"></p></section>');
    if (!root) return;
    const file=root.querySelector('input'), status=root.querySelector('[role=status]');
    let plan, staged=false, working=false, serial=0;
    const stage=button(root,'Stage privately','go',()=>commit(false));
    const publish=button(root,'Publish three VIP groups','go',()=>commit(true));
    function paint(){ file.disabled=working;stage.disabled=working||!plan||staged;publish.disabled=working||!plan||!staged; }
    paint();
    file.addEventListener('change',async()=>{
      const selected=file.files[0], id=++serial;plan=undefined;staged=false;paint();status.textContent='';if(!selected)return;
      try {
        need(selected.size<=FILE_MAX,'The VIP journal file must be under 32 MiB.');
        status.textContent='Checking file…';
        const ready=await prepareJournalRelease(await selected.text());
        if(!live(root)||id!==serial)return;
        plan=ready;status.textContent=`Ready: ${groupCountText} questions in each Miscellaneous group, ${totalCountText} total. ${plan.pages.length} pages. No data has been sent.`;paint();
      } catch(e){ if(live(root)&&id===serial)status.textContent=e instanceof SyntaxError?'This is not a valid JSON bundle.':e.message; }
    });
    async function commit(doPublish){
      const check=()=>need(live(root)&&adminMode(),'The admin import is no longer open.');
      if(working||!plan||!live(root)||!adminMode()||(doPublish&&!staged))return;
      working=true;paint();
      try {
        if(!doPublish){
          status.textContent='Staging privately. Keep this screen open.';
          await store.stage(plan,check,(n,total)=>{if(live(root))status.textContent=`Read-back verified ${n} of ${total} private pages.`;});
          check();staged=true;status.textContent='All private pages verified. Nothing new is visible in VIP yet. Publish when approved.';
        } else {
          status.textContent='Publishing all three groups to VIP…';
          const m=await store.publish(plan,check); if(!live(root))return;
          plan=undefined;file.value='';catalog=m;failed=false;mount();status.textContent=`Published to VIP only: ${totalCountText} questions in three groups.`;
        }
      } catch(e){ if(live(root))status.textContent=doPublish?'Publication could not be confirmed. Reopen VIP to check before retrying.':`Staging stopped. Nothing was published by staging. Retry the same file to resume. ${e.message}`; }
      finally {working=false;if(live(root))paint();}
    }
  }
  async function replacementPanel(rollback) {
    if(!isAdmin()||!adminMode()) return;
    const title=rollback?'Restore previous Miscellaneous release':'Replace Miscellaneous 1–3';
    const root=open(title,'<section class="vjr-block-screen vjr-release-screen"><p>Admin only. All 1,123 questions per group stay in order. Miscellaneous 4 and Online Exam are unchanged.</p><p>Changed stems, ordered choices or answer keys are eligible for a new quiz attempt. Explanation or source-only edits keep their previous completion. Old scores and reviews remain available.</p><dl></dl><p role="status">Checking the active release…</p></section>');
    if(!root) return;
    $('ivback').onclick=null;
    const allowed=()=>live(root)&&adminMode(), check=()=>need(allowed(),'The admin release panel is no longer open.');
    const status=root.querySelector('[role=status]'), details=root.querySelector('dl');

    let expected,plan,ticket,working=false,serial=0;
    const label=document.createElement('label'); label.textContent='Reviewed VIP JSON bundle ';
    const file=document.createElement('input'); file.type='file';file.accept='.json,application/json'; label.append(file);
    if(!rollback) root.insertBefore(label,status);
    const verify=button(root,rollback?'Verify previous release':'Stage and verify privately','go',stageAction);
    const review=document.createElement('section'); review.hidden=true; root.append(review);
    paragraph(review,'vjr-block-caption','Only switch after the exact release and quiz-history changes above have been approved.');
    const confirmation=document.createElement('label');
    confirmation.textContent='Type the first 12 characters of the target release to confirm: ';
    const typed=document.createElement('input');typed.type='text';typed.className='in';typed.maxLength=12;typed.autocomplete='off';typed.spellcheck=false;
    confirmation.append(typed);review.append(confirmation);
    const activate=button(review,rollback?'Restore this release':'Activate this release','go',switchAction);
    typed.addEventListener('input',paint);
    function paint(){
      file.disabled=working||!expected;
      verify.disabled=working||!expected||(!rollback&&!plan)||!!ticket;
      verify.hidden=!!ticket;
      review.hidden=!ticket;
      activate.disabled=working||!ticket||typed.value.trim().toLowerCase()!==ticket.target.manifest.release.slice(0,12);
    }
    function fact(label,value) {
      const term=document.createElement('dt'), desc=document.createElement('dd');
      term.textContent=label;desc.textContent=value;details.append(term,desc);
    }
    function show(target,summary){
      details.replaceChildren();
      fact('Current release',expected.release);
      if(target) fact(rollback?'Previous release':'Target release',target);
      if(summary) summary.forEach((s,i)=>fact(JOURNAL_LABELS[i],`${num(s.changed)} changed · ${num(s.reattempt)} can be retried · ${num(s.retained)} keep completion`));
    }
    paint();
    try {
      const m=await store.active(); check();
      need(m&&(!rollback||m.version===2),'The requested journal release is no longer available.');
      expected=m; show(rollback?m.previous:null);
      status.textContent=rollback?'Verify the previous release without changing what is live.':'Choose the final reviewed bundle to compare it with the active release.';
      paint();
    } catch(e) {if(allowed()) status.textContent=e.message;return;}
    file.addEventListener('change',preview);
    async function preview(){
      const selected=file.files[0], id=++serial; plan=undefined;ticket=undefined;typed.value='';paint();show(null);
      if(!selected){status.textContent='Choose the final reviewed bundle.';return;}
      const same=()=>need(allowed()&&id===serial,'The selected bundle changed.');
      try {
        need(selected.size<=FILE_MAX,'The VIP journal file must be under 32 MiB.');
        status.textContent='Checking the bundle…';
        const next=await prepareJournalRelease(await selected.text()); same();
        const summary=await store.replacement.compare(expected,next,same,(n,t)=>{status.textContent=`Comparing with active pages: ${n} of ${t}.`;});
        same();plan=next;show(plan.manifest.release,summary);
        status.textContent='Comparison complete. Nothing was written. You can now stage the bundle privately.';paint();
      } catch(e){if(allowed()&&id===serial)status.textContent=e instanceof SyntaxError?'This is not a valid JSON bundle.':e.message;}
    }
    async function stageAction(){
      if(!allowed()||working||!expected||ticket||(!rollback&&!plan))return;
      working=true;paint();
      const progress=(phase,n,t)=>{if(allowed())status.textContent=`${phase}: ${n} of ${t}.`;};
      try {
        const ready=rollback?await store.replacement.stageRollback(expected,check,progress):await store.replacement.stage(expected,plan,check,progress);
        check();ticket=ready;show(ticket.target.manifest.release,ticket.summary);
        status.textContent='Every page was read back and verified. The active release has not changed.';
      } catch(e){if(allowed())status.textContent=`Verification stopped. Nothing was switched. ${e.message}`;}
      finally{working=false;if(allowed())paint();}
    }
    async function switchAction(){
      if(!allowed()||working||!ticket||activate.disabled) return;
      working=true;paint();
      try {
        status.textContent='Switching and checking the active release…';
        const m=await store.replacement.activate(ticket,check);
        if(!allowed())return;
        expected=undefined;plan=undefined;ticket=undefined;file.value='';typed.value='';
        catalog=m;failed=false;mount();
        status.textContent=`Active and verified: ${m.release}. Previous release kept for restore.`;
      } catch(e){if(allowed()){
        expected=undefined;ticket=undefined;catalog=undefined;failed=false;mount();
        status.textContent=`Switch stopped or could not be confirmed. Reopen VIP to check what is live. ${e.message}`;
      }} finally{working=false;if(allowed())paint();}
    }
  }
  async function quizInventory() {
    if(!isAdmin()) throw Error('Admin sign-in required.');
    const current=generation, allowed=()=>isAdmin()&&current===generation;
    const check=()=>need(allowed(),'Admin session changed.');
    const m=await store.active();check();
    const archiveCache=new Map(), layouts=new Map();
    function getArchive(release){
      check();
      if(!archiveCache.has(release))archiveCache.set(release,store.replacement.getArchive(release).catch(e=>{archiveCache.delete(release);throw e;}));
      return archiveCache.get(release);
    }
    const activeArchive=m?.version===2?await getArchive(m.release):null;
    check();
    function layout(manifest,archive){
      if(layouts.has(manifest.release)) return layouts.get(manifest.release);
      const inventory=[],byKey=new Map();
      manifest.groups.forEach(g=>{
        let index=0;
        g.pages.forEach(({count},i)=>{
          for(let k=0;k<count;k++,index++){
            const number=index+1, key=`journal:${manifest.release}:${g.slot}:${number}`;
            const hash=archive?.scores[g.slot-1].slice(index*64,number*64);
            const progressKey=hash?`journal-score:${g.slot}:${number}:${hash}`:key;
            const q={k:key,progressKey,sub:`${g.name} > ${blockName(index, g.name)}`};
            inventory.push(q);byKey.set(key,{q,manifest,slot:g.slot,page:i+1,at:k});
          }
        });
      });
      const x={inventory,byKey};layouts.set(manifest.release,x);return x;
    }
    const activeLayout=m?layout(m,activeArchive):null;
    const legacy=legacyInventory().map((q,index)=>({...q,sub:`${COMBINED_LABEL} > ${blockName(index, COMBINED_LABEL)}`}));
    const legacyKeys=new Map(legacy.map(q=>[q.k,q]));
    const inventory=[...(activeLayout?.inventory||[]),...legacy];
    async function locate(key){
      if(typeof key!=='string') return null;
      const current=activeLayout?.byKey.get(key);
      if(current) return current;
      const historical=/^journal:([a-f0-9]{64}):([1-3]):([1-9][0-9]{0,3})$/.exec(key);
      if(!historical) return null;
      const a=await getArchive(historical[1]);check();
      const found=layout(a.manifest,a).byKey.get(key);
      need(found,'A saved VIP question number is not in its archived release.');
      return found;
    }
    async function loadResolved(keys){
      check();
      const wanted=[],requests=new Map();
      for(let i=0;i<keys.length;i+=6){
        wanted.push(...await Promise.all(keys.slice(i,i+6).map(async key=>{
          if(legacyKeys.has(key)) return {legacy:legacyKeys.get(key)};
          const p=await locate(key);
          need(p,'A question could not be found in its original VIP release.');
          const pageKey=`${p.manifest.release}:${p.slot}:${p.page}`;
          requests.set(pageKey,p);
          return {...p,pageKey};
        })));
        check();
      }
      const all=[...requests],loaded=new Map();
      for(let i=0;i<all.length;i+=6){
        check();
        await Promise.all(all.slice(i,i+6).map(async ([key,p])=>loaded.set(key,await store.load(p.manifest,p.slot,p.page))));
      }
      check();
      return wanted.map(p=>{
        if(p.legacy) return p.legacy;
        const it=loaded.get(p.pageKey)[p.at];
        need(it,'A question could not be verified.');
        return {...p.q,stem:it.body,options:it.options,answer:it.answer,why:it.rationales[it.answer],wrong:Object.fromEntries(it.rationales.map((text,i)=>[i,text])),teaching:it.teaching,more:'',image:'',source:it.source,sourceUrl:it.sourceUrl};
      });
    }
    async function usedKeys(keys){
      check();
      const unique=[...new Set(keys)],used=new Set();
      // Legacy runs keep their original keys; journal runs resolve to comparable scoring content.
      for(let i=0;i<unique.length;i+=24){
        check();
        await Promise.all(unique.slice(i,i+24).map(async key=>{
          const p=await locate(key);
          used.add(p?.q.progressKey||key);
        }));
      }
      check();return used;
    }
    return {inventory,load:qs=>loadResolved(qs.map(q=>q.k)),review:loadResolved,usedKeys};
  }
  return {rows,mount,reset,quizInventory};
}
