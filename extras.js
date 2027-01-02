/* Home extras (question of the day, what's new, add to home screen) and the
   private My Mistakes / My Progress pages. Answers are stored as question id -> 1/0
   in myStats/{uid}, which only that signed-in user can read. */

const NEWS = [
  ['Question of the Day', 'A new card on Home', 'Jan 1'],
  ['Calculators', 'Airway Assessment and new clinical calculators', 'Dec 31'],
  ['Journals', 'Anesthesia, Critical care and Pain medicine lists', 'Dec 29']];

const SRC={
 ich:['AHA/ASA, Stroke 2026','https://doi.org/10.1161/STR.0000000000000541'],
 last:['ASRA LAST checklist (2020)','https://asra.com/docs/default-source/guidelines-articles/local-anesthetic-systemic-toxicity-rgb.pdf'],
 ana:['Resuscitation Council UK, perioperative anaphylaxis','https://www.resus.org.uk/sites/default/files/2024-01/2526%20AAP%20RCUK%20periop%20anaphylaxis-8C.pdf'],
 mh:['European MH Group guideline (BJA 2024)','https://www.bjanaesthesia.org/article/S0007-0912(24)00597-X/fulltext'],
 das:['Difficult Airway Society guideline (2025)','https://www.bjanaesthesia.org/article/S0007-0912(25)00693-2/fulltext'],
 ssc:['Surviving Sepsis Campaign (2026)','https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026'],
 padis:['SCCM PADIS focused update (2025)','https://www.sccm.org/clinical-resources/guidelines/guidelines/focused-update-padis-guideline'],
 asa:['ASA guideline, local and regional analgesia (2026)','https://journals.lww.com/anesthesiology/fulltext/10.1097/aln.0000000000005790~2026-american-society-of-anesthesiologists-practice']
};
const CARDS=[
 {id:'ana',t:'Anaphylaxis (perioperative, adult)',c:'#b3261e',src:'ana',calc:w=>[['Epinephrine IV bolus','50 mcg'],['Fluid bolus','500–1000 mL'],['No IV access, IM',Math.min(500,10*w)+' mcg']],steps:['Call for help. Stop nonessential surgery.','Remove likely triggers (antibiotic, NMBA, dye, chlorhexidine, latex, colloid).','Epinephrine 50 mcg IV and rapid fluid bolus. Repeat as needed.','100% oxygen. Confirm capnography and the airway.','Poor response: start an epinephrine infusion, involve ICU.','Systolic BP below 50 mm Hg or arrest: start CPR.','Refractory: add norepinephrine or vasopressin. Glucagon 1 mg if on beta-blockers.','Serum tryptase once stable, at 1–4 h and after 24 h. Refer to allergy.']},
 {id:'mh',t:'Malignant hyperthermia',c:'#b55a00',src:'mh',calc:w=>[['Dantrolene per dose',Math.min(300,2*w)+'–'+Math.min(300,2.5*w)+' mg'],['Repeat','every 10 min'],['Chilled IV crystalloid if hyperthermic','2000–3000 mL']],steps:['Stop volatile agents and succinylcholine.','Call for help. Tell the surgeon to stop or postpone.','100% oxygen, high flow, minute ventilation 2–3 times normal.','Switch to TIVA. Remove the vaporizer. Add charcoal filters if available.','Give dantrolene and repeat until ETCO2 below 45 mm Hg with normal ventilation and temperature falling.','Cool; stop cooling below 38.5 °C.','Treat hyperkalemia, acidosis (bicarbonate if pH below 7.2) and arrhythmias.','Monitor at least 24 h. Refer to an MH unit.']},
 {id:'last',t:'Local anesthetic systemic toxicity',c:'#5b3fa0',src:'last',calc:w=>w>=70?[['Lipid 20% bolus','100 mL over 2–3 min'],['Then','250 mL over 15–20 min'],['Maximum',12*w+' mL']]:[['Lipid 20% bolus',Math.round(1.5*w)+' mL over 2–3 min'],['Infusion',+(0.25*w).toFixed(1)+' mL/min'],['Maximum',12*w+' mL']],steps:['Stop the local anesthetic. Call for help and the LAST kit.','Airway and 100% oxygen.','Seizure: benzodiazepine preferred; propofol only in small doses.','Start lipid emulsion early.','Unstable: repeat the bolus and double the infusion.','Epinephrine in small doses (1 mcg/kg or less).','Avoid vasopressin, calcium channel blockers, beta-blockers and more local anesthetic.','Consider cardiopulmonary bypass early.','Continue lipid 15 min or more after stability. Observe.']},
 {id:'cico',t:"Can't intubate, can't oxygenate",c:'#0f2a3d',src:'das',calc:w=>[['Blade','No. 10 scalpel'],['Introducer','Bougie'],['Tube','Cuffed 6.0 mm']],steps:['Declare CICO aloud. Call for help and open the front-of-neck kit.','Ensure full neuromuscular block. Keep trying to oxygenate from above.','Extend the neck. Laryngeal handshake.','Membrane not clearly felt: vertical midline skin incision, then blunt dissection.','Stab through the cricothyroid membrane and turn the blade.','Pass the bougie, railroad the 6.0 cuffed tube, inflate.','Confirm with capnography. Secure the tube.']}];
