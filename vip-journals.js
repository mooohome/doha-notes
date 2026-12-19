// Separate VIP release. Nothing in this module uses site/vipmcq items, profiles or exams.
export const JOURNAL_LABELS = ['Miscellaneous 1', 'Miscellaneous 2', 'Miscellaneous 3'];
export const JOURNAL_COUNT = 1123;
const groupCountText = JOURNAL_COUNT.toLocaleString('en-US');
const totalCountText = (JOURNAL_COUNT * JOURNAL_LABELS.length).toLocaleString('en-US');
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
  need(shape(m,['version','groups','release']) && m.version === 1 && hashOk(m.release) && Array.isArray(m.groups) && m.groups.length === 3, 'The VIP release could not be verified.');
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
  async function active() {
    const snap = await getDocFromServer(control);
    if (!snap.exists()) return null;
    const m = checkedManifest(snap.data());
    const groups = m.groups.map(g => ({slot:g.slot,name:g.name,count:g.count,pages:g.pages.map(p => ({count:p.count,hash:p.hash}))}));
    need(await digest(JSON.stringify({version:1,groups})) === m.release, 'The VIP release could not be verified.');
    return m;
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
  return {active,load,stage,publish};
}

export function makeVipJournals({$,isAdmin,adminMode,store,closeItem}) {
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
    if (catalog) catalog.groups.forEach(g => appendButton(g.name, `${g.count.toLocaleString('en-US')} ›`, () => browse(catalog,g.slot,1)));
    if (failed) appendButton('Retry loading Miscellaneous groups',null,()=>{ catalog=undefined; failed=false; mount(); });
    if (adminMode()) appendButton('Import Miscellaneous VIP questions',null,importPanel);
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
  async function browse(m, slot, page) {
    const group = m.groups[slot-1];
    const root = open(group.name,'<section><p role="status">Loading questions…</p></section>');
    if (!root) return;
    let items;
    try { items = await store.load(m,slot,page); }
    catch {
      if (live(root)) {
        root.firstChild.textContent = 'This page could not be loaded or verified.';
        button(root,'Retry','go',()=>browse(m,slot,page));
      }
      return;
    }
    if (!live(root)) return;
    const start = group.pages.slice(0,page-1).reduce((n,p)=>n+p.count,0);
    function showList() {
      if (!live(root)) return;
      root.replaceChildren();
      const info = document.createElement('p'); info.textContent = `Questions ${start+1}–${start+items.length} of ${group.count.toLocaleString('en-US')}`; info.tabIndex=-1;root.append(info); $('itemview').scrollTop=0;info.focus({preventScroll:true});
      items.forEach((q,i)=>button(root,`Question ${start+i+1}`,'row',()=>question(q,i)));
      if (page>1) button(root,'Previous page','mngadd',()=>browse(m,slot,page-1));
      if (page<group.pages.length) button(root,'Next page','mngadd',()=>browse(m,slot,page+1));
      $('ivback').onclick=null;
    }
    function question(q,i) {
      if (!live(root)) return;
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
      $('ivback').onclick=showList;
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
    showList();
  }
  function paragraph(root, cls, value) { const p=document.createElement('p');p.className=cls;p.textContent=value;root.append(p); }
  function button(root,text,cls,action) { const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;root.append(b);b.addEventListener('click',action);return b; }
  function importPanel() {
    if (!isAdmin() || !adminMode()) return;
    const root=open('Import Miscellaneous VIP questions','<section><p>Choose the final reviewed JSON bundle. This does not change Module 1, Module 2, VIP quiz history, or Online Exam.</p><label>Reviewed VIP journal bundle <input type="file" accept=".json,application/json"></label><p role="status"></p></section>');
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
  return {rows,mount,reset};
}
