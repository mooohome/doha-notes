// Saved-quiz cards, resume-later drafts and partner invitations. Results stay in each user's own quizzes/{uid}/runs.
export const INVITES = 'quizInvites';
export const LINKS = 'quizLinks';
// Profile ID: 8 digits, unique per account (enforced by the database rules). Assigned IDs start with 2; the admin's is fixed.
export const ADMIN_PID = '19811990';
export function newPid(){
  return '2'+String(crypto.getRandomValues(new Uint32Array(1))[0]%10000000).padStart(7,'0');
}
// Partners can be given as emails or Profile IDs.
export function parseEmails(text){
  const all=String(text||'').split(/[\s,;]+/).map(s=>s.trim()).filter(Boolean), good=[], bad=[];
  for(const t of all){
    if(/^[0-9]{8}$/.test(t)) good.push(t);
    else if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length<=120) good.push(t.toLowerCase());
    else bad.push(t);
  }
  return {emails:[...new Set(good)].slice(0,10), bad};
}
export function topicsOf(subs){
  const top=[...new Set((subs||[]).map(s=>String(s).split(' > ')[0]))];
  return top.length>3 ? top.slice(0,3).join(', ')+' +'+(top.length-3)+' more' : top.join(', ');
}
export function blockFromKeys(keys, pool){
  const byKey=new Map(pool.map(q=>[q.k,q]));
  const qs=(keys||[]).map(k=>byKey.get(k));
  return qs.length && qs.every(Boolean) ? qs : null;
}
// Question numbers grouped by the set they come from: "Set title: 3, 7, 12".
export function numbersText(keys, pool){
  const byKey=new Map(pool.map(q=>[q.k,q])), groups=new Map(), other=[];
  for(const k of keys||[]){
    const q=byKey.get(k); if(!q) continue;
    const m=/#(\d+)$/.exec(k);
    if(!m||k.startsWith('it:')){ other.push(String(q.stem).split('\n')[0]); continue; }
    if(!groups.has(q.src)) groups.set(q.src,[]);
    groups.get(q.src).push(+m[1]+1);
  }
  return [...groups].map(([src,n])=>src+': '+n.sort((a,b)=>a-b).join(', ')).concat(other).join('\n');
}
const when = at => { const d=at&&at.toDate?at.toDate():null; return d ? d.toLocaleDateString('en-US',{month:'short',day:'numeric'}) : ''; };
export const CSS = '.qcardx{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0}.qcx-top{display:flex;gap:12px;align-items:center}.qcx-info{flex:1;min-width:0}.qcx-title{font-weight:700}.qcx-meta{color:var(--mut);font-size:13px;margin-top:2px}.qcx-ring{flex:none;width:62px;height:62px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--teal) calc(var(--p)*1%),#e3ebf1 0)}.qcx-ring i{width:50px;height:50px;border-radius:50%;background:#fff;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:14px;color:var(--acc)}.qcx-acts{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}.qcx-btn{flex:1;min-width:64px;border:1px solid #bfd5ce;background:#f3f8f6;color:#144735;border-radius:8px;padding:8px 4px;font:inherit;font-size:13px}.qcx-btn.main{background:var(--teal);border-color:var(--teal);color:#fff;font-weight:600}.qcx-btn.red{border-color:#e0b4b4;color:#b3261e;background:#fff}.qcx-panel{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}.qcx-inv{background:#eef8f4;border:2px solid var(--teal);border-radius:14px;padding:12px 14px;margin:10px 12px}';
export function cardHtml(c, esc){
  const draft=!!c.draft, answered=draft?(c.picks||[]).filter(p=>p>=0).length:0;
  const total=draft?c.count:c.total, value=draft?answered:c.score, pct=total?Math.round(value/total*100):0;
  const b=(act,label,cls)=>'<button type="button" class="qcx-btn'+(cls?' '+cls:'')+'" data-qc="'+act+'">'+label+'</button>';
  return '<div class="qcardx" data-id="'+esc(c._id)+'" data-kind="'+(draft?'draft':'run')+'"><div class="qcx-top"><div class="qcx-info"><div class="qcx-title">'+esc(c.title||'Quiz')+'</div><div class="qcx-meta">'+total+' questions'+(when(c.at)?' · '+when(c.at):'')+(draft?' · Not finished':'')+'</div><div class="qcx-meta">'+esc(topicsOf(c.subs))+'</div></div><div class="qcx-ring" style="--p:'+pct+'" aria-label="'+(draft?'Answered ':'Score ')+value+' of '+total+'"><i>'+value+'/'+total+'</i></div></div><div class="qcx-acts">'
    +(draft?b('continue','Resume','main'):b('open','Review','main'))
    +(draft?'':b('download','Download'))+b('copy','Copy')+b('rename','Edit name')+b('invite','Share')+b('delete','Delete','red')+'</div></div>';
}
export function invitePanel(){
  return '<div class="qcx-panel"><label class="plab">Invite partners: their email or Profile ID (separate several with commas, up to 10)</label><input class="in" data-qc-emails type="text" autocomplete="off" autocapitalize="off" placeholder="friend@example.com, 28213067"><button type="button" class="go" data-qc="send">Send invitation</button><div class="amsg" data-qc-msg role="status"></div><label class="plab">Or share a link (WhatsApp or anywhere)</label><div data-qc-link><button type="button" class="qcx-btn" style="width:100%" data-qc="mklink">Get link</button></div><div class="qcx-meta">Anyone signed in with Full Access can open it.</div></div>';
}
export function linkHtml(url, esc){
  return '<input class="in" data-qc-url readonly value="'+esc(url)+'"><div class="qcx-acts"><button type="button" class="qcx-btn main" data-qc="copylink">Copy link</button><a class="qcx-btn" style="text-decoration:none;text-align:center" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('Solve this quiz with me: '+url)+'">WhatsApp</a></div>';
}
export function linkedHtml(l, esc){
  return '<div class="qcx-inv"><b>'+esc(l.fromName||'A colleague')+' shared a quiz with you</b><div class="qcx-meta">'+Number(l.count)+' questions · '+esc(topicsOf(l.subs))+'</div><div class="qcx-meta">The timer starts when you accept. Only you see your score.</div><div class="qcx-acts"><button type="button" class="qcx-btn main" data-link-act="accept">Accept and start</button><button type="button" class="qcx-btn" data-link-act="close">Not now</button></div><div class="amsg" role="status"></div></div>';
}
export function inviteHtml(inv, esc){
  return '<div class="qcx-inv" data-inv="'+esc(inv._id)+'"><b>'+esc(inv.fromName||inv.fromEmail)+' invited you to a quiz</b><div class="qcx-meta">'+esc(inv.fromEmail)+' · '+Number(inv.count)+' questions · '+esc(topicsOf(inv.subs))+'</div><div class="qcx-meta">The timer starts when you accept. Only you see your score.</div><div class="qcx-acts"><button type="button" class="qcx-btn main" data-inv-act="accept">Accept and start</button><button type="button" class="qcx-btn" data-inv-act="decline">Decline</button></div><div class="amsg" role="status"></div></div>';
}
export function downloadHtml(r, esc){
  const L='ABCDEFGH';
  return '<!doctype html><meta charset="utf-8"><title>'+esc(r.title)+'</title><body style="font-family:sans-serif;max-width:720px;margin:auto;padding:16px"><h2>'+esc(r.title)+'</h2><p>Score '+r.score+' / '+r.total+'</p>'
  +(r.questions||[]).map((q,i)=>'<h4>'+(i+1)+'. '+esc(q.s)+'</h4><ul style="list-style:none;padding:0">'+q.o.map((o,j)=>'<li>'+L[j]+'. '+esc(o)+(j===q.a?' <b>(correct)</b>':'')+(j===(r.picks||[])[i]?' (your answer)':'')+'</li>').join('')+'</ul>'+(q.w?'<p>'+esc(q.w)+'</p>':'')).join('')+'</body>';
}
