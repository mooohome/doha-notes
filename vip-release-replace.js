const CHUNK = 6;
function rowsOf(plan) {
  const slots = [[], [], []];
  for (const p of plan.pages) slots[p.slot - 1].push(...JSON.parse(p.json));
  return slots;
}

const scoringContent=q=>JSON.stringify([q.articleId,q.body,q.options,q.answer]);

async function scoreHashes(rows, digest) {
  const all = [];
  for (const slot of rows) {
    const current = [];
    for (let i = 0; i < slot.length; i += 64) {
      current.push(...await Promise.all(slot.slice(i, i+64).map(q=>digest(scoringContent(q)))));
    }
    all.push(current.join(''));
  }
  return all;
}

export function sameJournalPointer(a,b) {
  return !!a && !!b && a.release === b.release && (a.sequence || 0) === (b.sequence || 0);
}

// Archive and switch only the private journal banks. The checked page contents are
// immutable, so the switch transaction needs only the active pointer and the two archive docs.
export function journalReplacements({db,doc,getDocFromServer,runTransaction,control,pageRef,active,load,verifiedManifest,need,shape,hashOk,digest,count}) {
  const archiveRef = id => doc(db,'site','vipmcq','journalReleases',id);
  const tickets = new WeakSet();
  const historySize = count * 64;
  function checkHashes(list) {
    return Array.isArray(list) && list.length === 3 && list.every(s=>typeof s==='string' && s.length===historySize && /^[a-f0-9]+$/.test(s));
  }
  async function archive(snap, id) {
    const d = snap.data();
    need(shape(d,['manifest','scores']) && checkHashes(d.scores),'A VIP release archive is missing or invalid.');
    const manifest = await verifiedManifest(d.manifest);
    need(manifest.version===1 && manifest.release===id,'The VIP archive does not match its release ID.');
    return {...d,manifest};
  }
  async function getArchive(id) {
    need(hashOk(id),'Invalid VIP release ID.');
    return archive(await getDocFromServer(archiveRef(id)),id);
  }
  async function pages(manifest, check, progress) {
    const work=manifest.groups.flatMap(g=>g.pages.map((_,i)=>({slot:g.slot,page:i+1})));
    const rows=[[],[],[]];
    for (let i=0;i<work.length;i+=CHUNK) {
      check();
      const tasks=work.slice(i,i+CHUNK);
      const values=await Promise.all(tasks.map(p=>load(manifest,p.slot,p.page)));
      check();
      tasks.forEach((p,j)=>rows[p.slot-1].push(...values[j]));
      progress(Math.min(i+CHUNK,work.length),work.length);
    }
    return rows;
  }
  const describe = (m,scores) => ({manifest:{version:1,groups:m.groups,release:m.release},scores});
  function assertSameArchive(actual, expected) {
    need(actual.manifest.release===expected.manifest.release && actual.scores.every((s,i)=>s===expected.scores[i]),'Archive differs from verified question pages. Nothing was switched.');
  }
  async function ensureArchive(d,check) {
    const ref=archiveRef(d.manifest.release);
    await runTransaction(db,async tx=>{
      check();
      const snap=await tx.get(ref);
      check();
      if(snap.exists()) assertSameArchive(await archive(snap,d.manifest.release),d);
      else tx.set(ref,d);
    });
    check();
    assertSameArchive(await getArchive(d.manifest.release),d);
  }
  function diff(oldRows,newRows) {
    return oldRows.map((slot,g)=>{
      need(slot.length===count && newRows[g].length===count,'Question count changed.');
      const counts={changed:0,reattempt:0,retained:0};
      slot.forEach((before,i)=>{
        const after=newRows[g][i];
        need(before.articleId===after.articleId,`Miscellaneous ${g+1}, question ${i+1}: article identity/order changed. Source substitution is not allowed.`);
        if(JSON.stringify(before)===JSON.stringify(after)) return;
        counts.changed++;
        if(scoringContent(before)!==scoringContent(after)) counts.reattempt++;
        else counts.retained++;
      });
      return counts;
    });
  }
  async function requireCurrent(expected) {
    need(sameJournalPointer(await active(),expected),'The active VIP release changed. Close this screen and start again.');
  }
  async function compare(expected,plan,check,progress) {
    check();
    await requireCurrent(expected);
    const oldRows=await pages(expected,check,progress);
    const newer=rowsOf(plan);
    need(plan.manifest.release!==expected.release,'This file is already the active VIP release.');
    const summary=diff(oldRows,newer);
    await requireCurrent(expected);
    check();
    return summary;
  }
  async function stage(expected,plan,check,progress) {
    check();
    await requireCurrent(expected);
    need(plan.manifest.release!==expected.release,'This file is already the active VIP release.');
    const before=await pages(expected,check,(n,t)=>progress('Reading the active release',n,t));
    const newer=rowsOf(plan);
    const summary=diff(before,newer);
    const oldArchive=describe(expected,await scoreHashes(before,digest));
    const newArchive=describe(plan.manifest,await scoreHashes(newer,digest));
    for(let i=0;i<plan.pages.length;i+=CHUNK) {
      check();
      await Promise.all(plan.pages.slice(i,i+CHUNK).map(p=>runTransaction(db,async tx=>{
        check();
        const ref=pageRef(plan.manifest.release,p.slot,p.page), s=await tx.get(ref);
        check();
        if(s.exists()) need(shape(s.data(),['json','hash']) && s.data().hash===p.hash && s.data().json===p.json,'A staged page does not match the reviewed file.');
        else tx.set(ref,{json:p.json,hash:p.hash});
      })));
      progress('Staging private pages',Math.min(i+CHUNK,plan.pages.length),plan.pages.length);
    }
    const readback=await pages(plan.manifest,check,(n,t)=>progress('Verifying staged pages from server',n,t));
    assertSameArchive(describe(plan.manifest,await scoreHashes(readback,digest)),newArchive);
    await ensureArchive(oldArchive,check);
    await ensureArchive(newArchive,check);
    await requireCurrent(expected);
    check();
    return issueTicket(expected,oldArchive,newArchive,summary);
  }
  async function stageRollback(expected,check,progress) {
    check();
    need(expected?.version===2,'There is no prior release to restore.');
    await requireCurrent(expected);
    const oldArchive=await getArchive(expected.release), target=await getArchive(expected.previous);
    const before=await pages(oldArchive.manifest,check,(n,t)=>progress('Verifying the active release',n,t));
    const after=await pages(target.manifest,check,(n,t)=>progress('Verifying the rollback release',n,t));
    assertSameArchive(describe(oldArchive.manifest,await scoreHashes(before,digest)),oldArchive);
    assertSameArchive(describe(target.manifest,await scoreHashes(after,digest)),target);
    const summary=diff(before,after);
    await requireCurrent(expected);
    check();
    return issueTicket(expected,oldArchive,target,summary);
  }
  function issueTicket(expected,oldArchive,target,summary) {
    const ticket=Object.freeze({expected:Object.freeze({...expected}),oldArchive,target,summary});
    tickets.add(ticket);
    return ticket;
  }
  async function activate(ticket,check) {
    check();
    need(tickets.has(ticket),'Verify the private release before switching.');
    const {expected,oldArchive,target}=ticket;
    const sequence=(expected.sequence||0)+1;
    need(Number.isSafeInteger(sequence),'Invalid VIP release sequence.');
    const next={...target.manifest,version:2,sequence,previous:expected.release};
    await runTransaction(db,async tx=>{
      check();
      const s=await tx.get(control), current=await verifiedManifest(s.data());
      need(sameJournalPointer(current,expected),'The active VIP release changed. Nothing was switched.');
      const before=await tx.get(archiveRef(expected.release)), after=await tx.get(archiveRef(next.release));
      assertSameArchive(await archive(before,expected.release),oldArchive);
      assertSameArchive(await archive(after,next.release),target);
      check();
      tx.set(control,next);
    });
    tickets.delete(ticket);
    const result=await active();
    need(sameJournalPointer(result,next),'The pointer switch could not be confirmed. Reopen VIP to verify the active release.');
    return result;
  }
  return {compare,stage,stageRollback,activate,getArchive};
}
