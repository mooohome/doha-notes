// Online Exam participant count. A member writes one record when a round starts on their screen;
// only the admin can read the records. Shown to the admin only, above and below the exam screen.
import { doc, setDoc, serverTimestamp, collection, query, where, getCountFromServer } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

export const ENTRIES = 'examEntries';
const ROUNDS = 24;
const CSS = '.ec-box{max-width:680px;margin:18px auto;background:#fff;border:1px solid #d9e6e3;border-radius:18px;padding:18px;color:#12362d}'
  + '.ec-now{border:2px solid #188554;text-align:center}'
  + '.ec-badge{display:inline-block;font-size:12px;border:1px solid #1d9b8e;color:#1d9b8e;border-radius:20px;padding:2px 10px}'
  + '.ec-now .ec-badge{display:table}'
  + '.ec-box h3{margin:10px 0 4px;font-size:1.2rem}'
  + '.ec-big{font-size:3.4rem;font-weight:800;color:#188554;line-height:1.1;font-variant-numeric:tabular-nums}'
  + '.ec-muted{color:#526660;font-size:.9rem}'
  + '.ec-row{display:flex;justify-content:space-between;align-items:center;padding:10px 2px;border-top:1px solid #e6edf1}'
  + '.ec-row b:last-child{font-size:1.2rem;font-variant-numeric:tabular-nums}';

const time = ms => new Date(ms).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});
const day = ms => new Date(ms).toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'});

// lastRound(ms) -> start of the latest round at or before ms (0 if none). from = when counting began.
export function makeExamCount({db, user, isAdmin, lastRound, from}){
  let timer = null;
  const done = new Map();

  function enter(session){
    const u = user();
    if(!u || isAdmin() || !Number.isSafeInteger(session)) return;
    setDoc(doc(db, ENTRIES, session + '_' + u.uid), {session, uid: u.uid, at: serverTimestamp()}).catch(()=>{});
  }

  async function count(session, fresh){
    if(!fresh && done.has(session)) return done.get(session);
    const n = (await getCountFromServer(query(collection(db, ENTRIES), where('session', '==', session)))).data().count;
    if(Date.now() - session > 15 * 60000) done.set(session, n);
    return n;
  }

  function mount(screen){
    clearInterval(timer);
    if(!screen || !isAdmin()) return;
    screen.parentNode.querySelectorAll('.ec-box').forEach(el => el.remove());
    const top = document.createElement('section'), past = document.createElement('section');
    top.className = 'ec-box ec-now';
    past.className = 'ec-box';
    top.innerHTML = '<style>' + CSS + '</style><span class="ec-badge">Admin only</span><h3>Current online exam</h3><div class="ec-big">–</div><div class="ec-muted">Loading…</div>';
    past.innerHTML = '<span class="ec-badge">Admin only</span><h3>Previous rounds</h3><div></div><div class="ec-muted">Last ' + ROUNDS + ' rounds</div>';
    screen.before(top);
    screen.after(past);
    const big = top.querySelector('.ec-big'), note = top.querySelector('.ec-muted'), list = past.querySelector('h3 + div');
    let shown = null;

    async function paintPast(current){
      const rounds = [];
      for(let t = lastRound(current - 1); t >= from && rounds.length < ROUNDS; t = lastRound(t - 1)) rounds.push(t);
      if(!rounds.length){ list.innerHTML = '<div class="ec-row ec-muted">No earlier rounds counted yet.</div>'; return; }
      const counts = await Promise.all(rounds.map(t => count(t)));
      if(!list.isConnected) return;
      list.innerHTML = rounds.map((t, i) => '<div class="ec-row"><span><b>' + time(t) + '</b> <span class="ec-muted">' + day(t) + '</span></span><b>' + counts[i] + '</b></div>').join('');
    }

    async function refresh(){
      if(!top.isConnected){ clearInterval(timer); return; }
      if(document.visibilityState === 'hidden') return;
      const current = lastRound(Date.now());
      try{
        if(current < from){
          big.textContent = '–';
          note.textContent = 'Counting starts with the next round';
        }else{
          const n = await count(current, true);
          big.textContent = n;
          note.textContent = 'entered the ' + time(current) + ' round';
        }
        if(shown !== current){ await paintPast(current); shown = current; }
      }catch(e){
        note.textContent = 'Could not load the count. Reload to try again.';
      }
    }
    refresh();
    timer = setInterval(refresh, 30000);
  }

  return {enter, mount};
}
