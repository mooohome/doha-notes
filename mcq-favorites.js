export const FAVORITES_PROFILE_KEY = 'a_mcqFavoritesV1';
const idPattern = /^[0-9a-f]{32}$/;
const clean = value => String(value ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
export const questionStemKey = q => clean(q?.stem).toLowerCase();
const encoder = new TextEncoder();
const identityByQuestion = new WeakMap();

// Content identity is independent of bank position and answer choice order.
// Explanations, answers, images, and stems are never copied into a profile.
export function favoriteQuestionId(q) {
  if (!q || !questionStemKey(q) || !Array.isArray(q.options) || q.options.length < 2) return Promise.resolve(null);
  if (!identityByQuestion.has(q)) {
    const identity = JSON.stringify([questionStemKey(q), q.options.map(option => clean(option).toLowerCase()).sort()]);
    identityByQuestion.set(q, crypto.subtle.digest('SHA-256', encoder.encode(identity)).then(hash =>
      Array.from(new Uint8Array(hash).slice(0, 16), n => n.toString(16).padStart(2, '0')).join('')));
  }
  return identityByQuestion.get(q);
}

export function makeFavorites({uid, listen, write, onChange, say}) {
  let owner = null, unsubscribe = null, version = 0, state = 'idle', saved = new Set();
  const pending = new Map(), attached = new Map();
  function reset() {
    version++;
    unsubscribe?.();
    unsubscribe = null;
    owner = null;
    state = 'idle';
    saved.clear();
    pending.clear();
    attached.clear();
  }
  function paint(button, key) {
    const pressed = pending.has(key) ? pending.get(key) : saved.has(key);
    button.disabled = state !== 'ready' || !key || pending.has(key);
    button.setAttribute('aria-pressed', String(pressed));
    if (pending.has(key)) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
    button.title = state === 'error' ? 'Favorites are unavailable. Open Favorites to retry.' : pressed ? 'Remove from Favorites' : 'Add to Favorites';
  }
  function changed() {
    for (const [button, key] of attached) {
      if (button.isConnected) paint(button, key);
      else attached.delete(button);
    }
    onChange();
  }
  function start(retry = false) {
    const current = uid();
    if (!current) { if (owner) reset(); return; }
    if (current !== owner) { reset(); owner = current; }
    if (state !== 'idle' && !(retry && state === 'error')) return;
    const token = ++version;
    state = 'loading';
    unsubscribe?.();
    try {
      unsubscribe = listen(current, values => {
        if (token !== version || uid() !== current) return;
        saved = new Set(Array.isArray(values) ? values.filter(value => typeof value === 'string' && idPattern.test(value)) : []);
        state = 'ready';
        changed();
      }, () => {
        if (token !== version || uid() !== current) return;
        state = 'error';
        saved.clear();
        changed();
      });
    } catch {
      state = 'error';
      queueMicrotask(changed);
    }
  }
  async function toggle(key) {
    if (!idPattern.test(key) || !owner || owner !== uid() || state !== 'ready' || pending.has(key)) return false;
    const versionAtClick = version, who = owner, wants = !saved.has(key);
    pending.set(key, wants);
    changed();
    try {
      await write(who, key, wants);
      if (versionAtClick !== version || uid() !== who) return false;
      if (wants) saved.add(key); else saved.delete(key);
      say(wants ? 'Added to Favorites.' : 'Removed from Favorites.');
      return true;
    } catch {
      if (versionAtClick === version && uid() === who) say('Could not update Favorites. Try again.');
      return false;
    } finally {
      if (versionAtClick === version && uid() === who) { pending.delete(key); changed(); }
    }
  }
  function mount(container, question, label = 'Favorite question') {
    if (!container || !question || !uid()) return;
    start();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mf-star';
    button.setAttribute('aria-label', label);
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true'); icon.classList.add('mf-heart-icon');
    const heart = document.createElementNS(icon.namespaceURI,'path');
    heart.setAttribute('d','M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.3 1-1a5.5 5.5 0 0 0 0-7.8z');
    icon.append(heart); button.append(icon);
    container.append(button);
    paint(button, null);
    const who = owner, token = version;
    favoriteQuestionId(question).then(key => {
      if (!key || who !== uid() || token !== version || !button.isConnected) return;
      attached.set(button, key);
      paint(button, key);
      button.addEventListener('click', () => { void toggle(key); });
    }).catch(() => { button.title = 'Favorites are unavailable for this question.'; });
  }
  return {start, reset, mount, toggle, state: () => uid() === owner ? state : 'idle', ids: () => uid() === owner ? Array.from(saved) : [], busy: key => pending.has(key)};
}
