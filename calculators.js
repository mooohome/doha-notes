/* Calculators for anesthesia, critical care, pain and emergency medicine.
   Formulas are standard published ones. For education only: check results before clinical use. */
(function(){
var C = [];
function add(c){ C.push(c); }
function r1(x){ return Math.round(x*10)/10; }
function r2(x){ return Math.round(x*100)/100; }
function r0(x){ return Math.round(x); }
function ok(){ for(var i=0;i<arguments.length;i++){ if(typeof arguments[i]!=='number' || !isFinite(arguments[i])) return false; } return true; }

/* score-type calculators: every field is a select with points, or a checkbox worth `pts` */
function score(o){
  var fields = o.items.map(function(it, i){
    if(it.opts) return {k:'f'+i, label:it.label, t:'s', opts:it.opts.map(function(p){ return [p[0], String(p[1])]; })};
    return {k:'f'+i, label:it.label, t:'c', pts:it.pts};
  });
  add({id:o.id, title:o.title, cat:o.cat, desc:o.desc, fav:o.fav, fields:fields, note:o.note,
    calc:function(v){
      var s = 0;
      o.items.forEach(function(it, i){
        var x = v['f'+i];
        if(it.opts) s += (+x||0); else if(x) s += it.pts;
      });
      var res = o.interpret(s, v);
      return {main: o.fmt?o.fmt(s):(o.label||'Score')+': '+s, lines: res.lines||[], note: res.note};
    }});
}

var CAT = {an:'Anesthesia', cc:'Critical care', pain:'Pain', em:'Emergency medicine'};

/* ---------- ANESTHESIA ---------- */
add({id:'intraop-fluid', title:'Intraoperative Fluid Dosing in Adult Patients', cat:'Anesthesia', fav:1,
  desc:'Estimates the intravenous fluid to give during surgery: maintenance (4-2-1 rule), fasting deficit, surgical (third space) loss and blood loss replacement.',
  fields:[
    {k:'wt', label:'Weight', t:'n', unit:'kg', min:1},
    {k:'npo', label:'Fasting time (hours without oral fluid)', t:'n', unit:'h', min:0},
    {k:'tr', label:'Tissue trauma of the operation (third space loss)', t:'s', opts:[['Minimal (e.g. hernia, laparoscopy): 2 mL/kg/h','2'],['Moderate (e.g. cholecystectomy): 4 mL/kg/h','4'],['Severe (e.g. bowel resection, major abdominal): 6 mL/kg/h','6']]},
    {k:'ebl', label:'Estimated blood loss', t:'n', unit:'mL', min:0},
    {k:'rep', label:'Blood loss replaced with', t:'s', opts:[['Crystalloid (3 mL per 1 mL lost)','3'],['Colloid (1 mL per 1 mL lost)','1']]}
  ],
  calc:function(v){
    var w=v.wt, h=v.npo, t=+v.tr, e=v.ebl||0, rp=+v.rep;
    if(!ok(w,h)) return null;
    var m = w<=10 ? 4*w : w<=20 ? 40+2*(w-10) : 60+(w-20);
    var def = m*h, tp = t*w, bl = e*rp;
    var first = m + def/2 + tp, nxt = m + def/4 + tp;
    return {main:'Maintenance: '+r0(m)+' mL/h', lines:[
      'Fasting deficit: '+r0(def)+' mL (maintenance x fasting hours)',
      'Third space loss: '+r0(tp)+' mL/h',
      'Blood loss replacement: '+r0(bl)+' mL',
      'Hour 1 (give half of the deficit): '+r0(first)+' mL',
      'Hour 2 and hour 3 (a quarter of the deficit each): '+r0(nxt)+' mL per hour',
      'From hour 4: '+r0(m+tp)+' mL per hour, plus blood loss replacement as it occurs'],
      note:'Use a balanced crystalloid. This is a starting estimate. Adjust to blood pressure, urine output, dynamic indices and the clinical picture. Many centers now prefer goal-directed fluid therapy.'};
  }});

add({id:'map', title:'Mean Arterial Pressure (MAP)', cat:'Anesthesia', desc:'MAP and pulse pressure from systolic and diastolic blood pressure.',
  fields:[{k:'s',label:'Systolic BP',t:'n',unit:'mmHg'},{k:'d',label:'Diastolic BP',t:'n',unit:'mmHg'}],
  calc:function(v){ if(!ok(v.s,v.d)) return null; var m=(v.s+2*v.d)/3;
    return {main:'MAP: '+r0(m)+' mmHg', lines:['Pulse pressure: '+r0(v.s-v.d)+' mmHg','Formula: (SBP + 2 x DBP) / 3'], note:'A MAP of 65 mmHg or more is the usual minimum target for organ perfusion. Use a higher target in chronic hypertension if needed.'}; }});

add({id:'asa', title:'ASA Physical Status Classification', cat:'Anesthesia', desc:'Pre-operative physical status class (ASA I to VI) with examples.',
  fields:[{k:'c',label:'Choose the class',t:'s',opts:[
    ['ASA I','1'],['ASA II','2'],['ASA III','3'],['ASA IV','4'],['ASA V','5'],['ASA VI','6']]}],
  calc:function(v){
    var d={
      1:['Normal healthy patient.','Healthy, non-smoking, no or minimal alcohol use.'],
      2:['Patient with mild systemic disease.','Current smoker, social alcohol drinker, pregnancy, obesity (BMI 30 to 40), well-controlled diabetes or hypertension, mild lung disease.'],
      3:['Patient with severe systemic disease.','Poorly controlled diabetes or hypertension, COPD, BMI 40 or more, active hepatitis, alcohol dependence, implanted pacemaker, moderately reduced ejection fraction, dialysis, history (more than 3 months) of MI, stroke, TIA or stent.'],
      4:['Patient with severe systemic disease that is a constant threat to life.','Recent (less than 3 months) MI, stroke, TIA or stent, ongoing cardiac ischemia or severe valve dysfunction, severely reduced ejection fraction, sepsis, DIC, ARD or ESRD without regular dialysis.'],
      5:['Moribund patient who is not expected to survive without the operation.','Ruptured abdominal or thoracic aneurysm, massive trauma, intracranial bleed with mass effect, ischemic bowel with cardiac disease or multiple organ failure.'],
      6:['Declared brain-dead patient whose organs are being removed for donation.','']};
    var x=d[v.c]; if(!x) return null;
    return {main:'ASA '+['','I','II','III','IV','V','VI'][v.c]+': '+x[0], lines:x[1]?['Examples: '+x[1]]:[], note:'Add the letter E for an emergency operation (delay would increase the threat to life or limb).'}; }});

score({id:'rcri', title:'Revised Cardiac Risk Index (RCRI)', cat:'Anesthesia', desc:'Risk of a major cardiac event after non-cardiac surgery.', label:'RCRI points',
  items:[
    {label:'High-risk surgery (intraperitoneal, intrathoracic or suprainguinal vascular)', pts:1},
    {label:'History of ischemic heart disease', pts:1},
    {label:'History of congestive heart failure', pts:1},
    {label:'History of cerebrovascular disease (stroke or TIA)', pts:1},
    {label:'Pre-operative insulin treatment for diabetes', pts:1},
    {label:'Pre-operative creatinine above 2.0 mg/dL (177 micromol/L)', pts:1}],
  interpret:function(s){ var r=s===0?'3.9%':s===1?'6.0%':s===2?'10.1%':'15.0%';
    return {lines:['Estimated risk of major cardiac event at 30 days: about '+r+' (updated estimates; the original 1999 study gave lower figures).'], note:'Score of 2 or more is elevated risk. Consider further risk assessment according to the current guideline.'}; }});

score({id:'stopbang', title:'STOP-BANG', cat:'Anesthesia', desc:'Screening for obstructive sleep apnea before surgery.', label:'STOP-BANG score',
  items:[
    {label:'Snoring loudly (louder than talking or heard through a closed door)', pts:1},
    {label:'Tired: daytime tiredness or sleepiness', pts:1},
    {label:'Observed: someone saw you stop breathing during sleep', pts:1},
    {label:'Pressure: treated for or have high blood pressure', pts:1},
    {label:'BMI above 35 kg/m2', pts:1},
    {label:'Age above 50 years', pts:1},
    {label:'Neck circumference above 40 cm', pts:1},
    {label:'Gender: male', pts:1}],
  interpret:function(s,v){
    var stop = (v.f0?1:0)+(v.f1?1:0)+(v.f2?1:0)+(v.f3?1:0);
    var hi = s>=5 || (stop>=2 && (v.f4||v.f6||v.f7));
    var risk = hi?'High risk':(s>=3?'Intermediate risk':'Low risk');
    return {lines:[risk+' of obstructive sleep apnea.','0 to 2: low risk. 3 to 4: intermediate risk. 5 to 8: high risk. Also high risk if 2 or more of the first four items are present together with male sex, BMI above 35 or neck above 40 cm.'], note:'Plan for difficult airway, opioid sparing and monitored recovery in high-risk patients.'}; }});

score({id:'apfel', title:'Apfel Score (PONV)', cat:'Anesthesia', desc:'Risk of postoperative nausea and vomiting in adults having inhalational anesthesia.', label:'Apfel score',
  items:[
    {label:'Female sex', pts:1},
    {label:'Non-smoker', pts:1},
    {label:'History of postoperative nausea and vomiting or motion sickness', pts:1},
    {label:'Expected postoperative opioids', pts:1}],
  interpret:function(s){ var r=['about 10%','about 20%','about 40%','about 60%','about 80%'][s];
    return {lines:['Risk of PONV: '+r+'.'], note:'With 2 or more points consider multimodal prophylaxis (for example dexamethasone, a 5-HT3 antagonist, and TIVA with propofol).'}; }});

add({id:'abl', title:'Maximum Allowable Blood Loss (ABL)', cat:'Anesthesia', desc:'Blood loss that can be tolerated before transfusion is needed, based on a target hematocrit.',
  fields:[
    {k:'wt',label:'Weight',t:'n',unit:'kg'},
    {k:'g',label:'Patient group',t:'s',opts:[['Adult man (75 mL/kg)','75'],['Adult woman (65 mL/kg)','65'],['Child (75 mL/kg)','75'],['Infant (80 mL/kg)','80'],['Term neonate (85 mL/kg)','85'],['Premature neonate (95 mL/kg)','95']]},
    {k:'hi',label:'Starting hematocrit',t:'n',unit:'%'},
    {k:'hf',label:'Lowest acceptable hematocrit',t:'n',unit:'%'}],
  calc:function(v){ if(!ok(v.wt,v.hi,v.hf)||v.hf>=v.hi) return null;
    var ebv=v.wt*(+v.g), abl=ebv*(v.hi-v.hf)/((v.hi+v.hf)/2);
    return {main:'Maximum ABL: '+r0(abl)+' mL', lines:['Estimated blood volume: '+r0(ebv)+' mL','Formula: EBV x (starting Hct minus target Hct) / average Hct'], note:'Replace losses before the limit with crystalloid or colloid. Transfuse by clinical state as well as by the number.'}; }});

add({id:'la-dose', title:'Local Anesthetic Maximum Dose', cat:'Anesthesia', desc:'Maximum safe dose of a local anesthetic by weight, and the equivalent volume.',
  fields:[
    {k:'d',label:'Drug',t:'s',opts:[['Lidocaine','lido'],['Bupivacaine','bupi'],['Levobupivacaine','levo'],['Ropivacaine','ropi'],['Mepivacaine','mepi'],['Prilocaine','prilo'],['Chloroprocaine','chloro'],['Articaine','arti']]},
    {k:'e',label:'With epinephrine',t:'s',opts:[['No','0'],['Yes','1']]},
    {k:'wt',label:'Weight (use ideal or lean weight in obesity)',t:'n',unit:'kg'},
    {k:'c',label:'Concentration',t:'n',unit:'%'}],
  calc:function(v){
    var T={lido:[4.5,7,300,500],bupi:[2.5,3,175,225],levo:[2.5,3,150,150],ropi:[3,3,200,200],mepi:[5,7,400,400],prilo:[6,8,400,600],chloro:[11,14,800,1000],arti:[7,7,500,500]};
    var t=T[v.d]; if(!t||!ok(v.wt)) return null;
    var epi=+v.e===1, pk=epi?t[1]:t[0], cap=epi?t[3]:t[2];
    var mg=v.wt*pk, capped=Math.min(mg,cap);
    var lines=['By weight: '+r0(mg)+' mg ('+pk+' mg/kg)','Usual absolute limit: '+cap+' mg'];
    if(ok(v.c)&&v.c>0) lines.push('Volume of '+v.c+'% solution: '+r1(capped/(v.c*10))+' mL ('+v.c*10+' mg/mL)');
    return {main:'Maximum dose: '+r0(capped)+' mg', lines:lines, note:'Doses are general guidance for infiltration or peripheral block and vary between references. Reduce for liver disease, heart failure, old age, pregnancy and when injecting into vascular areas. Have lipid emulsion available.'}; }});

add({id:'abw', title:'Body Weight, BMI, BSA and Tidal Volume', cat:'Anesthesia', desc:'Ideal and predicted body weight, BMI, body surface area and lung-protective tidal volumes.',
  fields:[{k:'sex',label:'Sex',t:'s',opts:[['Male','m'],['Female','f']]},{k:'h',label:'Height',t:'n',unit:'cm'},{k:'wt',label:'Actual weight',t:'n',unit:'kg'}],
  calc:function(v){ if(!ok(v.h,v.wt)) return null;
    var m=v.sex!=='f', ibw=(m?50:45.5)+2.3*(v.h/2.54-60), pbw=(m?50:45.5)+0.91*(v.h-152.4);
    var bmi=v.wt/Math.pow(v.h/100,2), bsa=Math.sqrt(v.h*v.wt/3600), adj=ibw+0.4*(v.wt-ibw);
    return {main:'Predicted body weight: '+r1(pbw)+' kg', lines:['Ideal body weight (Devine): '+r1(ibw)+' kg','Adjusted body weight: '+r1(adj)+' kg','BMI: '+r1(bmi)+' kg/m2','BSA (Mosteller): '+r2(bsa)+' m2','Tidal volume 6 mL/kg PBW: '+r0(6*pbw)+' mL','Tidal volume 8 mL/kg PBW: '+r0(8*pbw)+' mL'], note:'Set the tidal volume from predicted body weight, not actual weight.'}; }});

add({id:'peds-ett', title:'Pediatric Endotracheal Tube Size', cat:'Anesthesia', desc:'Tube internal diameter and depth for children older than 1 year.',
  fields:[{k:'a',label:'Age',t:'n',unit:'years',min:1}],
  calc:function(v){ if(!ok(v.a)) return null;
    var cuf=v.a/4+3.5, unc=v.a/4+4;
    return {main:'Cuffed tube: '+r1(cuf)+' mm ID', lines:['Uncuffed tube: '+r1(unc)+' mm ID','Oral depth at the lips: about '+r1(cuf*3)+' cm (3 x tube size)','Have one size larger and one size smaller ready'], note:'Check cuff pressure and leak. Formulas are for ages 1 to 10 years.'}; }});

add({id:'maint-fluid', title:'Maintenance Fluid (4-2-1 rule)', cat:'Anesthesia', desc:'Hourly and daily maintenance fluid needs by weight.',
  fields:[{k:'wt',label:'Weight',t:'n',unit:'kg'}],
  calc:function(v){ if(!ok(v.wt)) return null; var w=v.wt;
    var m = w<=10 ? 4*w : w<=20 ? 40+2*(w-10) : 60+(w-20);
    return {main:'Maintenance: '+r0(m)+' mL/h', lines:['Per day: '+r0(m*24)+' mL','4 mL/kg/h for the first 10 kg, 2 mL/kg/h for the next 10 kg, 1 mL/kg/h for each kg above 20 kg'], note:'Adjust to the clinical state, electrolytes and the type of fluid.'}; }});

add({id:'mallampati', title:'Modified Mallampati Classification', cat:'Anesthesia', desc:'Airway assessment: how much of the mouth structures you can see with the mouth wide open and tongue out.',
  fields:[{k:'c',label:'Structures visible',t:'s',opts:[['Class I: soft palate, uvula and pillars','1'],['Class II: soft palate and uvula','2'],['Class III: soft palate and base of uvula only','3'],['Class IV: hard palate only','4']]}],
  calc:function(v){ var x={1:'Low predicted difficulty.',2:'Low predicted difficulty.',3:'Predicts a possibly difficult laryngoscopy and intubation.',4:'Predicts a difficult laryngoscopy and intubation.'}[v.c]; if(!x) return null;
    return {main:'Class '+['','I','II','III','IV'][v.c], lines:[x], note:'Use with other tests: thyromental distance, mouth opening, neck movement and jaw protrusion. No single test is reliable alone.'}; }});

add({id:'crcl', title:'Creatinine Clearance (Cockcroft-Gault)', cat:'Anesthesia', desc:'Estimated creatinine clearance used for drug dosing.',
  fields:[{k:'a',label:'Age',t:'n',unit:'years'},{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'cr',label:'Serum creatinine',t:'n',unit:'mg/dL'},{k:'sex',label:'Sex',t:'s',opts:[['Male','m'],['Female','f']]}],
  calc:function(v){ if(!ok(v.a,v.wt,v.cr)||v.cr<=0) return null;
    var c=(140-v.a)*v.wt/(72*v.cr)*(v.sex==='f'?0.85:1);
    return {main:'CrCl: '+r0(c)+' mL/min', lines:['Formula: (140 - age) x weight / (72 x creatinine), x 0.85 in women'], note:'Overestimates in obesity and in unstable creatinine. Use ideal or adjusted weight in obese patients.'}; }});

/* ---------- CRITICAL CARE ---------- */
add({id:'pf', title:'PaO2/FiO2 Ratio and ARDS Severity', cat:'Critical care', desc:'Oxygenation index and Berlin definition severity.',
  fields:[{k:'p',label:'PaO2',t:'n',unit:'mmHg'},{k:'f',label:'FiO2 (percent, 21 to 100)',t:'n',unit:'%'}],
  calc:function(v){ if(!ok(v.p,v.f)||v.f<=0) return null; var x=v.p/(v.f/100);
    var s = x>300?'Above the ARDS range':x>200?'Mild ARDS range (200 to 300)':x>100?'Moderate ARDS range (100 to 200)':'Severe ARDS range (100 or less)';
    return {main:'PaO2/FiO2: '+r0(x)+' mmHg', lines:[s], note:'The Berlin definition also needs acute onset within 1 week, bilateral opacities, not fully explained by heart failure, and PEEP of at least 5 cmH2O.'}; }});

add({id:'sf', title:'S/F Ratio (SpO2/FiO2)', cat:'Critical care', desc:'Non-invasive estimate of oxygenation when no blood gas is available.',
  fields:[{k:'s',label:'SpO2 (use 97% or less)',t:'n',unit:'%'},{k:'f',label:'FiO2 (percent, 21 to 100)',t:'n',unit:'%'}],
  calc:function(v){ if(!ok(v.s,v.f)||v.f<=0) return null; var x=v.s/(v.f/100), pf=(x-64)/0.84;
    var lines=['Estimated PaO2/FiO2: '+r0(pf)+' mmHg (from S/F = 64 + 0.84 x P/F)'];
    lines.push(x<=235?'S/F of 235 or less matches a P/F of about 200 or less.':x<=315?'S/F of 315 or less matches a P/F of about 300 or less.':'Above the usual ARDS thresholds.');
    return {main:'S/F ratio: '+r0(x), lines:lines, note:'Not reliable when SpO2 is above 97%, with poor perfusion or with dark skin pigmentation.'}; }});

score({id:'sofa', title:'SOFA Score', cat:'Critical care', desc:'Sequential Organ Failure Assessment: severity of organ dysfunction in ICU patients (worst values in 24 hours).', label:'SOFA score',
  items:[
    {label:'Respiration: PaO2/FiO2', opts:[['400 or more',0],['Less than 400',1],['Less than 300',2],['Less than 200 with respiratory support',3],['Less than 100 with respiratory support',4]]},
    {label:'Coagulation: platelets (x10^3/microL)', opts:[['150 or more',0],['Less than 150',1],['Less than 100',2],['Less than 50',3],['Less than 20',4]]},
    {label:'Liver: bilirubin (mg/dL)', opts:[['Less than 1.2',0],['1.2 to 1.9',1],['2.0 to 5.9',2],['6.0 to 11.9',3],['12.0 or more',4]]},
    {label:'Cardiovascular', opts:[['MAP 70 mmHg or more',0],['MAP below 70',1],['Dopamine 5 or less, or any dobutamine',2],['Dopamine above 5, or epinephrine or norepinephrine 0.1 or less (mcg/kg/min)',3],['Dopamine above 15, or epinephrine or norepinephrine above 0.1',4]]},
    {label:'Central nervous system: Glasgow Coma Scale', opts:[['15',0],['13 to 14',1],['10 to 12',2],['6 to 9',3],['Less than 6',4]]},
    {label:'Renal: creatinine (mg/dL) or urine output', opts:[['Less than 1.2',0],['1.2 to 1.9',1],['2.0 to 3.4',2],['3.5 to 4.9, or urine below 500 mL/day',3],['5.0 or more, or urine below 200 mL/day',4]]}],
  interpret:function(s){ var m=s<=6?'below 10%':s<=9?'about 15 to 20%':s<=12?'about 40 to 50%':s<=14?'about 50 to 60%':s===15?'above 80%':'above 90%';
    return {lines:['Approximate ICU mortality in the original validation: '+m+'.','A rise of 2 or more points from baseline with infection suggests sepsis.'], note:'Mortality figures come from older cohorts and are only a guide.'}; }});

score({id:'qsofa', title:'qSOFA', cat:'Critical care', desc:'Quick bedside screen for patients with suspected infection who may have sepsis.', label:'qSOFA score',
  items:[
    {label:'Respiratory rate 22 per minute or more', pts:1},
    {label:'Altered mentation (GCS below 15)', pts:1},
    {label:'Systolic blood pressure 100 mmHg or less', pts:1}],
  interpret:function(s){ return {lines:[s>=2?'2 or more: higher risk of poor outcome. Assess for organ dysfunction and sepsis.':'Below 2: lower risk, but this does not exclude sepsis.'], note:'qSOFA is a prompt for further assessment, not a diagnostic test.'}; }});

add({id:'gcs', title:'Glasgow Coma Scale (GCS)', cat:'Critical care', desc:'Level of consciousness from eye, verbal and motor responses.',
  fields:[
    {k:'e',label:'Eye opening',t:'s',opts:[['Spontaneous (4)','4'],['To voice (3)','3'],['To pain (2)','2'],['None (1)','1']]},
    {k:'vv',label:'Verbal response',t:'s',opts:[['Oriented (5)','5'],['Confused (4)','4'],['Words only (3)','3'],['Sounds only (2)','2'],['None (1)','1']]},
    {k:'m',label:'Motor response',t:'s',opts:[['Obeys commands (6)','6'],['Localizes pain (5)','5'],['Withdraws from pain (4)','4'],['Abnormal flexion (3)','3'],['Extension (2)','2'],['None (1)','1']]}],
  calc:function(v){ var t=(+v.e)+(+v.vv)+(+v.m); if(!ok(t)) return null;
    return {main:'GCS: '+t+' (E'+v.e+' V'+v.vv+' M'+v.m+')', lines:[t>=13?'Mild impairment (13 to 15).':t>=9?'Moderate impairment (9 to 12).':'Severe impairment (8 or less). Consider securing the airway.'], note:'Record the components, not only the total.'}; }});

add({id:'aa', title:'Alveolar-arterial (A-a) Gradient', cat:'Critical care', desc:'Difference between alveolar and arterial oxygen, to find the cause of hypoxemia.',
  fields:[{k:'f',label:'FiO2 (percent)',t:'n',unit:'%'},{k:'pa',label:'PaO2',t:'n',unit:'mmHg'},{k:'pc',label:'PaCO2',t:'n',unit:'mmHg'},{k:'age',label:'Age',t:'n',unit:'years'},{k:'pb',label:'Barometric pressure',t:'n',unit:'mmHg',def:760}],
  calc:function(v){ var pb=ok(v.pb)?v.pb:760; if(!ok(v.f,v.pa,v.pc)) return null;
    var pao=v.f/100*(pb-47)-v.pc/0.8, g=pao-v.pa, lines=['Alveolar PO2 (PAO2): '+r0(pao)+' mmHg'];
    if(ok(v.age)) lines.push('Expected normal gradient for age: about '+r0(v.age/4+4)+' mmHg');
    return {main:'A-a gradient: '+r0(g)+' mmHg', lines:lines, note:'A normal gradient with hypoxemia suggests hypoventilation or low inspired oxygen. A raised gradient suggests V/Q mismatch, shunt or a diffusion problem. Uses a respiratory quotient of 0.8.'}; }});

add({id:'ag', title:'Anion Gap (with albumin correction)', cat:'Critical care', desc:'Serum anion gap to classify metabolic acidosis.',
  fields:[{k:'na',label:'Sodium',t:'n',unit:'mmol/L'},{k:'cl',label:'Chloride',t:'n',unit:'mmol/L'},{k:'hc',label:'Bicarbonate',t:'n',unit:'mmol/L'},{k:'alb',label:'Albumin (optional)',t:'n',unit:'g/dL'}],
  calc:function(v){ if(!ok(v.na,v.cl,v.hc)) return null; var g=v.na-v.cl-v.hc, lines=[];
    if(ok(v.alb)) lines.push('Albumin-corrected anion gap: '+r1(g+2.5*(4.4-v.alb))+' mmol/L');
    lines.push('Usual normal range: about 8 to 12 mmol/L (varies with the lab method).');
    return {main:'Anion gap: '+r1(g)+' mmol/L', lines:lines, note:'Low albumin lowers the gap and can hide a high-gap acidosis, so use the corrected value.'}; }});

add({id:'corr-na', title:'Corrected Sodium (hyperglycemia)', cat:'Critical care', desc:'Sodium corrected for a high blood glucose.',
  fields:[{k:'na',label:'Measured sodium',t:'n',unit:'mmol/L'},{k:'g',label:'Glucose',t:'n',unit:'mg/dL'}],
  calc:function(v){ if(!ok(v.na,v.g)) return null; var d=Math.max(0,v.g-100)/100;
    return {main:'Corrected sodium: '+r0(v.na+1.6*d)+' mmol/L', lines:['Using 1.6 mmol/L per 100 mg/dL of glucose above 100','With the 2.4 factor (for glucose above 400): '+r0(v.na+2.4*d)+' mmol/L'], note:'Glucose in mmol/L: multiply by 18 to get mg/dL.'}; }});

add({id:'corr-ca', title:'Corrected Calcium (albumin)', cat:'Critical care', desc:'Total calcium corrected for low albumin.',
  fields:[{k:'ca',label:'Total calcium',t:'n',unit:'mg/dL'},{k:'alb',label:'Albumin',t:'n',unit:'g/dL'}],
  calc:function(v){ if(!ok(v.ca,v.alb)) return null; return {main:'Corrected calcium: '+r1(v.ca+0.8*(4-v.alb))+' mg/dL', lines:['Formula: calcium + 0.8 x (4.0 - albumin)'], note:'In critical illness measure ionized calcium directly.'}; }});

add({id:'winters', title:"Winter's Formula (expected PaCO2)", cat:'Critical care', desc:'Expected respiratory compensation in metabolic acidosis.',
  fields:[{k:'hc',label:'Bicarbonate',t:'n',unit:'mmol/L'},{k:'pc',label:'Measured PaCO2 (optional)',t:'n',unit:'mmHg'}],
  calc:function(v){ if(!ok(v.hc)) return null; var e=1.5*v.hc+8, lines=[];
    if(ok(v.pc)) lines.push(v.pc>e+2?'Measured PaCO2 is above the expected range: additional respiratory acidosis.':v.pc<e-2?'Measured PaCO2 is below the expected range: additional respiratory alkalosis.':'Measured PaCO2 is within the expected range: appropriate compensation.');
    return {main:'Expected PaCO2: '+r1(e-2)+' to '+r1(e+2)+' mmHg', lines:lines, note:'Formula: 1.5 x HCO3 + 8, plus or minus 2.'}; }});

add({id:'burn', title:'Burn Fluid Resuscitation (Parkland)', cat:'Critical care', desc:'Fluid needed in the first 24 hours after a burn.',
  fields:[{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'b',label:'Burned body surface area (second and third degree)',t:'n',unit:'%'}],
  calc:function(v){ if(!ok(v.wt,v.b)) return null; var t=4*v.wt*v.b;
    return {main:'Total in 24 hours: '+r0(t)+' mL', lines:['First 8 hours (from the time of the burn): '+r0(t/2)+' mL, about '+r0(t/16)+' mL/h','Next 16 hours: '+r0(t/2)+' mL, about '+r0(t/32)+' mL/h','Formula: 4 mL x weight x %TBSA, lactated Ringer solution'], note:'Titrate to urine output of 0.5 mL/kg/h in adults. Do not count first-degree burns.'}; }});

add({id:'shock-index', title:'Shock Index', cat:'Critical care', desc:'Heart rate divided by systolic blood pressure.',
  fields:[{k:'hr',label:'Heart rate',t:'n',unit:'bpm'},{k:'s',label:'Systolic BP',t:'n',unit:'mmHg'}],
  calc:function(v){ if(!ok(v.hr,v.s)||v.s<=0) return null; var x=v.hr/v.s;
    return {main:'Shock index: '+r2(x), lines:[x<0.7?'Normal (0.5 to 0.7).':x<1?'Raised: look for early shock or bleeding.':'1.0 or more: associated with significant hemorrhage or need for resuscitation.'], note:'Can be falsely normal with beta blockers or in older patients.'}; }});

/* ---------- PAIN ---------- */
add({id:'opioid-conv', title:'Opioid Conversion (morphine equivalents)', cat:'Pain', desc:'Converts a daily opioid dose to oral morphine equivalents and to a dose of another opioid.',
  fields:[
    {k:'from',label:'Current opioid',t:'s',opts:[['Morphine oral (mg/day)','mo'],['Morphine IV (mg/day)','mi'],['Oxycodone oral (mg/day)','oxy'],['Hydromorphone oral (mg/day)','hmo'],['Hydromorphone IV (mg/day)','hmi'],['Hydrocodone oral (mg/day)','hc'],['Codeine oral (mg/day)','cod'],['Tramadol oral (mg/day)','tra'],['Tapentadol oral (mg/day)','tap'],['Fentanyl IV (mcg/day)','fi'],['Fentanyl patch (mcg/h)','fp']]},
    {k:'dose',label:'Current daily dose (in the unit shown above)',t:'n',unit:''},
    {k:'to',label:'New opioid',t:'s',opts:[['Morphine oral','mo'],['Morphine IV','mi'],['Oxycodone oral','oxy'],['Hydromorphone oral','hmo'],['Hydromorphone IV','hmi'],['Hydrocodone oral','hc'],['Tapentadol oral','tap']]},
    {k:'red',label:'Reduction for incomplete cross-tolerance',t:'s',opts:[['None (0%)','0'],['25%','25'],['33%','33'],['50%','50']]}],
  calc:function(v){
    var F={mo:1,mi:3,oxy:1.5,hmo:4,hmi:20,hc:1,cod:0.15,tra:0.2,tap:0.4,fi:0.3,fp:2.4}; if(!ok(v.dose)||!F[v.from]||!F[v.to]) return null;
    var mme=v.dose*F[v.from], full=mme/F[v.to], red=full*(1-(+v.red)/100);
    return {main:'About '+r0(mme)+' mg oral morphine equivalents per day', lines:['Equivalent daily dose of the new opioid: '+r1(full)+' mg','After the reduction: '+r1(red)+' mg per day (divide into doses by the usual interval)'], note:'Equianalgesic tables differ between sources and are only approximate. Reduce the new dose by 25 to 50% for incomplete cross-tolerance, more in older or frail patients. Methadone is not included because its conversion is not linear. Monitor closely for sedation and respiratory depression.'}; }});

score({id:'cpot', title:'Critical-Care Pain Observation Tool (CPOT)', cat:'Pain', desc:'Pain score for ICU patients who cannot report pain.', label:'CPOT score',
  items:[
    {label:'Facial expression', opts:[['Relaxed, neutral',0],['Tense (brow lowering, orbit tightening)',1],['Grimacing (all of the above with eyelids tightly closed)',2]]},
    {label:'Body movements', opts:[['Absence of movements or normal position',0],['Protection: slow, cautious movements, touching the pain site',1],['Restlessness or agitation: pulling tubes, striking, trying to get up',2]]},
    {label:'Muscle tension (passive flexion and extension of the arm)', opts:[['Relaxed',0],['Tense, rigid',1],['Very tense or rigid',2]]},
    {label:'Ventilated patients: compliance with ventilator. Non-intubated patients: vocalization', opts:[['Tolerating ventilator, or talking in normal tone or no sound',0],['Coughing but tolerating, or sighing and moaning',1],['Fighting the ventilator, or crying out and sobbing',2]]}],
  interpret:function(s){ return {lines:[s>=3?'3 or more: significant pain is likely. Give analgesia and reassess.':'Below 3: significant pain is less likely.'], note:'Score at rest and during painful procedures such as turning.'}; }});

score({id:'bps', title:'Behavioral Pain Scale (BPS)', cat:'Pain', desc:'Pain score for sedated and mechanically ventilated patients.', label:'BPS score',
  items:[
    {label:'Facial expression', opts:[['Relaxed',1],['Partially tightened (brow lowering)',2],['Fully tightened (eyelid closing)',3],['Grimacing',4]]},
    {label:'Upper limb movements', opts:[['No movement',1],['Partially bent',2],['Fully bent with finger flexion',3],['Permanently retracted',4]]},
    {label:'Compliance with ventilation', opts:[['Tolerating movement',1],['Coughing but tolerating ventilation most of the time',2],['Fighting the ventilator',3],['Unable to control ventilation',4]]}],
  interpret:function(s){ return {lines:['Range 3 to 12. '+(s>5?'Above 5: pain is unacceptable. Treat and reassess.':'5 or below: pain is acceptable.')], note:'Not valid in paralyzed patients.'}; }});

score({id:'flacc', title:'FLACC Scale', cat:'Pain', desc:'Postoperative and procedural pain in young children (2 months to 7 years) who cannot self-report.', label:'FLACC score',
  items:[
    {label:'Face', opts:[['No particular expression or smile',0],['Occasional grimace or frown, withdrawn',1],['Frequent to constant quivering chin, clenched jaw',2]]},
    {label:'Legs', opts:[['Normal position or relaxed',0],['Uneasy, restless, tense',1],['Kicking or legs drawn up',2]]},
    {label:'Activity', opts:[['Lying quietly, normal position, moves easily',0],['Squirming, shifting back and forth, tense',1],['Arched, rigid or jerking',2]]},
    {label:'Cry', opts:[['No cry',0],['Moans or whimpers, occasional complaint',1],['Crying steadily, screams or sobs, frequent complaints',2]]},
    {label:'Consolability', opts:[['Content, relaxed',0],['Reassured by touching, hugging or talking, distractible',1],['Difficult to console or comfort',2]]}],
  interpret:function(s){ return {lines:[s===0?'Relaxed and comfortable.':s<=3?'Mild discomfort.':s<=6?'Moderate pain.':'Severe pain or discomfort.'], note:'0 = relaxed, 10 = worst pain. Reassess after each intervention.'}; }});

score({id:'wells-pe', title:'Wells Score for Pulmonary Embolism', cat:'Emergency medicine', desc:'Pre-test probability of pulmonary embolism.', label:'Wells score',
  items:[
    {label:'Clinical signs and symptoms of deep vein thrombosis (leg swelling and pain on palpation of deep veins)', pts:3},
    {label:'Pulmonary embolism is the most likely diagnosis, or equally likely as another', pts:3},
    {label:'Heart rate above 100 per minute', pts:1.5},
    {label:'Immobilization for 3 days or more, or surgery in the previous 4 weeks', pts:1.5},
    {label:'Previous pulmonary embolism or deep vein thrombosis', pts:1.5},
    {label:'Hemoptysis', pts:1},
    {label:'Malignancy (treatment within 6 months, or palliative)', pts:1}],
  interpret:function(s){ return {lines:[(s<2?'Low':s<=6?'Moderate':'High')+' probability (3 tiers: below 2 low, 2 to 6 moderate, above 6 high).',(s>4?'Two-tier: PE likely (above 4).':'Two-tier: PE unlikely (4 or below).')], note:'PE unlikely: a negative D-dimer rules out PE. PE likely: proceed to imaging.'}; }});

/* ---------- BATCH 2 ---------- */
score({id:'heart', title:'HEART Score (chest pain)', cat:'Emergency medicine', desc:'Risk of a major adverse cardiac event within 6 weeks in emergency department chest pain.', label:'HEART score',
  items:[
    {label:'History', opts:[['Slightly suspicious',0],['Moderately suspicious',1],['Highly suspicious',2]]},
    {label:'ECG', opts:[['Normal',0],['Non-specific repolarization changes',1],['Significant ST deviation',2]]},
    {label:'Age', opts:[['Under 45',0],['45 to 64',1],['65 or older',2]]},
    {label:'Risk factors (hypertension, hypercholesterolemia, diabetes, obesity, smoking, family history)', opts:[['None known',0],['1 or 2 risk factors',1],['3 or more, or known atherosclerotic disease',2]]},
    {label:'Troponin', opts:[['At or below the normal limit',0],['1 to 3 times the normal limit',1],['More than 3 times the normal limit',2]]}],
  interpret:function(s){ return {lines:[s<=3?'Low risk (0 to 3): about 1 to 2% risk of a major cardiac event. Early discharge may be reasonable.':s<=6?'Moderate risk (4 to 6): about 12 to 17%. Observation and further testing.':'High risk (7 to 10): about 50 to 65%. Early invasive strategy.'], note:'Use with clinical judgment and local chest pain pathways.'}; }});

score({id:'perc', title:'PERC Rule (pulmonary embolism)', cat:'Emergency medicine', desc:'Rules out pulmonary embolism without further testing in patients with a low clinical suspicion.', label:'PERC criteria present',
  items:[
    {label:'Age 50 or older', pts:1},
    {label:'Heart rate 100 or more', pts:1},
    {label:'Oxygen saturation below 95% on room air', pts:1},
    {label:'Unilateral leg swelling', pts:1},
    {label:'Hemoptysis', pts:1},
    {label:'Surgery or trauma within 4 weeks needing hospital care', pts:1},
    {label:'Previous pulmonary embolism or deep vein thrombosis', pts:1},
    {label:'Exogenous estrogen use', pts:1}],
  interpret:function(s){ return {lines:[s===0?'PERC negative: all 8 criteria absent. Pulmonary embolism risk is below about 2%, so no D-dimer or imaging is needed if the clinical suspicion is low.':'PERC positive: the rule cannot rule out pulmonary embolism. Continue with the Wells score and D-dimer.'], note:'Only apply when the pre-test probability is low (gestalt below 15%).'}; }});

score({id:'curb65', title:'CURB-65', cat:'Emergency medicine', desc:'Severity of community-acquired pneumonia and need for admission.', label:'CURB-65 score',
  items:[
    {label:'Confusion (new disorientation)', pts:1},
    {label:'Urea above 7 mmol/L (BUN above 19 mg/dL)', pts:1},
    {label:'Respiratory rate 30 or more per minute', pts:1},
    {label:'Blood pressure: systolic below 90 or diastolic 60 or below', pts:1},
    {label:'Age 65 or older', pts:1}],
  interpret:function(s){ return {lines:[s<=1?'Low risk (mortality about 1 to 3%). Outpatient treatment may be suitable.':s===2?'Moderate risk (mortality about 9%). Consider a short hospital stay or supervised outpatient care.':'High risk (mortality about 15 to 40%). Hospital admission, consider ICU for 4 to 5.'], note:'Also consider oxygenation, comorbidity and social factors.'}; }});

score({id:'nexus', title:'NEXUS Criteria (cervical spine)', cat:'Emergency medicine', desc:'Clinical rule to decide whether a blunt trauma patient needs cervical spine imaging.', label:'Criteria present',
  items:[
    {label:'Midline cervical tenderness', pts:1},
    {label:'Focal neurologic deficit', pts:1},
    {label:'Altered level of alertness', pts:1},
    {label:'Evidence of intoxication', pts:1},
    {label:'Painful distracting injury', pts:1}],
  interpret:function(s){ return {lines:[s===0?'Low risk: all 5 criteria absent. Cervical spine imaging is not needed.':'Not low risk: one or more criteria present. Cervical spine imaging is needed.'], note:'For blunt trauma. Collar until cleared.'}; }});

score({id:'cchr', title:'Canadian CT Head Rule', cat:'Emergency medicine', desc:'Need for CT in minor head injury (GCS 13 to 15 with loss of consciousness, amnesia or disorientation).', label:'Criteria present', fmt:function(s){ var hi=Math.floor(s+1e-9), med=Math.round((s-hi)*100); return 'High risk criteria: '+hi+', medium risk criteria: '+med; },
  items:[
    {label:'HIGH RISK: GCS below 15 at 2 hours after injury', pts:1},
    {label:'HIGH RISK: suspected open or depressed skull fracture', pts:1},
    {label:'HIGH RISK: any sign of basal skull fracture (hemotympanum, raccoon eyes, CSF leak, Battle sign)', pts:1},
    {label:'HIGH RISK: vomiting 2 or more times', pts:1},
    {label:'HIGH RISK: age 65 or older', pts:1},
    {label:'MEDIUM RISK: amnesia before impact of 30 minutes or more', pts:0.01},
    {label:'MEDIUM RISK: dangerous mechanism (pedestrian struck, ejected from vehicle, fall from over 3 feet or 5 stairs)', pts:0.01}],
  interpret:function(s){ var hi=Math.floor(s+1e-9), med=Math.round((s-hi)*100);
    return {lines:[hi>0?'High risk criterion present: CT head is indicated (high risk for neurosurgical intervention).':med>0?'Medium risk criterion present: CT head is indicated (risk of brain injury on CT).':'No criteria present: CT head is not required by the rule.'], note:'Not for patients on anticoagulants, with a bleeding disorder, age under 16, or with seizure.'}; }});

score({id:'dn4', title:'DN4 Questionnaire (neuropathic pain)', cat:'Pain', desc:'Screening for neuropathic pain.', label:'DN4 score',
  items:[
    {label:'Pain has the character of burning', pts:1},
    {label:'Pain has the character of painful cold', pts:1},
    {label:'Pain has the character of electric shocks', pts:1},
    {label:'Tingling in the same area', pts:1},
    {label:'Pins and needles in the same area', pts:1},
    {label:'Numbness in the same area', pts:1},
    {label:'Itching in the same area', pts:1},
    {label:'Hypoesthesia to touch in the painful area', pts:1},
    {label:'Hypoesthesia to pinprick in the painful area', pts:1},
    {label:'Pain is caused or increased by brushing', pts:1}],
  interpret:function(s){ return {lines:[s>=4?'4 or more: neuropathic pain is likely.':'Below 4: neuropathic pain is less likely.'], note:'A screening tool. It does not replace clinical examination.'}; }});

score({id:'ciwa', title:'CIWA-Ar (alcohol withdrawal)', cat:'Emergency medicine', desc:'Severity of alcohol withdrawal. Rate each item from the bedside assessment (0 = none, higher = worse).', label:'CIWA-Ar score',
  items:['Nausea and vomiting','Tremor','Paroxysmal sweats','Anxiety','Agitation','Tactile disturbances','Auditory disturbances','Visual disturbances','Headache or fullness in the head'].map(function(n){ return {label:n+' (0 none to 7 severe)', opts:[['0 None',0],['1 Very mild',1],['2',2],['3',3],['4 Moderate',4],['5',5],['6',6],['7 Severe',7]]}; }).concat([{label:'Orientation and clouding of sensorium', opts:[['0 Oriented',0],['1 Cannot do serial additions',1],['2 Disoriented for date by up to 2 days',2],['3 Disoriented for date by more than 2 days',3],['4 Disoriented for place or person',4]]}]),
  interpret:function(s){ return {lines:[s<8?'Below 8: minimal or absent withdrawal.':s<16?'8 to 15: mild to moderate withdrawal. Symptom-triggered medication is often started at 8 to 10.':'16 or more: severe withdrawal. High risk of seizures and delirium tremens.'], note:'Score only in patients who can communicate. Reassess regularly.'}; }});

score({id:'ariscat', title:'ARISCAT Score', cat:'Anesthesia', desc:'Risk of postoperative pulmonary complications.', label:'ARISCAT score',
  items:[
    {label:'Age', opts:[['50 or younger',0],['51 to 80',3],['Over 80',16]]},
    {label:'Pre-operative SpO2 (room air)', opts:[['96% or more',0],['91 to 95%',8],['90% or less',24]]},
    {label:'Respiratory infection in the last month', pts:17},
    {label:'Pre-operative anemia (hemoglobin 10 g/dL or less)', pts:11},
    {label:'Surgical incision', opts:[['Peripheral',0],['Upper abdominal',15],['Intrathoracic',24]]},
    {label:'Duration of surgery', opts:[['Under 2 hours',0],['2 to 3 hours',16],['Over 3 hours',23]]},
    {label:'Emergency procedure', pts:8}],
  interpret:function(s){ return {lines:[s<26?'Low risk (below 26): about 1.6% pulmonary complications.':s<45?'Intermediate risk (26 to 44): about 13%.':'High risk (45 or more): about 42%.'], note:'Consider lung expansion, optimization of respiratory disease and lung-protective ventilation.'}; }});

score({id:'sas', title:'Surgical Apgar Score (SAS)', cat:'Anesthesia', desc:'Immediate postoperative risk of major complications or death, from three intraoperative values.', label:'Surgical Apgar score',
  items:[
    {label:'Estimated blood loss', opts:[['Over 1000 mL',0],['601 to 1000 mL',1],['101 to 600 mL',2],['100 mL or less',3]]},
    {label:'Lowest mean arterial pressure', opts:[['Below 40 mmHg',0],['40 to 54 mmHg',1],['55 to 69 mmHg',2],['70 mmHg or more',3]]},
    {label:'Lowest heart rate', opts:[['Over 85 per minute',0],['76 to 85',1],['66 to 75',2],['56 to 65',3],['55 or below (no pathologic bradyarrhythmia)',4]]}],
  interpret:function(s){ return {lines:[s<=4?'High risk group (0 to 4): over 50% major complications in the original cohort. Consider ICU or high-dependency care.':s<=6?'Medium risk group (5 to 6).':s<=8?'Lower risk group (7 to 8).':'Lowest risk group (9 to 10).'], note:'Range 0 to 10. Use at the end of surgery to plan postoperative care.'}; }});

add({id:'osm-gap', title:'Serum Osmolal Gap', cat:'Critical care', desc:'Difference between measured and calculated osmolality, for toxic alcohol screening.',
  fields:[{k:'osm',label:'Measured osmolality',t:'n',unit:'mOsm/kg'},{k:'na',label:'Sodium',t:'n',unit:'mmol/L'},{k:'g',label:'Glucose',t:'n',unit:'mg/dL'},{k:'bun',label:'BUN',t:'n',unit:'mg/dL'},{k:'et',label:'Ethanol (optional)',t:'n',unit:'mg/dL'}],
  calc:function(v){ if(!ok(v.osm,v.na,v.g,v.bun)) return null; var c=2*v.na+v.g/18+v.bun/2.8+(ok(v.et)?v.et/3.7:0), gap=v.osm-c;
    return {main:'Osmolal gap: '+r0(gap)+' mOsm/kg', lines:['Calculated osmolality: '+r0(c)+' mOsm/kg',gap>10?'Raised (above 10): consider methanol, ethylene glycol, isopropanol, propylene glycol, or ketoacidosis and lactic acidosis.':'Within the usual range (up to about 10).'], note:'A normal gap does not exclude a late presentation of toxic alcohol poisoning.'}; }});

add({id:'delta', title:'Delta Ratio (delta gap)', cat:'Critical care', desc:'Checks for a mixed acid-base disorder in a high anion gap acidosis.',
  fields:[{k:'ag',label:'Anion gap',t:'n',unit:'mmol/L'},{k:'hc',label:'Bicarbonate',t:'n',unit:'mmol/L'}],
  calc:function(v){ if(!ok(v.ag,v.hc)||v.hc>=24) return null; var r=(v.ag-12)/(24-v.hc);
    return {main:'Delta ratio: '+r2(r), lines:[r<0.4?'Below 0.4: associated non-gap (hyperchloremic) acidosis.':r<0.8?'0.4 to 0.8: mixed high gap and non-gap acidosis.':r<=2?'0.8 to 2: pure high anion gap acidosis.':'Above 2: high gap acidosis with an additional metabolic alkalosis or chronic respiratory acidosis.'], note:'Formula: (anion gap - 12) / (24 - bicarbonate).'}; }});

add({id:'fwd', title:'Free Water Deficit', cat:'Critical care', desc:'Water needed to correct hypernatremia.',
  fields:[{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'g',label:'Patient group',t:'s',opts:[['Adult man (0.6)','0.6'],['Adult woman (0.5)','0.5'],['Older man (0.5)','0.5'],['Older woman (0.45)','0.45'],['Child (0.6)','0.6']]},{k:'na',label:'Serum sodium',t:'n',unit:'mmol/L'}],
  calc:function(v){ if(!ok(v.wt,v.na)) return null; var tbw=v.wt*(+v.g), d=tbw*(v.na/140-1);
    return {main:'Free water deficit: '+r1(d)+' L', lines:['Total body water: '+r1(tbw)+' L','Formula: TBW x (sodium / 140 - 1)'], note:'Correct sodium by no more than 10 to 12 mmol/L in 24 hours (chronic hypernatremia) to limit brain edema. Add ongoing losses and maintenance.'}; }});

add({id:'hemo', title:'Oxygen Delivery and Hemodynamics', cat:'Critical care', desc:'Arterial oxygen content, oxygen delivery, cardiac index and systemic vascular resistance.',
  fields:[{k:'hb',label:'Hemoglobin',t:'n',unit:'g/dL'},{k:'sa',label:'SaO2',t:'n',unit:'%'},{k:'pa',label:'PaO2',t:'n',unit:'mmHg'},{k:'co',label:'Cardiac output',t:'n',unit:'L/min'},{k:'bsa',label:'BSA (optional)',t:'n',unit:'m2'},{k:'map',label:'MAP (optional)',t:'n',unit:'mmHg'},{k:'cvp',label:'CVP (optional)',t:'n',unit:'mmHg'}],
  calc:function(v){ if(!ok(v.hb,v.sa,v.pa,v.co)) return null; var cao2=1.34*v.hb*v.sa/100+0.003*v.pa, lines=['Oxygen delivery (DO2): '+r0(v.co*cao2*10)+' mL/min (normal about 900 to 1100)'];
    if(ok(v.bsa)&&v.bsa>0) lines.push('Cardiac index: '+r1(v.co/v.bsa)+' L/min/m2 (normal 2.5 to 4.0); DO2 index: '+r0(v.co*cao2*10/v.bsa)+' mL/min/m2');
    if(ok(v.map,v.cvp)) lines.push('SVR: '+r0(80*(v.map-v.cvp)/v.co)+' dyn.s/cm5 (normal about 800 to 1200)');
    return {main:'Arterial O2 content: '+r1(cao2)+' mL/dL', lines:lines, note:'CaO2 = 1.34 x Hb x SaO2 + 0.003 x PaO2.'}; }});

add({id:'infusion', title:'Infusion Rate (mcg/kg/min to mL/h)', cat:'Critical care', desc:'Converts a weight-based drug dose into a pump rate.',
  fields:[{k:'dose',label:'Ordered dose',t:'n',unit:'mcg/kg/min'},{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'mg',label:'Drug in the bag or syringe',t:'n',unit:'mg'},{k:'vol',label:'Total volume',t:'n',unit:'mL'}],
  calc:function(v){ if(!ok(v.dose,v.wt,v.mg,v.vol)||v.mg<=0||v.vol<=0) return null; var conc=v.mg*1000/v.vol, rate=v.dose*v.wt*60/conc;
    return {main:'Pump rate: '+r1(rate)+' mL/h', lines:['Concentration: '+r0(conc)+' mcg/mL','Drug given per hour: '+r1(v.dose*v.wt*60/1000)+' mg'], note:'Double-check the concentration, units and pump setting with a second person.'}; }});

add({id:'o2-cyl', title:'Oxygen Cylinder Duration', cat:'Emergency medicine', desc:'Time left in an oxygen cylinder at a given flow.',
  fields:[{k:'cyl',label:'Cylinder size',t:'s',opts:[['D (0.16 L/psi)','0.16'],['E (0.28 L/psi)','0.28'],['M (1.56 L/psi)','1.56'],['H (3.14 L/psi)','3.14']]},{k:'p',label:'Gauge pressure',t:'n',unit:'psi'},{k:'f',label:'Flow',t:'n',unit:'L/min'}],
  calc:function(v){ if(!ok(v.p,v.f)||v.f<=0) return null; var m=(v.p-200)*(+v.cyl)/v.f; if(m<0) m=0;
    return {main:'Time left: '+r0(m)+' min ('+r1(m/60)+' h)', lines:['Formula: (gauge pressure - 200 psi safety margin) x factor / flow'], note:'Keeps a 200 psi reserve. 1 bar is about 14.5 psi.'}; }});

/* ---------- BATCH 3 ---------- */
(function(){
var dasiItems=[['Take care of yourself (eating, dressing, bathing, toilet)',2.75],['Walk indoors, such as around the house',1.75],['Walk 1 to 2 blocks on level ground',2.75],['Climb a flight of stairs or walk up a hill',5.5],['Run a short distance',8],['Do light work around the house (dusting, washing dishes)',2.7],['Do moderate work around the house (vacuuming, sweeping, carrying groceries)',3.5],['Do heavy work around the house (scrubbing floors, lifting heavy furniture)',8],['Do yard work (raking leaves, weeding, pushing a power mower)',4.5],['Have sexual relations',5.25],['Participate in moderate recreational activities (golf, bowling, dancing, doubles tennis)',6],['Participate in strenuous sports (swimming, singles tennis, football, basketball, skiing)',7.5]];
add({id:'dasi', title:'Duke Activity Status Index (DASI)', cat:'Anesthesia', desc:'Functional capacity before surgery. Tick the activities the patient can do without symptoms.',
  fields:dasiItems.map(function(d,i){ return {k:'f'+i,label:d[0],t:'c',pts:d[1]}; }),
  calc:function(v){ var s=0; dasiItems.forEach(function(d,i){ if(v['f'+i]) s+=d[1]; }); var vo2=0.43*s+9.6, met=vo2/3.5;
    return {main:'DASI: '+r2(s)+' (maximum 58.2)', lines:['Estimated peak VO2: '+r1(vo2)+' mL/kg/min','Estimated METs: '+r1(met),met<4?'Below 4 METs: poor functional capacity. DASI of 34 or less is linked to more perioperative cardiac events.':'4 METs or more: adequate functional capacity.'], note:'VO2peak = 0.43 x DASI + 9.6; 1 MET = 3.5 mL/kg/min.'}; }});

var cci=[['Myocardial infarction',1],['Congestive heart failure',1],['Peripheral vascular disease',1],['Cerebrovascular disease (stroke or TIA)',1],['Dementia',1],['Chronic pulmonary disease',1],['Connective tissue disease',1],['Peptic ulcer disease',1],['Mild liver disease',1],['Diabetes without end-organ damage',1],['Hemiplegia',2],['Moderate or severe renal disease',2],['Diabetes with end-organ damage',2],['Any tumor without metastases',2],['Leukemia',2],['Lymphoma',2],['Moderate or severe liver disease',3],['Metastatic solid tumor',6],['AIDS',6]];
var cf=[{k:'age',label:'Age',t:'s',opts:[['Under 50 (0)','0'],['50 to 59 (+1)','1'],['60 to 69 (+2)','2'],['70 to 79 (+3)','3'],['80 or older (+4)','4']]}].concat(cci.map(function(d,i){ return {k:'f'+i,label:d[0],t:'c',pts:d[1]}; }));
add({id:'charlson', title:'Charlson Comorbidity Index (age-adjusted)', cat:'Anesthesia', desc:'Burden of comorbid disease and estimated 10-year survival.', fields:cf,
  calc:function(v){ var s=+v.age||0; cci.forEach(function(d,i){ if(v['f'+i]) s+=d[1]; }); var sv=Math.pow(0.983,Math.exp(0.9*s))*100;
    return {main:'Charlson score: '+s, lines:['Estimated 10-year survival: '+r0(sv)+'%'], note:'Survival formula: 0.983 to the power of e^(0.9 x score). Original weights; scoring updates exist. A guide for prognosis in groups, not for one patient.'}; }});

score({id:'elganzouri', title:'El-Ganzouri Risk Index (EGRI)', cat:'Anesthesia', desc:'Prediction of difficult laryngoscopy and intubation.', label:'EGRI score',
  items:[
    {label:'Mouth opening', opts:[['4 cm or more',0],['Less than 4 cm',1]]},
    {label:'Thyromental distance', opts:[['More than 6.5 cm',0],['6.0 to 6.5 cm',1],['Less than 6.0 cm',2]]},
    {label:'Modified Mallampati class', opts:[['Class I',0],['Class II',1],['Class III or IV',2]]},
    {label:'Neck movement', opts:[['More than 90 degrees',0],['80 to 90 degrees',1],['Less than 80 degrees',2]]},
    {label:'Ability to protrude the lower incisors beyond the upper incisors', opts:[['Can',0],['Edge to edge only',1],['Cannot',2]]},
    {label:'Weight', opts:[['Under 90 kg',0],['90 to 110 kg',1],['Over 110 kg',2]]},
    {label:'History of difficult intubation', opts:[['None',0],['Questionable',1],['Definite',2]]}],
  interpret:function(s){ return {lines:[s>=4?'4 or more: difficult intubation is predicted. Plan a difficult airway approach (videolaryngoscope, awake technique if needed).':'Below 4: difficult intubation is less likely.'], note:'Range 0 to 12. Always have a back-up plan. No score excludes a difficult airway.'}; }});

score({id:'cage', title:'CAGE Questions (alcohol)', cat:'Emergency medicine', desc:'Brief screen for alcohol use disorder.', label:'CAGE score',
  items:[
    {label:'Have you ever felt you should Cut down on your drinking?', pts:1},
    {label:'Have people Annoyed you by criticizing your drinking?', pts:1},
    {label:'Have you ever felt bad or Guilty about your drinking?', pts:1},
    {label:'Have you ever had a drink first thing in the morning to steady your nerves or get rid of a hangover (Eye-opener)?', pts:1}],
  interpret:function(s){ return {lines:[s>=2?'2 or more: clinically significant. Assess further for alcohol use disorder.':s===1?'1: some concern. Ask further questions.':'0: low concern.'], note:'Also consider AUDIT-C for a more sensitive screen.'}; }});

score({id:'abbey', title:'Abbey Pain Scale', cat:'Pain', desc:'Pain in people with dementia who cannot speak.', label:'Abbey score',
  items:['Vocalization (whimpering, groaning, crying)','Facial expression (tense, frowning, grimacing, frightened)','Change in body language (fidgeting, rocking, guarding, withdrawn)','Behavioral change (confusion, refusing food, change in usual patterns)','Physiological change (temperature, pulse or blood pressure outside normal, sweating, flushing or pallor)','Physical changes (skin tears, pressure areas, arthritis, contractures, previous injuries)'].map(function(n){ return {label:n, opts:[['0 Absent',0],['1 Mild',1],['2 Moderate',2],['3 Severe',3]]}; }),
  interpret:function(s){ return {lines:[s<=2?'0 to 2: no pain.':s<=7?'3 to 7: mild pain.':s<=13?'8 to 13: moderate pain.':'14 or more: severe pain.'], note:'Score while observing the patient during movement. Repeat after treatment.'}; }});

score({id:'rdos', title:'Respiratory Distress Observation Scale (RDOS)', cat:'Emergency medicine', desc:'Breathlessness in patients who cannot report it.', label:'RDOS score',
  items:[
    {label:'Heart rate', opts:[['Below 90',0],['90 to 109',1],['110 or more',2]]},
    {label:'Respiratory rate', opts:[['18 or below',0],['19 to 30',1],['Above 30',2]]},
    {label:'Restlessness (non-purposeful movement)', opts:[['None',0],['Occasional, slight movement',1],['Frequent movement',2]]},
    {label:'Paradoxical breathing pattern', opts:[['Absent',0],['Present',2]]},
    {label:'Accessory muscle use (rise of clavicle during inspiration)', opts:[['None',0],['Slight rise',1],['Pronounced rise',2]]},
    {label:'Grunting at end-expiration', opts:[['Absent',0],['Present',2]]},
    {label:'Nasal flaring', opts:[['Absent',0],['Present',2]]},
    {label:'Look of fear', opts:[['Absent',0],['Eyes wide open, facial muscles tense, brow furrowed',2]]}],
  interpret:function(s){ return {lines:[s<3?'Below 3: no or mild respiratory distress.':s<7?'3 to 6: moderate distress.':'7 or more: severe distress.'], note:'Range 0 to 16. Treat the cause and reassess after treatment.'}; }});

score({id:'sms', title:'Simplified Motor Score', cat:'Emergency medicine', desc:'Simplified GCS motor response for head trauma.', label:'Simplified Motor Score',
  items:[{label:'Best motor response', opts:[['Obeys commands (2)',2],['Localizes pain (1)',1],['Withdraws or worse (0)',0]]}],
  interpret:function(s){ return {lines:[s===2?'Obeys commands (corresponds to GCS motor 6).':s===1?'Localizes pain (GCS motor 5).':'Withdraws, flexes, extends or no response (GCS motor 4 or less).'], note:'Used for fast triage. It tracks the full GCS in predicting outcome.'}; }});

add({id:'ffm', title:'Fat-Free Mass (FFM)', cat:'Anesthesia', desc:'Predicted fat-free mass, used for dosing drugs such as propofol and remifentanil in obesity.',
  fields:[{k:'sex',label:'Sex',t:'s',opts:[['Male','m'],['Female','f']]},{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'h',label:'Height',t:'n',unit:'cm'}],
  calc:function(v){ if(!ok(v.wt,v.h)) return null; var bmi=v.wt/Math.pow(v.h/100,2), f=v.sex==='f'?9270*v.wt/(8780+244*bmi):9270*v.wt/(6680+216*bmi);
    return {main:'Fat-free mass: '+r1(f)+' kg', lines:['BMI: '+r1(bmi)+' kg/m2','Fat-free mass is '+r0(100*f/v.wt)+'% of total weight'], note:'Janmahasatian formula. Check the dosing weight recommended for each drug.'}; }});

add({id:'sss', title:'Stanford Sleepiness Scale', cat:'Anesthesia', desc:'Self-rated sleepiness at a point in time.',
  fields:[{k:'c',label:'Which statement fits best?',t:'s',opts:[['1. Feeling active, vital, alert, wide awake','1'],['2. Functioning at a high level but not at peak; able to concentrate','2'],['3. Relaxed, awake, not at full alertness; responsive','3'],['4. A little foggy, not at peak; let down','4'],['5. Fogginess, beginning to lose interest in staying awake; slowed down','5'],['6. Sleepiness, prefer to be lying down; fighting sleep; woozy','6'],['7. Almost in reverie, sleep onset soon; lost struggle to remain awake','7']]}],
  calc:function(v){ var c=+v.c; if(!ok(c)) return null; return {main:'Stanford Sleepiness Scale: '+c, lines:[c<=2?'Alert.':c<=4?'Mild sleepiness.':'Marked sleepiness.'], note:'Scores of 1 (alert) to 7 (asleep). Use repeatedly to track change, for example during shift work or after sedation.'}; }});

add({id:'rass', title:'Richmond Agitation-Sedation Scale (RASS)', cat:'Critical care', desc:'Level of sedation or agitation in ICU patients.',
  fields:[{k:'c',label:'Observed state',t:'s',opts:[['+4 Combative: violent, danger to staff','4'],['+3 Very agitated: pulls or removes tubes or catheters','3'],['+2 Agitated: frequent non-purposeful movement, fights ventilator','2'],['+1 Restless: anxious but movements not aggressive','1'],['0 Alert and calm','0'],['-1 Drowsy: awakens to voice, eye contact for more than 10 seconds','-1'],['-2 Light sedation: briefly awakens to voice, eye contact less than 10 seconds','-2'],['-3 Moderate sedation: movement or eye opening to voice, no eye contact','-3'],['-4 Deep sedation: no response to voice, movement to physical stimulation','-4'],['-5 Unarousable: no response to voice or physical stimulation','-5']]}],
  calc:function(v){ var c=+v.c; if(!ok(c)) return null; return {main:'RASS: '+(c>0?'+':'')+c, lines:[c>0?'Agitated. Look for pain, delirium, hypoxia and withdrawal before adding sedation.':c===0?'Alert and calm. A common target for light sedation.':c>=-2?'Light sedation range (-1 to -2). Often a target for ventilated patients.':'Deep sedation. Reduce sedatives if deep sedation is not intended.'], note:'Assess by observation first, then voice, then physical stimulus.'}; }});

add({id:'ort', title:'Opioid Risk Tool (ORT)', cat:'Pain', desc:'Screens for the risk of opioid misuse before starting long-term opioid therapy.',
  fields:[{k:'sex',label:'Sex',t:'s',opts:[['Female','f'],['Male','m']]},
    {k:'a',label:'Family history of alcohol misuse',t:'c'},{k:'b',label:'Family history of illegal drug misuse',t:'c'},{k:'c',label:'Family history of prescription drug misuse',t:'c'},
    {k:'d',label:'Personal history of alcohol misuse',t:'c'},{k:'e',label:'Personal history of illegal drug misuse',t:'c'},{k:'f',label:'Personal history of prescription drug misuse',t:'c'},
    {k:'g',label:'Age 16 to 45',t:'c'},{k:'h',label:'History of preadolescent sexual abuse',t:'c'},
    {k:'i',label:'Attention deficit disorder, obsessive-compulsive disorder, bipolar disorder or schizophrenia',t:'c'},{k:'j',label:'Depression',t:'c'}],
  calc:function(v){ var f=v.sex!=='m', s=0;
    s+=(v.a?(f?1:3):0)+(v.b?(f?2:3):0)+(v.c?4:0)+(v.d?3:0)+(v.e?4:0)+(v.f?5:0)+(v.g?1:0)+(v.h?(f?3:0):0)+(v.i?2:0)+(v.j?1:0);
    return {main:'ORT score: '+s, lines:[s<=3?'Low risk (0 to 3).':s<=7?'Moderate risk (4 to 7).':'High risk (8 or more).'], note:'This is the original Opioid Risk Tool. It screens risk of aberrant behavior and is not a diagnosis. It is a different tool from ORT-OUD.'}; }});

})();

/* build the public interface */
var order = {'Anesthesia':0,'Critical care':1,'Pain':2,'Emergency medicine':3};
C.sort(function(a,b){ return (b.fav?1:0)-(a.fav?1:0) || (order[a.cat]-order[b.cat]); });

function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
function get(id){ for(var i=0;i<C.length;i++) if(C[i].id===id) return C[i]; return null; }
function html(id){
  var c = get(id); if(!c) return '';
  var h = '<div class="calc" data-calc="'+esc(id)+'"><p class="calcdesc">'+esc(c.desc)+'</p>';
  c.fields.forEach(function(f){
    if(f.t==='n') h += '<label class="clab">'+esc(f.label)+(f.unit?' ('+esc(f.unit)+')':'')+'</label><input class="in" type="number" inputmode="decimal" step="any" data-k="'+f.k+'"'+(f.def!=null?' placeholder="'+f.def+'"':'')+'>';
    else if(f.t==='s'){ h += '<label class="clab">'+esc(f.label)+'</label><select class="in" data-k="'+f.k+'">'; if(c.fields.length&&f.opts&&/^f\d+$/.test(f.k)) h += '<option value="0">Select</option>'; f.opts.forEach(function(o){ h += '<option value="'+esc(o[1])+'">'+esc(o[0])+'</option>'; }); h += '</select>'; }
    else h += '<label class="cchk"><input type="checkbox" data-k="'+f.k+'"><span>'+esc(f.label)+(f.pts?' <b>(+'+f.pts+')</b>':'')+'</span></label>';
  });
  return h + '<div class="cres" aria-live="polite"></div><p class="cwarn">For education and quick reference. Check the result against your own judgment and local protocols before using it in patient care.</p></div>';
}
function bind(root){
  var box = root.querySelector('.calc'); if(!box) return; var c = get(box.getAttribute('data-calc'));
  function run(){
    var v = {};
    [].forEach.call(box.querySelectorAll('[data-k]'), function(el){
      var k = el.getAttribute('data-k');
      if(el.type==='checkbox') v[k] = el.checked;
      else if(el.type==='number') v[k] = el.value===''?NaN:parseFloat(el.value);
      else v[k] = el.value;
    });
    var r = null; try{ r = c.calc(v); }catch(e){ r = null; }
    var out = box.querySelector('.cres');
    if(!r){ out.innerHTML = '<div class="cempty">Enter the values above to see the result.</div>'; return; }
    out.innerHTML = '<div class="cmain">'+esc(r.main)+'</div>' + (r.lines||[]).map(function(l){ return '<div class="cline">'+esc(l)+'</div>'; }).join('') + (r.note||c.note ? '<div class="cnote">'+esc(r.note||c.note)+'</div>' : '');
  }
  box.addEventListener('input', run); box.addEventListener('change', run); run();
}
window.CALCS = {list:C, html:html, bind:bind, get:get};
})();