const GUIDE=[
 {tag:'Critical care',t:'2026 AHA/ASA Spontaneous ICH Guideline: Medication Points',d:'Published online December 2026',b:["Blood pressure: with SBP 140-220 mm Hg, lower to 130-140 mm Hg within 30-60 minutes of starting treatment (Class 1), ideally beginning within 6 hours of onset.","With a hematoma of 30 mL or more, NIHSS 20 or higher, or planned surgery, the same target can be reasonable (Class 2a).","With SBP above 220 mm Hg, lower more gradually (Class 2a).","Ceftriaxone: if ventilation is expected to last over 48 hours, one IV dose within 12 hours of intubation may be considered to lower early VAP risk (Class 2b). No dose is specified. The supporting trial used 2 g, and only about 22% of its patients had ICH.","Antiseizure drugs: no routine prophylaxis without seizures or high-risk EEG findings (Class 3: No Benefit). Prophylaxis may be considered with high-risk EEG (Class 2b). Treat seizures (Class 1).","Tranexamic acid: benefit for functional outcome is uncertain (Class 2b).","Hyperosmolar therapy: the benefit of early prophylactic use on outcomes is not well established. A bolus may be considered to lower ICP temporarily (Class 2b)."],s:'ich'},
 {tag:'Anesthesia',t:'Difficult airway: DAS 2025',d:'Published online November 2025',b:['Videolaryngoscope whenever possible.','Intubation attempts limited to 3+1.','Neuromuscular block used early; oxygenation runs through every plan.','Vertical incision is the default for front-of-neck access when anatomy is uncertain.'],s:'das'},
 {tag:'Critical care',t:'Sepsis and septic shock: SSC 2026',d:'Published March 2026',b:['Antibiotics ideally within 1 hour for shock or probable sepsis.','At least 30 mL/kg crystalloid in the first 3 hours is a conditional suggestion.','MAP target 65 mm Hg; 60–65 mm Hg suggested at age 65 or older.','Peripheral vasopressors rather than waiting for central access.'],s:'ssc'},
 {tag:'Critical care',t:'ICU sedation, delirium, sleep: PADIS update',d:'Published March 2025',b:['Dexmedetomidine suggested over propofol when light sedation or less delirium matters most.','Enhanced mobilization suggested.','Melatonin suggested.'],s:'padis'},
 {tag:'Pain medicine',t:'Regional analgesia: ASA 2026',d:'Published January 2026',b:['Fascial plane blocks strongly recommended for adult open cardiothoracic, mastectomy, abdominal, retroperitoneal and pelvic surgery.','Recommended for minimally invasive abdominal procedures.','Conditional for minimally invasive cardiothoracic surgery and open hernia repair.'],s:'asa'}];

