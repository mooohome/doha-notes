const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];
const collator = new Intl.Collator('en', {sensitivity:'base', numeric:true});
export const PAGE_SIZE = 12;
export function topicLetter(title) {
  const first = String(title ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/^[\p{P}\p{S}\s]+/u, '').match(/^[A-Za-z]/);
  return first ? first[0].toUpperCase() : '#';
}
export function topicPage(entries, letter, requested = 1) {
  const matches = entries.filter(x => topicLetter(x.title) === letter)
    .sort((a,b) => collator.compare(a.title,b.title) || collator.compare(a.where,b.where));
  const pages = Math.ceil(matches.length / PAGE_SIZE);
  const page = Math.max(1, Math.min(requested, pages || 1));
  const start = (page - 1) * PAGE_SIZE;
  return {page, pages, start, count:matches.length, rows:matches.slice(start, start + PAGE_SIZE)};
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function button(cls, name) {
  const b = el('button', cls, name);
  b.type = 'button';
  return b;
}
export function mountTopicLetters(root, onLetter) {
  const title = el('h2', 'ti-bar-title', 'Browse topics A–Z');
  const bar = el('div', 'ti-letters');
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','First letter of topic title');
  const buttons = LETTERS.map(letter => {
    const b = button('ti-letter', letter === '#' ? 'Other' : letter);
    if (letter === '#') b.setAttribute('aria-label','Other: numbers and non-Latin titles');
    b.addEventListener('click', () => onLetter(letter));
    bar.append(b);
    return b;
  });
  root.replaceChildren(title, bar);
  return letter => buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(LETTERS[i] === letter)));
}
export function drawTopicResults(root, {letter, entries, page=1, status='ready', onPage, onOpen}) {
  const result = topicPage(entries, letter, page);
  const heading = el('h2', 'ti-result-title', letter === '#' ? 'Other titles' : `Topics starting with ${letter}`);
  heading.tabIndex = -1;
  const finish = result.start + result.rows.length;
  let label = result.count ? `Showing ${result.start+1}–${finish} of ${result.count} ${result.count === 1 ? 'item' : 'items'}` : '';
  if (status === 'loading') label = label ? `${label} · More titles are loading…` : 'Loading titles…';
  if (status === 'partial') label = label ? `${label} · Some titles could not load.` : 'Some titles could not load.';
  if (!label) label = 'No matching titles.';
  const summary = el('p', 'ti-count', label);
  summary.setAttribute('role','status');
  const list = el('ul', 'ti-results');
  for (const entry of result.rows) {
    const li = el('li');
    const b = button('ti-row');
    const text = el('span', 'ti-row-text');
    const title = el('bdi','ti-row-title',entry.title);
    const where = el('bdi','ti-row-where',entry.where);
    const arrow = el('span', 'ti-chevron', '›');
    arrow.setAttribute('aria-hidden','true');
    text.append(title,where); b.append(text,arrow);
    b.addEventListener('click', () => onOpen(entry,b));
    li.append(b); list.append(li);
  }
  root.replaceChildren(heading, summary);
  if (result.rows.length) root.append(list);
  if (result.pages > 1) {
    const pager = el('div','ti-pager');
    const prev = button('ti-page', 'Previous');
    const next = button('ti-page', 'Next');
    prev.disabled = result.page === 1;
    next.disabled = result.page === result.pages;
    prev.addEventListener('click', () => onPage(result.page - 1));
    next.addEventListener('click', () => onPage(result.page + 1));
    pager.append(prev, el('span', '', `Page ${result.page} of ${result.pages}`), next);
    root.append(pager);
  }
  return {page:result.page, heading};
}
