// Presence for the admin's Users list. Each signed-in user writes only presence/{own uid}; only the admin reads.
export const PRESENCE = 'presence';
export const BEAT_MS = 120000;          // one write every 2 minutes while the page is visible
export const LIVE_MS = 5 * 60000;       // older than this counts as gone (tab killed, phone asleep)
export function presenceTracker(write){
  let timer = null, on = false, last = false;
  const send = v => { last = v; return Promise.resolve(write(v)).catch(()=>{}); };
  const run = () => { clearInterval(timer); send(true); timer = setInterval(()=>send(true), BEAT_MS); };
  const vis = () => { if(!on) return; if(document.visibilityState==='hidden'){ clearInterval(timer); if(last) send(false); } else run(); };
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('pagehide', ()=>{ if(on && last){ clearInterval(timer); send(false); } });
  window.addEventListener('pageshow', e=>{ if(on && e.persisted) run(); });
  return {
    start(){ if(on) return; on = true; if(document.visibilityState!=='hidden') run(); },
    // call before sign-out, while the user may still write
    stop(){ const was = on && last; on = false; clearInterval(timer); return was ? send(false) : Promise.resolve(); }
  };
}
export function presenceText(p, now = Date.now()){
  const t = p && p.lastSeen && p.lastSeen.toMillis ? p.lastSeen.toMillis() : 0;
  if(!t) return {live:false, text:'Not seen yet'};
  if(p.online && now - t < LIVE_MS) return {live:true, text:'Live now'};
  const d = new Date(t), time = d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const day = d.toDateString()===new Date(now).toDateString() ? 'Today'
    : d.toLocaleDateString('en-US', d.getFullYear()===new Date(now).getFullYear()?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'}) + ',';
  return {live:false, text:'Last seen ' + day + ' ' + time};
}
export const PRESENCE_CSS = '.upres{margin-top:4px;font-size:13px;color:#5b6b78}.upres.live{color:#1e8e3e;font-weight:600}.upres.live:before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:#1e8e3e;margin-right:6px}';