// Only questions the site owner has approved. The newest one dated today or earlier is shown.
const QOTD = [{ from: '2027-01-01',
  q: 'An adult has sudden severe hypotension after induction and you suspect anaphylaxis. IV access is working. What is the initial IV epinephrine bolus?',
  o: ['10 mcg', '50 mcg', '500 mcg', '1 mg'], a: 1,
  e: 'The initial adult bolus is 50 mcg IV, with a rapid 500 to 1000 mL fluid bolus. Start an infusion if the response is poor.',
  src: ['Resuscitation Council UK, perioperative anaphylaxis', 'https://www.resus.org.uk/sites/default/files/2024-01/2526%20AAP%20RCUK%20periop%20anaphylaxis-8C.pdf'] },
  { from: '2027-01-02', q:'A 60 kg adult develops seizures and then ventricular arrhythmia after a nerve block with bupivacaine. What is the initial bolus of 20% lipid emulsion?',o:['30 mL','90 mL','250 mL','420 mL'],a:1,e:'Below 70 kg the bolus is about 1.5 mL/kg over 2 to 3 minutes, followed by about 0.25 mL/kg/min.',src: SRC.last },
  { from: '2027-01-03', q:'Malignant hyperthermia is suspected. What is the initial IV dose of dantrolene, based on actual body weight?',o:['0.25 mg/kg','1 mg/kg','2 to 2.5 mg/kg','10 mg/kg'],a:2,e:'Give 2 to 2.5 mg/kg (up to 300 mg per dose) and repeat every 10 minutes until the crisis is controlled.',src: SRC.mh },
  { from: '2027-01-04', q:'According to the 2025 DAS guideline, what is the maximum number of tracheal intubation attempts before failure is declared?',o:['Two','Three, plus one by a more experienced colleague','Five','No fixed limit while saturation is normal'],a:1,e:'The limit is 3+1 attempts. Failure can be declared earlier, even after the first attempt.',src: SRC.das },
  { from: '2027-01-05', q:'A 72-year-old has septic shock. Which initial mean arterial pressure range does the 2026 Surviving Sepsis Campaign suggest?',o:['50 to 55 mm Hg','60 to 65 mm Hg','75 to 80 mm Hg','80 to 85 mm Hg'],a:1,e:'For adults 65 or older with septic shock, a MAP of 60 to 65 mm Hg is suggested over higher ranges.',src: SRC.ssc },
  { from: '2027-01-06', q:'A ventilated ICU patient needs light sedation and you want to reduce delirium. Which sedative does the 2025 PADIS update suggest over propofol?',o:['Midazolam','Lorazepam','Dexmedetomidine','Ketamine'],a:2,e:'Dexmedetomidine is suggested over propofol when light sedation or less delirium is the priority.',src: SRC.padis },
  { from: '2027-01-07', q:'During treatment of local anesthetic systemic toxicity, what is the maximum recommended dose of 20% lipid emulsion?',o:['3 mL/kg','6 mL/kg','12 mL/kg','30 mL/kg'],a:2,e:'The checklist gives 12 mL/kg as the maximum, and continuing for at least 15 minutes after hemodynamic stability.',src: SRC.last }];

const CSS = `.xw{max-width:760px;margin:0 auto}.xc{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:0 0 12px;text-align:left}
.xc h3{margin:0 0 8px;font-size:17px}.xk{font-size:12px;font-weight:700;letter-spacing:.6px;color:var(--teal);text-transform:uppercase}
.xo{display:block;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;cursor:pointer}.xo.ok{border-color:#1b7f4b;background:#e7f6ee}.xo.no{border-color:#b3261e;background:#fdeceb}
.xb{display:inline-block;background:var(--teal);color:#fff;border:1px solid var(--teal);border-radius:10px;padding:9px 16px;font:inherit;font-size:15px;font-weight:600;cursor:pointer}.xb.g{background:var(--card);color:var(--ink);border-color:var(--line)}.xb:disabled{opacity:.5}
.xm{color:var(--mut);font-size:13px}.xs{font-size:12.5px;color:var(--teal)}
.xr{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line);align-items:center}
.xbar{height:8px;border-radius:9px;background:var(--line);overflow:hidden;margin:4px 0 10px}.xbar i{display:block;height:100%;background:var(--teal)}
.xn{display:inline-block;width:26px;height:26px;border-radius:50%;background:var(--acc);color:#fff;text-align:center;line-height:26px;font-size:13px;font-weight:700;flex:none}
.xstep{display:flex;gap:10px;padding:6px 0}.xtag{display:inline-block;border:1px solid var(--teal);color:var(--teal);border-radius:99px;font-size:11.5px;padding:1px 9px;font-weight:600}
.xch{display:block;width:100%;text-align:left;color:#fff;border:0;border-radius:12px;padding:14px;font:inherit;font-weight:700;margin-bottom:8px;cursor:pointer}
.xdose{display:grid;grid-template-columns:1fr auto;gap:4px 12px;background:var(--bg);border-radius:10px;padding:10px 12px;margin:8px 0;font-size:14px}.xdose b{text-align:right}
.xin{width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;font-size:16px;background:var(--card);color:var(--ink)}
.xsw{width:44px;height:26px;border-radius:99px;border:0;padding:0;background:#c9d6de;position:relative;flex:none;cursor:pointer}.xsw:after{content:"";position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;top:3px;left:3px}.xsw[aria-checked=true]{background:var(--teal)}.xsw[aria-checked=true]:after{left:21px}
.x-rep{margin:10px 0 0}.x-rep textarea{margin-top:8px}
#x-qotd .xk,#x-paper .xk{display:block;background:var(--teal);color:#fff;font-size:18px;font-weight:800;letter-spacing:.04em;padding:11px 14px;border-radius:10px;margin:0 0 12px}
.x-share{position:relative;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.x-share .xb{margin:0}.x-list{position:absolute;left:0;bottom:calc(100% - 6px);width:min(310px,100%);box-sizing:border-box;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:8px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 28px rgba(15,42,61,.24);z-index:5}.x-list[hidden]{display:none}.x-list>*{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;box-sizing:border-box;background:none;border:1px solid var(--line);border-radius:10px;padding:4px;margin:0;font:inherit;font-size:13px;line-height:1.2;font-weight:600;color:var(--teal);text-decoration:none;cursor:pointer}
html.night{filter:invert(.92) hue-rotate(180deg);background:#fff}
html.night header,html.night .authbrand,html.night img,html.night video,html.night iframe,html.night canvas,html.night .foot::after,html.night .xch{filter:invert(1) hue-rotate(180deg)}
html.night header :is(img,video,canvas,iframe),html.night .authbrand img,html.night .xch img{filter:none}
html.big #main,html.big #ivbody,html.big nav{zoom:1.15}`;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

