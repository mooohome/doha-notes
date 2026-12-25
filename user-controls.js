// Per-user site controls: restrict, block, end session. Profile and data are never deleted.
export const CONTROLS = 'siteControls';
export function accessState(control, authTimeSec){
  const state = control && ['restricted','blocked'].includes(control.state) ? control.state : 'active';
  const ended = control && control.endedAt && control.endedAt.toMillis ? control.endedAt.toMillis() : 0;
  return {state, ended: !!ended && !(authTimeSec*1000 > ended)};
}
export const ACTIONS = {
  restrict:   {label:'Restrict',     ask:'They stay signed in but see only the free sections until you remove the restriction.'},
  unrestrict: {label:'Unrestrict',   ask:'Their usual access comes back.'},
  block:      {label:'Block',        ask:'They cannot open this site until you unblock them. Their profile and data stay.'},
  unblock:    {label:'Unblock',      ask:'They can use the site again.'},
  end:        {label:'End session',  ask:'They are signed out of this site. They can sign in again with the same email and password.'}
};
export function controlPatch(action){
  if(action==='restrict') return {state:'restricted'};
  if(action==='block') return {state:'blocked'};
  if(action==='unrestrict'||action==='unblock') return {state:'active'};
  return {endedNow:true};
}
const BADGE = {active:['Active','#e6f4ea','#1e6b34'], restricted:['Restricted','#fff3d6','#8a5a00'], blocked:['Blocked','#fde7e7','#a11d1d']};
export function controlsRow(uid, state, esc){
  const b = BADGE[state] || BADGE.active;
  const btn = (a, extra='') => '<button type="button" class="ucbtn'+extra+'" data-uc="'+a+'" data-uid="'+esc(uid)+'">'+ACTIONS[a].label+'</button>';
  return '<div class="ucstate"><span style="background:'+b[1]+';color:'+b[2]+'">'+b[0]+'</span></div><div class="ucrow">'
    + (state==='blocked' ? btn('unblock') : btn(state==='restricted'?'unrestrict':'restrict') + btn('block',' ucred'))
    + (state==='blocked' ? '' : btn('end'))
    + '<button type="button" class="ucbtn ucdel" data-udel="1" data-uid="'+esc(uid)+'">Delete</button>'
    + '</div>';
}
export function confirmHtml(uid, action, name, esc){
  return '<div class="ucask" role="alertdialog"><b>'+ACTIONS[action].label+' '+esc(name)+'?</b><p>'+ACTIONS[action].ask+'</p><button type="button" class="ucbtn ucgo" data-ucyes="'+action+'" data-uid="'+esc(uid)+'">Yes, '+ACTIONS[action].label.toLowerCase()+'</button><button type="button" class="ucbtn" data-ucno="1">Cancel</button></div>';
}
export function deleteAskHtml(uid, step, name, email, esc){
  const text = step===1
    ? 'This permanently removes their sign-in, profile, ID, saved quizzes, invitations and messages. They can only come back by registering again as a new user.'
    : 'Last check. This cannot be undone and nothing can be recovered.';
  return '<div class="ucask ucdanger" role="alertdialog"><b>'+(step===1?'Delete '+esc(name)+'?':'Delete '+esc(email||name)+' forever?')+'</b><p>'+text+'</p><button type="button" class="ucbtn ucred'+(step===2?' ucfinal':'')+'" data-udel="'+(step+1)+'" data-uid="'+esc(uid)+'">'+(step===1?'Continue':'Yes, delete forever')+'</button><button type="button" class="ucbtn" data-ucno="1">Cancel</button></div>';
}
export const CONTROLS_CSS = '.ucbtn.ucdel{border-color:#a11d1d;color:#a11d1d;margin-left:auto}.ucbtn.ucred.ucfinal{background:#a11d1d;border-color:#a11d1d;color:#fff}.ucstate span{display:inline-block;margin-top:6px;border-radius:20px;padding:2px 10px;font-size:12px;font-weight:600}.ucrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.ucbtn{background:none;border:1px solid #1d6fb8;color:#1d6fb8;border-radius:8px;padding:8px 14px;font:inherit;font-size:14px}.ucbtn.ucred{border-color:#c0392b;color:#c0392b}.ucbtn.ucgo{background:#1d6fb8;color:#fff}.ucask{margin-top:10px;border-top:1px solid #dde5ea;padding-top:10px}.ucask p{margin:6px 0 10px;font-size:14px}.ucask .ucbtn{margin-right:8px}';
