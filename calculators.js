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
      return {main: (o.label||'Score')+': '+s, lines: res.lines||[], note: res.note};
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