export function makeExtras(site) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  let cacheUid = null, answers = null, picked = null;

  /* ---------- question of the day ---------- */
  const current = () => QOTD.filter(x => x.from <= nyDay()).pop();
  const qKey = x => 'qotd:' + (site.uid() || '') + ':' + x.from;
  function qotdHtml() {
    const x = current(); if (!x) return '';
    const saved = store.get(qKey(x)), done = saved !== null, pick = done ? +saved : picked;
    return '<div class="xw" id="x-qotd"><div class="xc"><div class="xk">Question of the day</div><p style="margin:6px 0 4px"><b>' + esc(x.q) + '</b></p>' +
      x.o.map((o, i) => '<label class="xo ' + (done ? (i === x.a ? 'ok' : i === pick ? 'no' : '') : '') + '"><input type="radio" name="x-q" value="' + i + '"' + (pick === i ? ' checked' : '') + (done ? ' disabled' : '') + '> <b>' + 'ABCD'[i] + '.</b> ' + esc(o) + '</label>').join('') +
      (done ? '<p style="margin:8px 0 4px"><b>' + (pick === x.a ? 'Correct.' : 'Not correct. The answer is ' + 'ABCD'[x.a] + '.') + '</b> ' + esc(x.e) + '</p><a class="xs" href="' + x.src[1] + '" target="_blank" rel="noopener noreferrer">Source: ' + esc(x.src[0]) + '</a><div class="x-rep">' + repButton + '</div>'
        : '<button type="button" class="xb" data-x="submit"' + (pick === null ? ' disabled' : '') + '>Submit</button>') + shareRow('Question of the day: ' + x.q, 'https://doha-anesthesia.com/') + '</div></div>';
  }
  /* Owner rule (Jan 1 2027): the latest paper he sends is the paper of the day. */
  const PAPERS = [
    ['2027-01-01', 'Patient\u2013ventilator asynchronies beyond the waveform', 'https://doi.org/10.1097/MCC.0000000000001446'],
    ['2027-01-02', 'Glucagon-like peptide-1 receptor agonists and anaesthesia: translating emerging evidence into practical peri-operative care', 'https://doi.org/10.1111/anae.70512'],
    ['2027-01-03', 'Pro-Con Debate: Anesthesiologists Should Be Responsible for Treating Preoperative Anemia', 'https://doi.org/10.1213/ANE.0000000000006854']
  ];
  /* Owner rule: the question and the paper change at 12:00 PM New York time, for every viewer. */
  function nyDay() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return new Date(Date.UTC(+p.year, p.month - 1, +p.day - (+p.hour < 12 ? 1 : 0))).toISOString().slice(0, 10);
  }
  function paperHtml() {
    const [day, title, link] = PAPERS.filter(x => x[0] <= nyDay()).pop() || PAPERS[0];
    return '<div class="xw" id="x-paper"><div class="xc" style="margin-top:12px"><div class="xk">Paper of the day</div><p style="margin:6px 0 8px"><b>' + esc(title) + '</b></p><a class="xs" href="' + link + '" target="_blank" rel="noopener noreferrer">Open the paper</a>' + shareRow('Paper of the day: ' + title, 'https://doha-anesthesia.com/paper-' + day + '.html') + '</div></div>';
  }
  /* ---------- share (all signed-in members) ---------- */
  const ua = navigator.userAgent, android = /Android/i.test(ua), apple = /iPhone|iPad|iPod|Macintosh/.test(ua);
  const phoneSheet = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
  function shareRow(text, url) {
    const short = text.length > 220 ? text.slice(0, 217) + '...' : text, e = encodeURIComponent, u = e(url), all = e(text + '\n' + url);
    const subject = text.length > 120 ? text.slice(0, 117) + '...' : text;
    const link = (name, href, blank) => '<a href="' + href + '"' + (blank ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + name + '</a>';
    const app = (name, kind) => '<button type="button" data-x="shareapp" data-app="' + kind + '" data-text="' + esc(text) + '" data-url="' + esc(url) + '">' + name + '</button>';
    return '<div class="x-share"><button type="button" class="xb" data-x="share" aria-expanded="false">Share</button><div class="x-list" hidden>' +
      link('X', 'https://twitter.com/intent/tweet?text=' + e(short) + '&url=' + u, true) +
      link('Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u, true) +
      link('LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u, true) +
      link('Email', 'mailto:?subject=' + e(subject) + '&body=' + e(text + '\n\n' + url)) +
      link('WhatsApp', 'https://wa.me/?text=' + all, true) +
      (android ? link('WhatsApp Business', 'intent://send?text=' + all + '#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end') : app('WhatsApp Business', 'wab')) +
      link('iMessage', (apple ? 'sms:&body=' : 'sms:?body=') + all) +
      app('Messenger', 'msgr') +
      link('Telegram', 'https://t.me/share/url?url=' + u + '&text=' + e(short), true) + '</div></div>';
  }
  function shareApp(b) {
    const { app, text, url } = b.dataset;
    if (phoneSheet()) { navigator.share({ text, url }).catch(() => {}); return; }
    if (app === 'wab') { window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank', 'noopener'); return; }
    navigator.clipboard?.writeText(url).then(() => { b.textContent = 'Messenger (link copied, paste it)'; }).catch(() => {});
    window.open('https://www.messenger.com/', '_blank', 'noopener');
  }
  const newsHtml = () => '<div class="xw"><div class="xc" style="margin-top:14px"><h3>What\'s new</h3>' + NEWS.map(r => '<div class="xr"><span><span class="xtag">' + esc(r[0]) + '</span><br>' + esc(r[1]) + '</span><span class="xm" style="white-space:nowrap">' + r[2] + '</span></div>').join('') + '</div></div>';
  function installHtml() {
    if (window.navigator.standalone || matchMedia('(display-mode: standalone)').matches || store.get('x-install-no')) return '';
    const steps = l => l.map((t, i) => '<div class="xstep"><span class="xn">' + (i + 1) + '</span><div>' + t + '</div></div>').join('');
    return '<div class="xw" id="x-install"><div class="xc"><h3>Add to Home Screen</h3><div class="xm">Open the site like an app.</div><p style="margin:12px 0 4px"><b>iPhone (Safari)</b></p>' +
      steps(['Tap the Share button.', 'Choose “Add to Home Screen”.', 'Tap Add.']) + '<p style="margin:12px 0 4px"><b>Android (Chrome)</b></p>' +
      steps(['Tap the ⋮ menu.', 'Choose “Add to Home screen” or “Install app”.', 'Confirm.']) + '<button type="button" class="xb g" data-x="later">Not now</button></div></div>';
  }
  document.addEventListener('change', e => {
    if (e.target.name !== 'x-q') return;
    picked = +e.target.value; const b = document.querySelector('#x-qotd [data-x="submit"]'); if (b) b.disabled = false;
  });
  document.addEventListener('click', e => {
    const open = e.target.closest('[data-x="share"]')?.nextElementSibling;
    document.querySelectorAll('.x-list:not([hidden])').forEach(l => { if (l !== open) { l.hidden = true; l.previousElementSibling.setAttribute('aria-expanded', 'false'); } });
    const a = e.target.closest('[data-x]'); if (!a) return;
    if (a.dataset.x === 'later') { store.set('x-install-no', '1'); document.getElementById('x-install')?.remove(); }
    if (a.dataset.x === 'submit' && picked !== null) { const x = current(); store.set(qKey(x), String(picked)); picked = null; document.getElementById('x-qotd').outerHTML = qotdHtml(); }
    if (a.dataset.x === 'share') { const l = a.nextElementSibling; l.hidden = !l.hidden; a.setAttribute('aria-expanded', !l.hidden); }
    if (a.dataset.x === 'shareapp') shareApp(a);
    if (a.dataset.x === 'practice') void practice();
    if (a.dataset.x === 'card') openCard(a.dataset.id);
    if (a.dataset.x === 'crisis') openCrisis();
    if (a.dataset.x === 'calcs') { e.preventDefault(); site.calculators(); }
    if (a.dataset.x === 'report') reportForm(a.closest('.x-rep'));
    if (a.dataset.x === 'rcancel') a.closest('.x-rep').innerHTML = repButton;
    if (a.dataset.x === 'rsend') void reportSend(a.closest('.x-rep'), a);
    if (a.dataset.x === 'sw') { const on = a.getAttribute('aria-checked') !== 'true'; a.setAttribute('aria-checked', on); store.set('x-' + a.dataset.k, on ? '1' : '0'); paintDisplay(); }
  });


  /* ---------- crisis cards ---------- */
  const src = k => '<a class="xs" href="' + SRC[k][1] + '" target="_blank" rel="noopener noreferrer">Source: ' + esc(SRC[k][0]) + '</a>';
  function openCrisis() {
    const body = site.open('Crisis cards');
    body.innerHTML = '<div class="xw" style="padding:16px">' + CARDS.map(c => '<button type="button" class="xch" data-x="card" data-id="' + c.id + '" style="background:' + c.c + '">' + esc(c.t) + ' ›</button>').join('') + '<div class="xm">Quick reference only. Follow your local protocol.</div></div>';
  }
  const doses = (c, w) => w > 0 && w <= 400 || c.id === 'cico' ? c.calc(w).map(r => '<span>' + r[0] + '</span><b>' + r[1] + '</b>').join('') : '<span>Enter the weight to see doses.</span><b></b>';
  function openCard(id) {
    const c = CARDS.find(x => x.id === id), w = id === 'last' ? 60 : 70, body = site.open('Crisis cards');
    body.innerHTML = '<div class="xw" style="padding:16px"><button type="button" class="xb g" data-x="crisis" style="margin-bottom:10px">‹ All crisis cards</button><div class="xch" style="background:' + c.c + ';cursor:default">' + esc(c.t) + '</div><div class="xc">' +
      (id === 'cico' ? '' : '<label class="xm" for="x-w">Patient weight (kg)</label><input class="xin" id="x-w" type="number" inputmode="decimal" min="1" max="400" value="' + w + '" data-id="' + id + '">') +
      '<div class="xdose" id="x-dose">' + doses(c, w) + '</div>' + c.steps.map((s, i) => '<div class="xstep"><span class="xn" style="background:' + c.c + '">' + (i + 1) + '</span><div>' + esc(s) + '</div></div>').join('') +
      '<div style="margin-top:8px">' + src(c.src) + '</div><div class="xm">Follow your local protocol.' + (id === 'cico' ? '' : ' <a class="xs" href="#" data-x="calcs">Open dose calculators</a>') + '</div></div></div>';
    body.closest('#itemview').scrollTop = 0;
  }
  document.addEventListener('input', e => {
    if (e.target.id !== 'x-w') return;
    const c = CARDS.find(x => x.id === e.target.dataset.id);
    document.getElementById('x-dose').innerHTML = doses(c, +e.target.value);
  });

  /* ---------- guideline updates ---------- */
  function openGuides() {
    const body = site.open('Guideline updates');
    body.innerHTML = '<div class="xw" style="padding:16px">' + GUIDE.map(g => '<div class="xc"><span class="xtag">' + g.tag + '</span><h3 style="margin-top:8px">' + esc(g.t) + '</h3><div class="xm">' + g.d + '</div><ul style="padding-left:18px;margin:8px 0">' + g.b.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' + src(g.s) + '</div>').join('') + '</div>';
  }

  /* ---------- report an error ---------- */
  const repButton = '<button type="button" class="xb g" data-x="report">⚑ Report an error</button>';
  function reportSlot(container, q) {
    if (!container || !site.uid()) return;
    const div = document.createElement('div'); div.className = 'x-rep'; div.innerHTML = repButton; div._q = q; container.append(div);
  }
  function reportForm(slot) { slot.innerHTML = '<textarea class="xin" rows="3" maxlength="500" aria-label="What is wrong?" placeholder="What is wrong?"></textarea><div style="margin-top:8px;display:flex;gap:8px"><button type="button" class="xb" data-x="rsend">Send</button><button type="button" class="xb g" data-x="rcancel">Cancel</button></div><div class="xm" role="status"></div>'; }
  async function reportSend(slot, button) {
    const text = slot.querySelector('textarea').value.trim(), note = slot.querySelector('[role=status]'), q = slot._q || current();
    if (!text) { note.textContent = 'Write what is wrong first.'; return; }
    button.disabled = true; note.textContent = 'Sending...';
    try {
      await site.report({ text: text.slice(0, 500), stem: String(q.stem || q.q).slice(0, 3000), options: (q.options || q.o || []).slice(0, 8).map(o => String(o).slice(0, 600)) });
      slot.innerHTML = '<div class="xm">Sent. Thank you.</div>';
    } catch { button.disabled = false; note.textContent = 'Could not send. Please try again.'; }
  }
  function adminReports(body, rows, actions) {
    const wrap = document.createElement('div'); wrap.style.padding = '16px 16px 0';
    wrap.innerHTML = rows.map(r => '<div class="xc" data-rid="' + r.id + '"><span class="xtag">Question report</span><p style="margin:8px 0 4px"><b>' + esc(r.name) + '</b> <span class="xm">' + esc(r.when) + '</span></p><p style="margin:0 0 6px">' + esc(r.text) + '</p><div class="xm">Question: “' + esc(r.stem.slice(0, 90)) + (r.stem.length > 90 ? '…' : '') + '”</div><div class="x-full" hidden style="margin-top:8px"><p><b>' + esc(r.stem) + '</b></p>' + r.options.map((o, i) => '<div>' + 'ABCDEFGH'[i] + '. ' + esc(o) + '</div>').join('') + '</div><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="xb" data-r="open">Open question</button><button type="button" class="xb g" data-r="reply">Reply</button><button type="button" class="xb g" data-r="del">Delete</button></div><div class="x-reply"></div></div>').join('');
    wrap.addEventListener('click', async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      const card = b.closest('[data-rid]'), r = rows.find(x => x.id === card.dataset.rid), box = card.querySelector('.x-reply');
      if (b.dataset.r === 'open') { const f = card.querySelector('.x-full'); f.hidden = !f.hidden; }
      if (b.dataset.r === 'reply') box.innerHTML = '<textarea class="xin" rows="3" maxlength="500" style="margin-top:8px" placeholder="Your reply. Only this sender can read it."></textarea><button type="button" class="xb" data-r="send" style="margin-top:6px">Send reply</button><span class="xm"></span>';
      if (b.dataset.r === 'send') { const t = box.querySelector('textarea').value.trim(); if (!t) return; b.disabled = true; try { await actions.reply(r.uid, t); box.innerHTML = '<div class="xm">Reply sent.</div>'; } catch { b.disabled = false; box.querySelector('span').textContent = ' Could not send.'; } }
      if (b.dataset.r === 'del') { if (b.textContent !== 'Tap again to delete') { b.textContent = 'Tap again to delete'; return; } try { await actions.remove(r.id); card.remove(); } catch { b.textContent = 'Could not delete'; } }
    });
    body.prepend(wrap);
  }

  /* ---------- display ---------- */
  const paintDisplay = () => { for (const k of ['night', 'big']) document.documentElement.classList.toggle(k, store.get('x-' + k) === '1'); };
  paintDisplay();
  function displayInto(container) {
    const div = document.createElement('div'); div.className = 'xc'; div.style.marginTop = '18px';
    div.innerHTML = '<h3>Display</h3>' + [['night', 'Night mode'], ['big', 'Bigger text']].map(x => '<div class="xr"><span>' + x[1] + '</span><button type="button" class="xsw" role="switch" aria-label="' + x[1] + '" aria-checked="' + (store.get('x-' + x[0]) === '1') + '" data-x="sw" data-k="' + x[0] + '"></button></div>').join('');
    container.prepend(div);
  }

  /* ---------- private answer record ---------- */
  async function record(list) {
    const uid = site.uid(); if (!uid) return;
    const rows = await Promise.all(list.map(async ([q, good]) => [await site.idOf(q), good ? 1 : 0]));
    const a = {}; rows.forEach(([id, v]) => { if (id) a[id] = v; });
    if (!Object.keys(a).length || site.uid() !== uid) return;
    if (cacheUid === uid && answers) Object.assign(answers, a);
    await site.save(uid, a);
  }
  const answered = list => { record(list).catch(() => {}); };
  async function load() {
    const uid = site.uid(); if (!uid) throw Error('signed out');
    if (cacheUid !== uid || !answers) { answers = await site.load(uid); cacheUid = uid; }
    const bank = site.bank(), ids = await Promise.all(bank.map(r => site.idOf(r.q)));
    if (site.uid() !== uid) throw Error('signed out');
    const seen = new Set(), rows = [];
    bank.forEach((r, i) => { const id = ids[i]; if (id && !seen.has(id) && id in answers) { seen.add(id); rows.push({ ...r, ok: answers[id] === 1 }); } });
    return rows;
  }
  async function page(title, draw) {
    const uid = site.uid(), body = site.open(title);
    body.innerHTML = '<div class="loading">Loading...</div>';
    const token = String(Math.random()); body.dataset.x = token;
    try {
      const rows = await load();
      if (body.dataset.x === token && site.uid() === uid && site.title() === title) draw(body, rows);
    } catch {
      if (body.dataset.x === token && site.title() === title) body.innerHTML = '<div class="err">Could not load this page. Please try again.</div>';
    }
  }
  const wrongRows = rows => rows.filter(r => !r.ok && !site.inExam(r.q));
  const openMistakes = () => page('My Mistakes', (body, rows) => {
    const n = wrongRows(rows).length;
    body.innerHTML = '<div class="xw" style="padding:16px"><div class="xc"><h3>My Mistakes</h3><div class="xm">Only you see this. Questions you answer wrong come back here until you get them right.</div>' +
      (n ? '<div class="xr"><span>' + n + (n === 1 ? ' question' : ' questions') + ' to review</span><button type="button" class="xb" data-x="practice">Practice now</button></div>'
        : '<p style="margin:10px 0 0">Nothing to review. Answer MCQ questions and any you miss will appear here.</p>') + '</div></div>';
  });
  async function practice() {
    let rows; try { rows = wrongRows(await load()).slice(0, 10); } catch { return; }
    if (!rows.length) return openMistakes();
    const set = { questions: rows.map(r => ({ ...r.q, options: r.q.options.slice(), wrong: r.q.wrong || {} })) };
    const body = site.open('My Mistakes');
    body.innerHTML = site.quizset({ quizset: set });
    body.querySelectorAll('.qcard').forEach(c => { c._d = set; });
    site.media(body);
  }
  const openProgress = () => page('My Progress', (body, rows) => {
    const by = new Map();
    rows.forEach(r => { const s = r.sub || 'Online Exam', v = by.get(s) || [0, 0]; v[0] += r.ok ? 1 : 0; v[1]++; by.set(s, v); });
    const subjects = [...by].map(([s, v]) => [s, Math.round(100 * v[0] / v[1]), v[1]]).sort((a, b) => a[0].localeCompare(b[0]));
    const total = rows.length, right = rows.filter(r => r.ok).length;
    let h = '<div class="xw" style="padding:16px"><div class="xc"><h3>My Progress</h3><div class="xm">Only you see this. Counted from January 1, 2027, by your latest answer to each question.</div><div class="xr"><span>Questions done</span><b>' + total + '</b></div><div class="xr"><span>Score</span><b>' + (total ? Math.round(100 * right / total) + '%' : '—') + '</b></div></div>';
    if (subjects.length) {
      const weak = subjects.slice().sort((a, b) => a[1] - b[1])[0];
      h += '<div class="xc">' + subjects.map(s => '<div class="xr" style="border:0;padding:2px 0"><span>' + esc(s[0]) + ' <span class="xm">(' + s[2] + ')</span></span><b>' + s[1] + '%</b></div><div class="xbar"><i style="width:' + s[1] + '%"></i></div>').join('') + (subjects.length > 1 && weak[1] < 100 ? '<div class="xm">Weakest: ' + esc(weak[0]) + '.</div>' : '') + '</div>';
    }
    body.innerHTML = h + '</div>';
  });

  return { homeTop: () => qotdHtml() + paperHtml(), homeBottom: () => newsHtml() + installHtml(), answered, openMistakes, openProgress, openCrisis, openGuides, reportSlot, adminReports, displayInto };
}
