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
  add({id:o.id, title:o.title, cat:o.cat, desc:o.desc, fav:o.fav, fields:fields, note:o.note, sources:o.sources, under:o.under,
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
  top:'This calculator uses the historical 4-2-1 maintenance, fasting deficit and third-space method. It is shown for education. Current guidance favors individualized fluid therapy based on the type of surgery, volume status and comorbidities. Sources: Ostermann et al, Br J Anaesth 2024 (POQI consensus, https://www.bjanaesthesia.org/article/S0007-0912(24)00506-3/fulltext); Eichlseder et al, narrative review, 2026 (https://pmc.ncbi.nlm.nih.gov/articles/PMC12934445/).',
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
add({id:'pf', title:'PaO2/FiO2 Ratio and ARDS Severity', cat:'Critical care', desc:'Oxygenation ratio and severity by the 2023 global definition of ARDS. Enter PaO2, or SpO2 if there is no blood gas.',
  fields:[{k:'m',label:'Respiratory support',t:'s',opts:[['Intubated, PEEP 5 cmH2O or more','int'],['Not intubated: HFNO 30 L/min or more, or NIV/CPAP 5 cmH2O or more','non'],['Resource-limited setting (no PEEP or minimum flow needed)','res'],['None of these (ratio only)','none']]},
    {k:'p',label:'PaO2',t:'n',unit:'mmHg'},{k:'s',label:'SpO2 (used only without PaO2, 97% or less)',t:'n',unit:'%'},{k:'f',label:'FiO2 (percent, 21 to 100)',t:'n',unit:'%'}],
  calc:function(v){
    if(!ok(v.f)||v.f<21||v.f>100) return null;
    var usePF=ok(v.p)&&v.p>0, useSF=!usePF&&ok(v.s)&&v.s>0&&v.s<=100;
    if(!usePF&&!useSF) return null;
    if(useSF&&v.s>97) return {main:'SpO2 above 97%', lines:['SpO2/FiO2 is not valid above 97%. Lower the FiO2 until SpO2 is 97% or less, or use a blood gas.']};
    var x=(usePF?v.p:v.s)/(v.f/100), name=usePF?'PaO2/FiO2':'SpO2/FiO2';
    var hypox=usePF?x<=300:x<=315;
    var sev=usePF?(x<=100?'Severe':x<=200?'Moderate':'Mild'):(x<=148?'Severe':x<=235?'Moderate':'Mild');
    var line;
    if(!hypox) line='Does not meet the ARDS oxygenation criterion ('+(usePF?'PaO2/FiO2 300 or less':'SpO2/FiO2 315 or less')+').';
    else if(v.m==='int') line=sev+' ARDS oxygenation range (intubated).';
    else if(v.m==='non') line='Meets the oxygenation criterion for non-intubated ARDS. Severity grades apply to intubated patients.';
    else if(v.m==='res') line=usePF?'The resource-limited definition is based on SpO2/FiO2 (315 or less).':'Meets the oxygenation criterion for ARDS in a resource-limited setting.';
    else line='Low ratio, but ARDS needs one of the listed levels of support (except in resource-limited settings).';
    return {main:name+': '+r0(x), lines:[line,'Intubated severity: mild PaO2/FiO2 201 to 300 (SpO2/FiO2 236 to 315), moderate 101 to 200 (149 to 235), severe 100 or less (148 or less).'],
      note:'Also needed: a risk factor, onset or worsening within 1 week, bilateral opacities (X-ray or CT) or bilateral B lines or consolidation (ultrasound), and edema not mainly from heart failure or fluid overload. Above 1000 m altitude, multiply the ratio by barometric pressure / 760. On nasal or mask oxygen, FiO2 is about 21 + 3 x flow (L/min).'}; },
  under:'About the old version (Berlin, 2012): it used PaO2/FiO2 only, needed a ventilator or NIV with at least 5 cmH2O of PEEP or CPAP, and used chest X-ray or CT. The 2023 global definition adds high-flow nasal oxygen, SpO2/FiO2, lung ultrasound and a resource-limited category.',
  sources:[['Matthay 2024, global definition of ARDS','https://pmc.ncbi.nlm.nih.gov/articles/PMC10870872/']]});

add({id:'sf', title:'S/F Ratio (SpO2/FiO2)', cat:'Critical care', desc:'Non-invasive estimate of oxygenation when no blood gas is available.',
  fields:[{k:'s',label:'SpO2 (use 97% or less)',t:'n',unit:'%'},{k:'f',label:'FiO2 (percent, 21 to 100)',t:'n',unit:'%'}],
  calc:function(v){ if(!ok(v.s,v.f)||v.f<=0) return null; var x=v.s/(v.f/100), pf=(x-64)/0.84;
    var lines=['Estimated PaO2/FiO2: '+r0(pf)+' mmHg (from S/F = 64 + 0.84 x P/F)'];
    lines.push(x<=235?'S/F of 235 or less matches a P/F of about 200 or less.':x<=315?'S/F of 315 or less matches a P/F of about 300 or less.':'Above the usual ARDS thresholds.');
    return {main:'S/F ratio: '+r0(x), lines:lines, note:'Not reliable when SpO2 is above 97%, with poor perfusion or with dark skin pigmentation.'}; }});

score({id:'sofa', title:'SOFA-2 Score', cat:'Critical care', desc:'Sequential Organ Failure Assessment, 2025 update: organ dysfunction in adult ICU patients. Use the worst value of each system in 24 hours.', label:'SOFA-2 score',
  items:[
    {label:'Brain: GCS (if sedated, the last GCS before sedation; if unknown, score 0)', opts:[['GCS 15 (or thumbs-up, fist or peace sign)',0],['GCS 13 to 14, or localizes pain, or on drug treatment for delirium',1],['GCS 9 to 12, or withdraws from pain',2],['GCS 6 to 8, or flexion to pain',3],['GCS 3 to 5, or extension, no response or generalized myoclonus',4]]},
    {label:'Respiration: PaO2/FiO2 (S/F = SpO2/FiO2, only if no PaO2 and SpO2 below 98%)', opts:[['Above 300 (S/F above 300)',0],['300 or less (S/F 300 or less)',1],['225 or less (S/F 250 or less)',2],['150 or less (S/F 200 or less) with advanced ventilatory support',3],['75 or less (S/F 120 or less) with advanced ventilatory support, or ECMO',4]]},
    {label:'Cardiovascular (infusions for at least 1 hour; NE base + epinephrine, mcg/kg/min)', opts:[['MAP 70 mmHg or more, no vasopressor or inotrope',0],['MAP below 70, no vasopressor or inotrope',1],['NE + epinephrine 0.2 or less, or any other vasopressor or inotrope alone',2],['NE + epinephrine above 0.2 to 0.4, or 0.2 or less plus another agent',3],['NE + epinephrine above 0.4, or above 0.2 to 0.4 plus another agent, or mechanical support',4]]},
    {label:'Liver: total bilirubin (mg/dL)', opts:[['1.2 or less',0],['Above 1.2 to 3.0',1],['Above 3.0 to 6.0',2],['Above 6.0 to 12.0',3],['Above 12.0',4]]},
    {label:'Kidney: creatinine (mg/dL), urine output (mL/kg/h) or kidney replacement therapy (RRT)', opts:[['Creatinine 1.2 or less',0],['Creatinine up to 2.0, or urine below 0.5 for 6 to 12 h',1],['Creatinine up to 3.5, or urine below 0.5 for 12 h or more',2],['Creatinine above 3.5, or urine below 0.3 for 24 h or more, or anuria for 12 h or more',3],['On RRT, or meets criteria for RRT',4]]},
    {label:'Hemostasis: platelets (x10^3/microL)', opts:[['Above 150',0],['150 or less',1],['100 or less',2],['80 or less',3],['50 or less',4]]}],
  interpret:function(s){ return {lines:['Total from 0 to 24. A higher score means more organ dysfunction and a higher risk of death in ICU.'],
    note:'Missing values on day 1 are usually scored 0. Without advanced respiratory support the maximum respiratory score is 2, unless it is unavailable or ruled out by a treatment limit. ECMO for breathing scores 4 in respiration; ECMO for the circulation scores in both. Dopamine as the only vasopressor: 20 or less = 2, above 20 to 40 = 3, above 40 = 4 (mcg/kg/min). If vasoactive drugs are unavailable or limited, score MAP alone: 60 to 69 = 1, 50 to 59 = 2, 40 to 49 = 3, below 40 = 4. RRT criteria without RRT: creatinine above 1.2 or urine below 0.3 for over 6 h, plus potassium 6.0 or more, or pH 7.20 or less with bicarbonate 12 or less.'}; },
  under:'About the old version (SOFA, 1996): SOFA-2 (2025) replaces it here. The old score used PaO2/FiO2 cut-offs of 400, 300, 200 and 100, dopamine and dobutamine doses for the circulation, and different kidney, liver and platelet cut-offs. Do not compare totals from the two versions. The Sepsis-3 rule (a rise of 2 or more points) was defined with the old SOFA.',
  sources:[['Ranzani 2025, SOFA-2 (JAMA)','https://pmc.ncbi.nlm.nih.gov/articles/PMC12573119/']]});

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
    if(ok(v.alb)) lines.push('Albumin-corrected anion gap: '+r1(g+2.5*(4-v.alb))+' mmol/L');
    lines.push('Normal anion gap: 8 to 16 mEq/L (12 ± 4) without potassium, or 16 ± 4 mEq/L if potassium is included. Use the laboratory-specific reference interval.');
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
    var F={mo:1,mi:3,oxy:1.5,hmo:5,hmi:20,hc:1,cod:0.15,tra:0.2,tap:0.4,fi:0.3,fp:2.4}; if(!ok(v.dose)||!F[v.from]||!F[v.to]) return null;
    var mme=v.dose*F[v.from], full=mme/F[v.to], red=full*(1-(+v.red)/100);
    return {main:'About '+r0(mme)+' mg oral morphine equivalents per day', lines:['Equivalent daily dose of the new opioid: '+r1(full)+' mg','After the reduction: '+r1(red)+' mg per day (divide into doses by the usual interval)'], note:'Equianalgesic tables differ between sources and are only approximate. Reduce the new dose by 25 to 50% for incomplete cross-tolerance, more in older or frail patients. Methadone is not included because its conversion is not linear. Monitor closely for sedation and respiratory depression.'}; },
  under:'Changed: oral hydromorphone now uses a factor of 5 (CDC 2022). The old version used 4. CDC warns that these factors compare daily doses and should not by themselves set the dose when switching opioids.',
  sources:[['CDC 2022 opioid guideline, MME table (oral opioids and fentanyl patch)','https://www.cdc.gov/mmwr/volumes/71/rr/rr7103a1.htm']]});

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

score({id:'cha2ds2-vasc', title:'CHA2DS2-VASc score for thromboembolic risk in nonvalvular atrial fibrillation', cat:'Anesthesia', desc:'Estimates stroke and thromboembolism risk in nonvalvular atrial fibrillation and shows what the guidelines advise about oral anticoagulation. Score range 0 to 9.', label:'CHA2DS2-VASc score',
  items:[
    {label:'Congestive heart failure or left ventricular dysfunction', pts:1},
    {label:'Hypertension', pts:1},
    {label:'Age', opts:[['Under 65 years',0],['65 to 74 years',1],['75 years or older',2]]},
    {label:'Diabetes mellitus', pts:1},
    {label:'Prior stroke, TIA or thromboembolism', pts:2},
    {label:'Vascular disease (prior myocardial infarction, peripheral artery disease or aortic plaque)', pts:1},
    {label:'Female sex', pts:1}],
  fmt:function(s){ return 'CHA2DS2-VASc score: '+s+' of 9'; },
  interpret:function(s, v){
    var fem = !!v.f6, a = s - (fem?1:0), who = fem ? 'women' : 'men', cut = fem ? 3 : 2;
    var band = a<=0 ? 'Low risk: antithrombotic therapy is not offered ('+(fem?'score 1 in women':'score 0 in men')+') (2020 ESC guideline).'
      : a===1 ? 'Intermediate risk ('+(fem?'score 2 in women':'score 1 in men')+'): oral anticoagulation should be considered (2020 ESC guideline) or is reasonable (2023 ACC/AHA/ACCP/HRS guideline), based on net clinical benefit and the patient\'s preferences.'
      : 'High risk (score '+cut+' or more in '+who+'): oral anticoagulation is recommended (2020 ESC and 2023 ACC/AHA/ACCP/HRS guidelines).';
    return {lines:[band, 'Points: heart failure 1, hypertension 1, age 65 to 74 1, age 75 or older 2, diabetes 1, prior stroke, TIA or thromboembolism 2, vascular disease 1, female sex 1.'],
      note:'For nonvalvular atrial fibrillation. Decide with the patient and weigh bleeding risk; the score alone does not decide treatment. Sources: Lip et al, Chest 2010 (score); 2020 ESC atrial fibrillation guideline; 2023 ACC/AHA/ACCP/HRS atrial fibrillation guideline.'}; }});

add({id:'osm-gap', title:'Serum Osmolal Gap', cat:'Critical care', desc:'Difference between measured and calculated osmolality, for toxic alcohol screening.',
  fields:[{k:'osm',label:'Measured osmolality',t:'n',unit:'mOsm/kg'},{k:'na',label:'Sodium',t:'n',unit:'mmol/L'},{k:'g',label:'Glucose',t:'n',unit:'mg/dL'},{k:'bun',label:'BUN',t:'n',unit:'mg/dL'},{k:'et',label:'Ethanol (optional)',t:'n',unit:'mg/dL'}],
  calc:function(v){ if(!ok(v.osm,v.na,v.g,v.bun)) return null; var c=2*v.na+v.g/18+v.bun/2.8+(ok(v.et)?v.et/3.7:0), gap=v.osm-c;
    return {main:'Osmolal gap: '+r0(gap)+' mOsm/kg', lines:['Calculated osmolality: '+r0(c)+' mOsm/kg',gap>10?'Raised (above 10): consider methanol, ethylene glycol, isopropanol, propylene glycol, or ketoacidosis and lactic acidosis.':'Within the usual range (up to about 10).','Note: the ethanol term is ethanol (mg/dL) / 3.7, the clinically measured factor (Purssell 2001), not the theoretical 4.6.'], note:'A normal gap does not exclude a late presentation of toxic alcohol poisoning.'}; }});

add({id:'delta', title:'Delta Ratio (delta gap)', cat:'Critical care', desc:'Checks for a mixed acid-base disorder in a high anion gap acidosis.',
  fields:[{k:'ag',label:'Anion gap',t:'n',unit:'mmol/L'},{k:'hc',label:'Bicarbonate',t:'n',unit:'mmol/L'}],
  calc:function(v){ if(!ok(v.ag,v.hc)||v.hc>=24) return null; var r=(v.ag-12)/(24-v.hc);
    return {main:'Delta ratio: '+r2(r), lines:[r<0.4?'Below 0.4: associated non-gap (hyperchloremic) acidosis.':r<0.8?'0.4 to 0.8: mixed high gap and non-gap acidosis.':r<=2?'0.8 to 2: pure high anion gap acidosis.':'Above 2: high gap acidosis with an additional metabolic alkalosis or chronic respiratory acidosis.'], note:'Formula: (anion gap - 12) / (24 - bicarbonate).'}; }});

add({id:'fwd', title:'Free Water Deficit', cat:'Critical care', desc:'Water needed to correct hypernatremia.',
  fields:[{k:'wt',label:'Weight',t:'n',unit:'kg'},{k:'g',label:'Patient group',t:'s',opts:[['Adult man (0.6)','0.6'],['Adult woman (0.5)','0.5'],['Older man (0.5)','0.5'],['Older woman (0.45)','0.45'],['Child (0.6)','0.6']]},{k:'na',label:'Serum sodium',t:'n',unit:'mmol/L'}],
  calc:function(v){ if(!ok(v.wt,v.na)) return null; var tbw=v.wt*(+v.g), d=tbw*(v.na/140-1);
    return {main:'Free water deficit: '+r1(d)+' L', lines:['Total body water: '+r1(tbw)+' L','Formula: TBW x (sodium / 140 - 1)'], note:'Correct sodium by no more than 10 to 12 mmol/L in 24 hours (chronic hypernatremia) to limit brain edema. Add ongoing losses and maintenance.'}; }});

add({id:'hemo', title:'Oxygen Delivery and Hemodynamics', cat:'Critical care', desc:'Arterial oxygen content, oxygen delivery, cardiac index and systemic vascular resistance.',
  sources:[['Edwards, normal hemodynamic parameters (DO2 950 to 1150 mL/min)','https://assets-us-01.kc-usercontent.com/6239a81e-8f0f-0040-a1df-b4932a10f6ae/3147e913-4c5d-47cd-abcc-939e8ed2bbd4/pp--us-2312_v2.0_normal_hemodynamic_parameters_and_lab_values_exp_4-1-2026-1.pdf']],
  fields:[{k:'hb',label:'Hemoglobin',t:'n',unit:'g/dL'},{k:'sa',label:'SaO2',t:'n',unit:'%'},{k:'pa',label:'PaO2',t:'n',unit:'mmHg'},{k:'co',label:'Cardiac output',t:'n',unit:'L/min'},{k:'bsa',label:'BSA (optional)',t:'n',unit:'m2'},{k:'map',label:'MAP (optional)',t:'n',unit:'mmHg'},{k:'cvp',label:'CVP (optional)',t:'n',unit:'mmHg'}],
  calc:function(v){ if(!ok(v.hb,v.sa,v.pa,v.co)) return null; var cao2=1.34*v.hb*v.sa/100+0.003*v.pa, lines=['Oxygen delivery (DO2): '+r0(v.co*cao2*10)+' mL/min (normal about 950 to 1150)'];
    if(ok(v.bsa)&&v.bsa>0) lines.push('Cardiac index: '+r1(v.co/v.bsa)+' L/min/m2 (normal 2.5 to 4.0); DO2 index: '+r0(v.co*cao2*10/v.bsa)+' mL/min/m2');
    if(ok(v.map,v.cvp)) lines.push('SVR: '+r0(80*(v.map-v.cvp)/v.co)+' dyn.s/cm5 (normal about 800 to 1200)');
    return {main:'Arterial O2 content: '+r1(cao2)+' mL/dL', lines:lines, note:'CaO2 = 1.34 x Hb x SaO2 + 0.003 x PaO2.'}; }});

/* Hemodynamic Calculations: one entry with all hemodynamic monitoring indices, in groups */
(function(){
var SRC={
 ed:['Edwards','https://assets-us-01.kc-usercontent.com/6239a81e-8f0f-0040-a1df-b4932a10f6ae/3147e913-4c5d-47cd-abcc-939e8ed2bbd4/pp--us-2312_v2.0_normal_hemodynamic_parameters_and_lab_values_exp_4-1-2026-1.pdf'],
 li:['LiDCO','https://www.lidco.com/education/normal-hemodynamic-parameters/'],
 pi:['Getinge PiCCO','https://www.getinge.com/dam/hospital/documents/english/picco_decision_tree-46004-en.pdf'],
 lim:['Limits of PPV/SVV (Critical Care review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC5359814/'],
 fr:['Fluid responsiveness tests (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC6186547/'],
 pvi:['PVI study','https://pmc.ncbi.nlm.nih.gov/articles/PMC5709016/'],
 hf:['Invasive hemodynamics in heart failure (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC12230824/'],
 cs:['SCAI journal, cardiogenic shock','https://www.jscai.org/article/S2772-9303(24)01373-5/fulltext'],
 esc:['ESC/ERS 2022','https://academic.oup.com/eurheartj/article/43/38/3618/6673929'],
 ef:['ASE/EACVI (LV ejection fraction)','https://www.asecho.org/wp-content/uploads/2018/08/WFTF-Chamber-Quantification-Summary-Doc-Final-July-18.pdf'],
 rv:['ASE 2025 right heart','https://www.asecho.org/wp-content/uploads/2025/03/PIIS0894731725000379.pdf'],
 dd:['ASE diastolic function','https://asecho.org/wp-content/uploads/2025/07/Left-Ventricular-Diastolic-Function.pdf'],
 vti:['LVOT VTI (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC9885988/'],
 odm:['Deltex esophageal Doppler guide','https://www.deltex-academy.com/wp-content/uploads/2024/11/9052-5476-Iss-1.01-Using-the-TrueVue-monitor-in-the-OR.pdf'],
 co2:['CO2 gap (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC4733455/'],
 lac:['Lactate and ScvO2 (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC4239778/'],
 sv:['SvO2 (clinical review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC3334733/'],
 si:['Shock index (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC6360014/'],
 pp:['StatPearls, pulse pressure','https://www.ncbi.nlm.nih.gov/books/NBK482408/']
};
function f(k,label,unit){ return [k,label,unit||'']; }
/* row: [id, name, unit, value(x), low, high, normal text, formula, needs, source, extra(val,x)] */
function R(id,name,unit,val,lo,hi,range,formula,need,src,extra){ return {id:id,name:name,unit:unit,val:val,lo:lo,hi:hi,range:range,formula:formula,need:need,src:src,extra:extra}; }
function has(){ for(var i=0;i<arguments.length;i++){ var a=arguments[i]; if(a===null||a===undefined||!isFinite(a)) return false; } return true; }
function div(a,b){ return has(a,b)&&b>0?a/b:null; }
function mul(){ var p=1; for(var i=0;i<arguments.length;i++){ if(!has(arguments[i])) return null; p*=arguments[i]; } return p; }
function sub(a,b){ return has(a,b)?a-b:null; }
function var_(mx,mn){ return has(mx,mn)&&mx>=mn&&mx+mn>0?(mx-mn)/((mx+mn)/2)*100:null; }
function rise(a,b){ return has(a,b)&&a>0?(b-a)/a*100:null; }
function derive(v){
  var x={}; for(var k in v) x[k]=v[k];
  function g(k){ return has(x[k])?x[k]:null; }
  x.svE=has(x.edv,x.esv)&&x.edv>x.esv?x.edv-x.esv:null;
  x.COv=has(x.co)?x.co:div(mul(g('hr'),x.svE),1000);
  x.SV=x.svE!==null?x.svE:div(mul(g('co'),1000),g('hr'));
  x.BSA=has(x.bsa)?x.bsa:(has(x.ht,x.wt)&&x.ht>0&&x.wt>0?Math.sqrt(x.ht*x.wt/3600):null);
  x.CI=div(x.COv,x.BSA); x.SVIv=div(x.SV,x.BSA);
  x.MAPv=has(x.map)?x.map:(has(x.sbp,x.dbp)&&x.sbp>x.dbp?(x.sbp+2*x.dbp)/3:(has(x.svrin,x.COv,x.cvp)?x.COv*x.svrin/80+x.cvp:null));
  x.MPAP=has(x.mpap)?x.mpap:(has(x.pasp,x.padp)&&x.pasp>=x.padp?(x.pasp+2*x.padp)/3:null);
  x.mg=has(x.MAPv,x.cvp)&&x.MAPv>x.cvp?x.MAPv-x.cvp:null;
  x.pg=has(x.MPAP,x.paop)&&x.MPAP>x.paop?x.MPAP-x.paop:null;
  var S=has(x.sao2)?x.sao2/100:null, Sv=has(x.svo2)?x.svo2/100:null, Hb=g('hb');
  x.CaO2=has(Hb,S)?1.34*Hb*S+0.003*(has(x.pao2)?x.pao2:0):null;
  x.CvO2=has(Hb,Sv)?1.34*Hb*Sv+0.003*(has(x.pvo2)?x.pvo2:0):null;
  x.avd=sub(x.CaO2,x.CvO2);
  x.lvotSV=has(x.lvotd,x.vti)?Math.PI*Math.pow(x.lvotd/2,2)*x.vti:null;
  x.SVV=var_(g('svmax'),g('svmin')); if(x.SVV===null&&has(x.svv)) x.SVV=x.svv;
  x.PPV=var_(g('ppmax'),g('ppmin')); if(x.PPV===null&&has(x.ppv)) x.PPV=x.ppv;
  return x;
}
var DYN='dyn·s·cm⁻⁵', DYNI='dyn·s·cm⁻⁵·m²';
function fluid(t){ return function(v){ return v<10?'response unlikely':v<=t?'grey zone':'likely responder'; }; }
function above(t){ return function(v){ return v>t?'likely responder':'response unlikely'; }; }
var G=[
{t:'1. Cardiac output and pressures (CO, CI, SV, MAP)', in:[f('hr','Heart rate','bpm'),f('co','Cardiac output (or leave empty)','L/min'),f('edv','EDV','mL'),f('esv','ESV','mL'),f('sbp','Systolic BP','mmHg'),f('dbp','Diastolic BP','mmHg'),f('map','MAP from monitor','mmHg'),f('ht','Height','cm'),f('wt','Weight','kg'),f('bsa','BSA (instead of height, weight)','m²')],
 rows:[
 R('CI','Cardiac index','L/min/m²',function(x){return x.CI;},2.5,4,'2.5 to 4.0','CO / BSA','CO (or HR, EDV, ESV) and height, weight','ed'),
 R('CO','Cardiac output','L/min',function(x){return x.COv;},4,8,'4 to 8','HR x SV / 1000','CO, or HR, EDV, ESV','ed'),
 R('SV','Stroke volume','mL',function(x){return x.SV;},60,100,'60 to 100','CO x 1000 / HR, or EDV - ESV','EDV, ESV or CO, HR','ed'),
 R('SVI','Stroke volume index','mL/m²',function(x){return x.SVIv;},33,47,'33 to 47','SV / BSA','SV and BSA','ed'),
 R('EF','Left ventricular ejection fraction','%',function(x){return x.svE!==null?x.svE/x.edv*100:null;},52,74,'men 52 to 72, women 54 to 74','(EDV - ESV) / EDV x 100','EDV, ESV','ef'),
 R('MAP','Mean arterial pressure','mmHg',function(x){return x.MAPv;},70,105,'70 to 105','(SBP + 2 x DBP) / 3. Also CO x SVR / 80 + CVP','SBP, DBP','ed'),
 R('SBP','Systolic pressure','mmHg',function(x){return has(x.sbp)?x.sbp:null;},90,140,'90 to 140','Measured','SBP','ed'),
 R('DBP','Diastolic pressure','mmHg',function(x){return has(x.dbp)?x.dbp:null;},60,90,'60 to 90','Measured','DBP','ed'),
 R('PP','Pulse pressure','mmHg',function(x){return has(x.sbp,x.dbp)&&x.sbp>x.dbp?x.sbp-x.dbp:null;},null,null,'about 40. Narrow: below 25% of SBP. Wide: above 100','SBP - DBP','SBP, DBP','pp'),
 R('SI','Shock index','',function(x){return div(x.hr,x.sbp);},0.5,0.7,'0.5 to 0.7','HR / SBP','HR, SBP','si'),
 R('CPO','Cardiac power output','W',function(x){return div(mul(x.MAPv,x.COv),451);},0.6,null,'about 1.0 or more when healthy. Below 0.6 is a marker of cardiogenic shock','MAP x CO / 451','MAP, CO','cs'),
 R('CPI','Cardiac power index','W/m²',function(x){return mul(x.MAPv,x.CI,0.0022);},0.5,0.7,'0.5 to 0.7','MAP x CI x 0.0022','MAP, CI','ed')
]},
{t:'2. Filling pressures, resistance, ventricle work', in:[f('cvp','CVP / RAP','mmHg'),f('pasp','PA systolic','mmHg'),f('padp','PA diastolic','mmHg'),f('mpap','Mean PAP (or leave empty)','mmHg'),f('paop','PAOP (wedge)','mmHg'),f('rvsys','RV systolic','mmHg'),f('rvdia','RV diastolic','mmHg'),f('lap','LAP','mmHg'),f('svrin','SVR (only to work out MAP)',DYN),f('rvef','RV ejection fraction','%')],
 rows:[
 R('CVP','Central venous / right atrial pressure','mmHg',function(x){return has(x.cvp)?x.cvp:null;},2,6,'2 to 6','Measured','CVP','ed'),
 R('RVSP','RV systolic pressure','mmHg',function(x){return has(x.rvsys)?x.rvsys:null;},15,25,'15 to 25','Measured','RV systolic','ed'),
 R('RVDP','RV diastolic pressure','mmHg',function(x){return has(x.rvdia)?x.rvdia:null;},0,8,'0 to 8','Measured','RV diastolic','ed'),
 R('PASP','PA systolic pressure','mmHg',function(x){return has(x.pasp)?x.pasp:null;},15,25,'15 to 25','Measured','PA systolic','ed'),
 R('PADP','PA diastolic pressure','mmHg',function(x){return has(x.padp)?x.padp:null;},8,15,'8 to 15','Measured','PA diastolic','ed'),
 R('mPAP','Mean pulmonary artery pressure','mmHg',function(x){return x.MPAP;},10,20,'10 to 20. Above 20 meets the ESC/ERS pulmonary hypertension cut-off','(PASP + 2 x PADP) / 3','mPAP, or PA systolic and diastolic','ed'),
 R('PAOP','Wedge pressure','mmHg',function(x){return has(x.paop)?x.paop:null;},6,12,'6 to 12','Measured','PAOP','ed'),
 R('LAP','Left atrial pressure','mmHg',function(x){return has(x.lap)?x.lap:null;},6,12,'6 to 12','Measured','LAP','ed'),
 R('SVR','Systemic vascular resistance',DYN,function(x){return div(mul(80,x.mg),x.COv);},800,1200,'800 to 1200','(MAP - CVP) / CO x 80','MAP, CVP, CO','ed'),
 R('SVRI','Systemic vascular resistance index',DYNI,function(x){return div(mul(80,x.mg),x.CI);},1970,2390,'1970 to 2390','(MAP - CVP) / CI x 80','MAP, CVP, CI','ed'),
 R('PVR','Pulmonary vascular resistance',DYN,function(x){return div(mul(80,x.pg),x.COv);},100,160,'100 to 250 (Edwards), but above 160 (2 Wood units, resting right heart catheter) is raised by ESC/ERS 2022','(mPAP - PAOP) / CO x 80','mPAP, PAOP, CO','esc',function(v){return (v/80).toFixed(1)+' Wood units';}),
 R('PVRI','Pulmonary vascular resistance index',DYNI,function(x){return div(mul(80,x.pg),x.CI);},255,285,'255 to 285','(mPAP - PAOP) / CI x 80','mPAP, PAOP, CI','ed'),
 R('TPG','Transpulmonary gradient','mmHg',function(x){return sub(x.MPAP,x.paop);},null,12,'below 12','mPAP - PAOP','mPAP, PAOP','hf'),
 R('DPG','Diastolic pulmonary gradient','mmHg',function(x){return sub(x.padp,x.paop);},null,7,'below 7','PADP - PAOP','PA diastolic, PAOP','hf'),
 R('CVP/PAOP','Right to left filling pressure ratio','',function(x){return div(x.cvp,x.paop);},null,0.86,'up to 0.86 (above suggests a failing RV in infarct shock)','CVP / PAOP','CVP, PAOP','hf'),
 R('PAPi','PA pulsatility index','',function(x){return has(x.pasp,x.padp)?div(x.pasp-x.padp,x.cvp):null;},0.9,null,'below 0.9 suggests RV failure in infarct shock (cut-off differs in other settings)','(PASP - PADP) / CVP','PA systolic, diastolic, CVP','hf'),
 R('CPP','Coronary perfusion pressure','mmHg',function(x){return sub(x.dbp,x.paop);},60,80,'60 to 80','Diastolic BP - PAOP','DBP, PAOP','ed'),
 R('LVSWI','LV stroke work index','g·m/m²',function(x){return has(x.SVIv,x.MAPv,x.paop)?x.SVIv*(x.MAPv-x.paop)*0.0136:null;},50,62,'50 to 62','SVI x (MAP - PAOP) x 0.0136','SVI, MAP, PAOP','ed'),
 R('RVSWI','RV stroke work index','g·m/m²',function(x){return has(x.SVIv,x.MPAP,x.cvp)?x.SVIv*(x.MPAP-x.cvp)*0.0136:null;},5,10,'5 to 10','SVI x (mPAP - CVP) x 0.0136','SVI, mPAP, CVP','ed'),
 R('RVEF','RV ejection fraction','%',function(x){return has(x.rvef)?x.rvef:null;},40,60,'40 to 60','SV / RVEDV x 100','RV ejection fraction','ed'),
 R('RVEDV','RV end-diastolic volume','mL',function(x){return div(mul(x.SV,100),x.rvef);},100,160,'100 to 160','SV / RVEF','SV, RVEF','ed'),
 R('RVEDVI','RV end-diastolic volume index','mL/m²',function(x){return div(div(mul(x.SV,100),x.rvef),x.BSA);},59,94,'59 to 94','RVEDV / BSA','SV, RVEF, BSA','ed'),
 R('RVESV','RV end-systolic volume','mL',function(x){var e=div(mul(x.SV,100),x.rvef);return sub(e,x.SV);},50,100,'50 to 100','RVEDV - SV','SV, RVEF','ed')
]},
{t:'3. Fluid responsiveness (SVV, PPV, PLR)', note:'SVV, PPV, SPV, PVI and vein variation are reliable only with: fully controlled ventilation with no spontaneous breaths, tidal volume 8 mL/kg predicted body weight or more, regular rhythm, closed chest, no raised intra-abdominal pressure, reasonable lung compliance, and HR/RR ratio above 3.6. RV failure can also mislead.',
 in:[f('svmax','SV max','mL'),f('svmin','SV min','mL'),f('svv','or SVV from monitor','%'),f('ppmax','Pulse pressure max','mmHg'),f('ppmin','Pulse pressure min','mmHg'),f('ppv','or PPV from monitor','%'),f('spmax','Systolic pressure max','mmHg'),f('spmin','Systolic pressure min','mmHg'),f('pvi','PVI from pulse oximeter','%'),f('ivcmax','IVC max diameter','cm'),f('ivcmin','IVC min diameter','cm'),f('svcmax','SVC max diameter','cm'),f('svcmin','SVC min diameter','cm'),f('ijmax','Internal jugular max','cm'),f('ijmin','Internal jugular min','cm'),f('plr0','CO or SV before leg raise'),f('plr1','CO or SV during leg raise'),f('eeo0','CO before expiratory hold'),f('eeo1','CO during 15 s hold'),f('mfc0','SV before 100 mL bolus'),f('mfc1','SV after 100 mL bolus')],
 rows:[
 R('SVV','Stroke volume variation','%',function(x){return x.SVV;},null,13,'below 10 unlikely to respond, above 13 to 15 likely','(SVmax - SVmin) / SVmean x 100','SV max and min, or SVV','li',fluid(13)),
 R('PPV','Pulse pressure variation','%',function(x){return x.PPV;},null,13,'below 10 unlikely to respond, above 13 likely','(PPmax - PPmin) / PPmean x 100','PP max and min, or PPV','li',fluid(13)),
 R('SPV','Systolic pressure variation','mmHg',function(x){return sub(x.spmax,x.spmin);},null,null,'no single agreed cut-off. Follow the trend; PPV is preferred','SPmax - SPmin','systolic max and min','lim'),
 R('PVI','Pleth variability index','%',function(x){return has(x.pvi)?x.pvi:null;},null,14,'above 14 suggests fluid responsiveness','From the pulse oximeter','PVI','pvi',above(14)),
 R('IVC','Inferior vena cava distensibility','%',function(x){return var_(x.ivcmax,x.ivcmin);},null,12,'above 12 suggests response (controlled ventilation)','(Dmax - Dmin) / Dmean x 100','IVC max and min','fr',above(12)),
 R('SVC','Superior vena cava collapsibility','%',function(x){return has(x.svcmax,x.svcmin)&&x.svcmax>0?(x.svcmax-x.svcmin)/x.svcmax*100:null;},null,36,'above 36 suggests response (needs TEE)','(Dmax - Dmin) / Dmax x 100','SVC max and min','fr',above(36)),
 R('IJV','Internal jugular vein variation','%',function(x){return rise(x.ijmin,x.ijmax);},null,18,'above 18 suggests response','(Dmax - Dmin) / Dmin x 100','jugular max and min','fr',above(18)),
 R('PLR','Passive leg raising: rise in CO or SV','%',function(x){return rise(x.plr0,x.plr1);},null,10,'10 or more suggests response. Measure flow, not just blood pressure. Avoid with head injury or intra-abdominal hypertension','(during - before) / before x 100','before and during values','fr',above(9.99)),
 R('EEOT','End-expiratory occlusion test','%',function(x){return rise(x.eeo0,x.eeo1);},null,5,'5 or more suggests response (ventilated patient who can tolerate a 15 s hold)','(during - before) / before x 100','CO before and during hold','fr',above(4.99)),
 R('MFC','Mini fluid challenge (100 mL)','%',function(x){return rise(x.mfc0,x.mfc1);},null,6,'6 or more suggests response. Needs a very precise CO method','(after - before) / before x 100','SV before and after','fr',above(5.99))
]},
{t:'4. Oxygen delivery and perfusion (DO2, VO2, SvO2)', in:[f('hb','Hemoglobin','g/dL'),f('sao2','SaO2','%'),f('pao2','PaO2','mmHg'),f('svo2','SvO2 (mixed venous)','%'),f('pvo2','PvO2','mmHg'),f('scvo2','ScvO2 (central venous)','%'),f('sto2','Cerebral StO2','%'),f('paco2','Arterial PCO2','mmHg'),f('pvco2','Venous PCO2','mmHg'),f('lact','Lactate','mmol/L')],
 rows:[
 R('CaO2','Arterial O2 content','mL/dL',function(x){return x.CaO2;},17,20,'17 to 20','1.34 x Hb x SaO2 + 0.003 x PaO2','Hb, SaO2','ed'),
 R('CvO2','Venous O2 content','mL/dL',function(x){return x.CvO2;},12,15,'12 to 15','1.34 x Hb x SvO2 + 0.003 x PvO2','Hb, SvO2','ed'),
 R('a-vO2','Arteriovenous O2 difference','mL/dL',function(x){return x.avd;},4,6,'4 to 6','CaO2 - CvO2','CaO2, CvO2','ed'),
 R('DO2','Oxygen delivery','mL/min',function(x){return mul(x.CaO2,x.COv,10);},950,1150,'950 to 1150','CaO2 x CO x 10','CaO2, CO','ed'),
 R('DO2I','Oxygen delivery index','mL/min/m²',function(x){return mul(x.CaO2,x.CI,10);},500,600,'500 to 600','CaO2 x CI x 10','CaO2, CI','ed'),
 R('VO2','Oxygen consumption','mL/min',function(x){return mul(x.avd,x.COv,10);},200,250,'200 to 250','(CaO2 - CvO2) x CO x 10','a-v difference, CO','ed'),
 R('VO2I','Oxygen consumption index','mL/min/m²',function(x){return mul(x.avd,x.CI,10);},120,160,'120 to 160','(CaO2 - CvO2) x CI x 10','a-v difference, CI','ed'),
 R('O2ER','Oxygen extraction ratio','%',function(x){return div(mul(x.avd,100),x.CaO2);},22,30,'22 to 30','(CaO2 - CvO2) / CaO2 x 100','CaO2, CvO2','ed'),
 R('O2EI','Oxygen extraction index','%',function(x){return has(x.sao2,x.svo2)&&x.sao2>0?(x.sao2-x.svo2)/x.sao2*100:null;},20,25,'20 to 25','(SaO2 - SvO2) / SaO2 x 100','SaO2, SvO2','ed'),
 R('SvO2','Mixed venous saturation','%',function(x){return has(x.svo2)?x.svo2:null;},65,75,'65 to 75 (some references allow 60 to 80)','Pulmonary artery sample','SvO2','sv'),
 R('ScvO2','Central venous saturation','%',function(x){return has(x.scvo2)?x.scvo2:null;},70,80,'70 to 80. High can mean poor oxygen use','Central line sample','ScvO2','pi'),
 R('StO2','Cerebral tissue saturation','%',function(x){return has(x.sto2)?x.sto2:null;},60,80,'60 to 80. Trend from baseline matters','NIRS monitor','StO2','ed'),
 R('CO2 gap','Venous to arterial PCO2 difference','mmHg',function(x){return sub(x.pvco2,x.paco2);},null,6,'6 or less','PvCO2 - PaCO2','both PCO2 values','co2'),
 R('Lactate','Blood lactate','mmol/L',function(x){return has(x.lact)?x.lact:null;},null,2,'2 or less','Measured','lactate','lac')
]},
{t:'5. PiCCO, Doppler and echo', note:'Echo cut-offs are for transthoracic exams. PiCCO values depend on a good thermodilution calibration.',
 in:[f('gedi','GEDVI','mL/m²'),f('itbi','ITBVI','mL/m²'),f('elwi','EVLWI','mL/kg'),f('pvpi','PVPI'),f('cfi','CFI','1/min'),f('gef','GEF','%'),f('dpdt','dP/dt','mmHg/s'),f('hpi','HPI (0 to 100)'),f('ftc','Doppler FTc','ms'),f('pv','Doppler peak velocity','cm/s'),f('lvotd','LVOT diameter','cm'),f('vti','LVOT VTI','cm'),f('tapse','TAPSE','cm'),f('rvs','RV S′','cm/s'),f('fac','RV fractional area change','%'),f('ee','E/e′ (average)')],
 rows:[
 R('GEDVI','Global end-diastolic volume index','mL/m²',function(x){return has(x.gedi)?x.gedi:null;},680,800,'680 to 800','Transpulmonary thermodilution','GEDVI','pi'),
 R('ITBVI','Intrathoracic blood volume index','mL/m²',function(x){return has(x.itbi)?x.itbi:null;},850,1000,'850 to 1000','Transpulmonary thermodilution','ITBVI','pi'),
 R('EVLWI','Extravascular lung water index','mL/kg',function(x){return has(x.elwi)?x.elwi:null;},3,7,'3 to 7','Transpulmonary thermodilution','EVLWI','pi'),
 R('PVPI','Pulmonary vascular permeability index','',function(x){return has(x.pvpi)?x.pvpi:null;},1,3,'1 to 3','EVLW / pulmonary blood volume','PVPI','pi'),
 R('CFI','Cardiac function index','1/min',function(x){return has(x.cfi)?x.cfi:null;},4.5,6.5,'4.5 to 6.5','CI / GEDVI','CFI','pi'),
 R('GEF','Global ejection fraction','%',function(x){return has(x.gef)?x.gef:null;},25,35,'25 to 35','4 x SV / GEDV','GEF','pi'),
 R('dP/dt','Arterial pressure upslope','mmHg/s',function(x){return has(x.dpdt)?x.dpdt:null;},null,null,'follow the trend','Arterial waveform','dP/dt','pi'),
 R('Eadyn','Dynamic arterial elastance','',function(x){return div(x.PPV,x.SVV);},null,null,'follow the trend, with MAP response to fluid in mind','PPV / SVV','PPV and SVV (group 3)','ed'),
 R('HPI','Hypotension Prediction Index','',function(x){return has(x.hpi)?x.hpi:null;},null,85,'alarm above 85 (Edwards monitor)','Proprietary','HPI','ed'),
 R('FTc','Corrected flow time','ms',function(x){return has(x.ftc)?x.ftc:null;},330,360,'330 to 360. Also changes with afterload, so not preload alone','Esophageal Doppler','FTc','odm'),
 R('PV','Aortic peak velocity','cm/s',function(x){return has(x.pv)?x.pv:null;},null,null,'by age: 20 y 90 to 120, 40 y 80 to 110, 60 y 60 to 90, 70 y 50 to 80, 80 y 40 to 70','Esophageal Doppler','peak velocity','odm'),
 R('SV (echo)','Stroke volume by LVOT','mL',function(x){return x.lvotSV;},60,100,'60 to 100','3.14 x (LVOT diameter / 2)² x VTI','LVOT diameter, VTI','ed'),
 R('CO (echo)','Cardiac output by LVOT','L/min',function(x){return div(mul(x.lvotSV,x.hr),1000);},4,8,'4 to 8','Echo SV x HR / 1000','LVOT values and HR','ed'),
 R('VTI','LVOT velocity time integral','cm',function(x){return has(x.vti)?x.vti:null;},18,22,'18 to 22 (read with heart rate)','Pulsed wave Doppler','VTI','vti'),
 R('TAPSE','Tricuspid annular excursion','cm',function(x){return has(x.tapse)?x.tapse:null;},1.71,null,'above 1.7','M-mode','TAPSE','rv'),
 R('RV S′','RV tissue Doppler velocity','cm/s',function(x){return has(x.rvs)?x.rvs:null;},9.51,null,'above 9.5','Tissue Doppler','S′','rv'),
 R('RV FAC','RV fractional area change','%',function(x){return has(x.fac)?x.fac:null;},35.01,null,'above 35','(diastolic area - systolic area) / diastolic area','FAC','rv'),
 R('E/e′','Estimate of LV filling pressure','',function(x){return has(x.ee)?x.ee:null;},null,14,'below 8 usually normal, above 14 raised, 8 to 14 unclear','E / e′','E/e′','dd',function(v){return v<8?'usually normal':v>14?'raised':'indeterminate';})
]}
];
function fmt(v,u){ var a=Math.abs(v); return String(a>=100?Math.round(v):a>=10?Math.round(v*10)/10:Math.round(v*100)/100); }
function label(r,noUnit){
  var numeric=/^(men |below [\d.]+$|above [\d.]+$|[\d.]+ to [\d.]+($| \())/.test(r.range);
  return (numeric?'Normal: ':'Guide: ')+r.range+(!noUnit&&r.unit&&numeric&&r.range.indexOf('men ')!==0?' '+r.unit:'');
}
function status(r,v,x){
  if(r.id==='EF') return v<52?['low','amber']:v<54?['low for women','amber']:v<=72?['normal','green']:v<=74?['high for men','amber']:['high','amber'];
  if(r.id==='PP') return v<0.25*x.sbp?['narrow','amber']:v>100?['wide','amber']:['','grey'];
  if(r.id==='SVV'||r.id==='PPV') return [r.extra(v),v<10?'green':'amber'];
  if(r.id==='PVI'||r.id==='IVC'||r.id==='SVC'||r.id==='IJV'||r.id==='PLR'||r.id==='EEOT'||r.id==='MFC'){ var t=r.extra(v); return [t,t==='likely responder'?'amber':'green']; }
  if(r.id==='E/e′') return [r.extra(v),v<8?'green':'amber'];
  if(r.id==='CPO') return v<0.6?['low','red']:v<1?['below healthy level','amber']:['normal','green'];
  if(r.lo===null&&r.hi===null) return ['','grey'];
  var s=(r.lo!==null&&v<r.lo)?['low','amber']:(r.hi!==null&&v>r.hi)?['high','amber']:['normal','green'];
  if(r.id==='PAPi') return v<0.9?['below cut-off','amber']:['above cut-off','green'];
  if(r.id==='TPG'||r.id==='DPG'){ s=v<r.hi?['normal','green']:['high','amber']; }
  if(r.id==='PVR') s=v>160?['raised, '+r.extra(v),v>250?'red':'amber']:v<100?['low','amber']:['normal, '+r.extra(v),'green'];
  return s;
}
var CSS='.hd details.hg{border:1px solid #cfdde5;border-radius:14px;margin:12px 0;background:#fff;overflow:hidden}.hd summary{cursor:pointer;list-style:none}.hd summary::-webkit-details-marker{display:none}.hd .hg>summary{padding:14px;font-weight:700;background:#0f2a3d;color:#fff}.hd .hb{padding:10px}.hd .hin{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.hd .hin label{font-size:12px;line-height:1.3;color:#5b6b78;display:flex;flex-direction:column;justify-content:flex-end}.hd .hin input{width:100%;margin:3px 0 0;padding:9px;font-size:16px;border:1px solid #cfdde5;border-radius:10px;background:#fff;color:#12202b}.hd .hr{border-radius:10px;margin:6px 0;background:#eef1f5;color:#111}.hd .hr>summary{display:flex;justify-content:space-between;gap:8px;padding:9px 12px}.hd .hr b{font-size:15px}.hd .hr small{display:block;font-size:12px;color:#44525e;line-height:1.35}.hd .hv{text-align:right;font-weight:700;max-width:46%}.hd .hr.green{background:#cdeec6}.hd .hr.amber{background:#ffe0a3}.hd .hr.red{background:#ffb3b3}.hd .hd2{padding:0 12px 10px;font-size:13px;line-height:1.45}.hd .hwarn{background:#fff6da;border:1px solid #f0d58a;border-radius:10px;padding:10px;font-size:13px;margin-bottom:10px;color:#3a2f05}';
function html(){
  var h='<style>'+CSS+'</style><div class="hd"><p class="calcdesc">All hemodynamic monitoring numbers in one place. Open a group, type what you have, and read the results under it. Tap a result for its formula and source.</p><input class="in hfind" type="search" placeholder="Find: CI, SVV, DO2, wedge..." aria-label="Find an index">';
  G.forEach(function(g,i){
    h+='<details class="hg"'+(i===0?' open':'')+'><summary>'+esc(g.t)+'</summary><div class="hb">'+(g.note?'<div class="hwarn">'+esc(g.note)+'</div>':'')+'<div class="hin">';
    g.in.forEach(function(a){ h+='<label>'+esc(a[1])+(a[2]?' ('+esc(a[2])+')':'')+'<input type="number" inputmode="decimal" step="any" data-k="'+a[0]+'"></label>'; });
    h+='</div>';
    g.rows.forEach(function(r,j){
      h+='<details class="hr" data-r="'+i+'-'+j+'"><summary><span><b>'+esc(r.id)+'</b><small>'+esc(r.name)+'</small><small class="hn"></small></span><span class="hv">–</span></summary><div class="hd2"><p>Formula: '+esc(r.formula)+'</p><p>'+esc(label(r))+'</p><p>Source: <a href="'+esc(SRC[r.src][1])+'" target="_blank" rel="noopener">'+esc(SRC[r.src][0])+'</a></p></div></details>';
    });
    h+='</div></details>';
  });
  var seen=Object.keys(SRC).map(function(k){ return '<a href="'+esc(SRC[k][1])+'" target="_blank" rel="noopener">'+esc(SRC[k][0])+'</a>'; }).join(' · ');
  return h+'<p class="cwarn">Sources: '+seen+'</p><p class="cwarn">For education and quick reference. Normal ranges differ between references and monitors. Check the result against your own judgment and local protocols.</p></div>';
}
function bind(box){
  function run(){
    var v={}, bad=false;
    [].forEach.call(box.querySelectorAll('input[data-k]'),function(el){ var n=el.value===''?NaN:parseFloat(el.value); if(isFinite(n)&&n<0) n=NaN; if(isFinite(n)) v[el.getAttribute('data-k')]=n; });
    var x=derive(v);
    G.forEach(function(g,i){ g.rows.forEach(function(r,j){
      var row=box.querySelector('[data-r="'+i+'-'+j+'"]'), val=r.val(x), out=row.querySelector('.hv'), note=row.querySelector('.hn');
      var cls='hr';
      if(val===null||!isFinite(val)){ out.textContent='–'; note.textContent=label(r)+'. Needs '+r.need+'.'; }
      else { var s=status(r,val,x); out.textContent=fmt(val)+(r.unit?' '+r.unit:'')+(s[0]?' · '+s[0]:''); note.textContent=label(r,true); if(s[1]!=='grey') cls+=' '+s[1]; }
      row.className=cls;
    }); });
  }
  function find(q){
    q=q.trim().toLowerCase();
    [].forEach.call(box.querySelectorAll('details.hg'),function(g,i){
      var any=false;
      [].forEach.call(g.querySelectorAll('details.hr'),function(row){ var b=row.querySelector('b').textContent.toLowerCase(), n=row.querySelector('small').textContent.toLowerCase(); var hit=!q||b.indexOf(q)>-1||n.indexOf(q)>-1; row.hidden=!hit; if(hit) any=true; });
      g.hidden=!any; var inp=g.querySelector('.hin'), w=g.querySelector('.hwarn');
      inp.style.display=q?'none':''; if(w) w.style.display=q?'none':'';
      g.open=q?any:i===0;
    });
  }
  box.addEventListener('input',function(e){ if(e.target.classList.contains('hfind')) find(e.target.value); else run(); });
  run();
}
add({id:'hemodynamic-calcs', title:'Hemodynamic Calculations', cat:'Critical care',
  desc:'All hemodynamic monitoring indices: cardiac output and index, stroke volume variation, pulse pressure variation, pressures, resistances, oxygen delivery, PiCCO, Doppler and echo.',
  fields:[], custom:{html:html, bind:bind, groups:G, derive:derive}, calc:function(){ return null; }});
})();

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

var egriOptions=[
  ['opening','Mouth opening (interincisor distance)',[['4 cm or more',0],['Less than 4 cm',1]]],
  ['distance','Thyromental distance',[['More than 6.5 cm',0],['6.0 to 6.5 cm',1],['Less than 6.0 cm',2]]],
  ['mallampati','Modified Mallampati class',[['Class I',0],['Class II',1],['Class III or IV',2]]],
  ['neck','Neck movement (flexion to extension)',[['More than 90 degrees',0],['80 to 90 degrees',1],['Less than 80 degrees',2]]],
  ['jaw','Can the lower incisors move in front of the upper incisors?',[['Yes',0],['No',1]]],
  ['weight','Body weight',[['Under 90 kg',0],['90 to 110 kg',1],['Over 110 kg',2]]],
  ['history','History of difficult intubation',[['None',0],['Questionable',1],['Definite',2]]]
];
add({id:'elganzouri', title:'El-Ganzouri Risk Index (EGRI) / Simplified Airway Risk Index (SARI)', cat:'Anesthesia',
  desc:'Estimates the risk of difficult direct laryngoscopy. Select an answer for all seven factors.',
  sources:[['El-Ganzouri 1996','https://pubmed.ncbi.nlm.nih.gov/8638791/'],['Cortellazzi 2007','https://doi.org/10.1093/bja/aem297'],['ASA 2022','https://journals.lww.com/anesthesiology/fulltext/10.1097/aln.0000000000004002~2022-american-society-of-anesthesiologists-practice']],
  fields:egriOptions.map(function(f){ return {k:f[0],label:f[1],id:'calc-egri-'+f[0],t:'s',opts:[['Select','']].concat(f[2].map(function(o){return [o[0],String(o[1])];}))}; }),
  calc:function(v){
    var score=0;
    for(var i=0;i<egriOptions.length;i++){
      var f=egriOptions[i], answer=v[f[0]];
      if(!f[2].some(function(o){return String(o[1])===answer;})) return null;
      score+=Number(answer);
    }
    return {main:'EGRI / SARI score: '+score+' of 12',
      lines:[score<4?'0 to 3: lower estimated risk. A low score does not rule out a difficult airway.':score<7?'4 to 6: increased estimated risk. Consider videolaryngoscopy when appropriate and have rescue equipment and experienced help available.':'7 to 12: increased risk. Make a deliberate airway plan. An awake technique may be appropriate, but no score alone determines the technique.'],
      note:'A score of 4 or more flags increased risk. Choose the airway plan based on the full assessment and local guidelines.'};
  }});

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

/* ---------- BATCH 4 (coefficients and point tables checked against published sources) ---------- */
(function(){
score({id:'nhfs', title:'Nottingham Hip Fracture Score (NHFS)', cat:'Anesthesia', desc:'30-day mortality after hip fracture surgery.', label:'NHFS',
  items:[
    {label:'Age', opts:[['65 or younger (0)',0],['66 to 85 (+3)',3],['86 or older (+4)',4]]},
    {label:'Male sex', pts:1},
    {label:'Hemoglobin 10 g/dL or less on admission', pts:1},
    {label:'Abbreviated mental test score 6/10 or less on admission', pts:1},
    {label:'Living in an institution', pts:1},
    {label:'More than one comorbidity (MI, angina, CVA, TIA, hypertension, diabetes, asthma, COPD, bronchitis, rheumatoid arthritis, Parkinson disease, renal disease, liver disease, heart failure and others)', pts:1},
    {label:'Active malignancy within the last 20 years', pts:1}],
  interpret:function(s){ var m=[0.4,0.6,1.0,1.7,2.9,4.7,7.6,12.3,18.2,27.0,38.0][s];
    return {lines:['Predicted 30-day mortality: about '+m+'%.'], note:'Range 0 to 10. Original derivation (Nottingham, 2007). Mortality has fallen in newer cohorts, so the figures may overestimate current risk.'}; }});

score({id:'drip', title:'DRIP Score (drug-resistant pneumonia)', cat:'Critical care', desc:'Risk that community-onset pneumonia is caused by a drug-resistant organism.', label:'DRIP score',
  items:[
    {label:'MAJOR: antibiotic use within the last 60 days', pts:2},
    {label:'MAJOR: resident of long-term care (not assisted living or group home)', pts:2},
    {label:'MAJOR: tube feeding (nasogastric, nasojejunal or PEG)', pts:2},
    {label:'MAJOR: prior drug-resistant pneumonia within 1 year', pts:2},
    {label:'MINOR: hospitalization within the last 60 days', pts:1},
    {label:'MINOR: chronic pulmonary disease', pts:1},
    {label:'MINOR: poor functional status (Karnofsky below 70 or non-ambulatory)', pts:1},
    {label:'MINOR: H2 blocker or proton pump inhibitor within 14 days', pts:1},
    {label:'MINOR: active wound care at admission', pts:1},
    {label:'MINOR: MRSA colonization within 1 year', pts:1}],
  interpret:function(s){ return {lines:[s>=4?'4 or more: higher risk of drug-resistant pneumonia. Extended-spectrum antibiotics are likely needed.':'Below 4: lower risk. Treatment without extended-spectrum antibiotics may be considered.'], note:'Use local resistance patterns, culture history and clinical severity as well.'}; }});

score({id:'cdiva', title:'C-DIVA (difficult IV access)', cat:'Emergency medicine', desc:'Risk of difficult peripheral intravenous access.', label:'C-DIVA score',
  items:[
    {label:'Veins that can be seen', opts:[['Easy to see at several sites',0],['Seen at only a few sites',1],['No vein seen',2]]},
    {label:'Veins that can be felt', opts:[['Many palpable veins',0],['Few palpable veins',1],['No palpable veins',2]]},
    {label:'History of difficult access', opts:[['No difficulty',0],['Reported difficulty or recent missed attempts',1],['Major difficulty, such as previous central line or PICC',2]]},
    {label:'Clinical factors', opts:[['Not applicable',0],['Child, or urgent condition (ESI 3 to 4)',1],['Comorbidities or emergency condition (ESI 1 to 2)',2]]}],
  interpret:function(s){ return {lines:[s>=6?'6 or more: high risk. Consider ultrasound-guided access, intraosseous access, a PICC or a central line.':'Below 6: lower risk. A higher score means higher risk of failure on the first attempt.'], note:'Range 0 to 8. Not a sole predictor. Consider acuity and stability when choosing the access route.'}; }});

score({id:'baws', title:'Brief Alcohol Withdrawal Scale (BAWS)', cat:'Emergency medicine', desc:'Five-item bedside score for alcohol withdrawal severity.', label:'BAWS score',
  items:[
    {label:'Tremor', opts:[['None',0],['Not visible, can be felt',1],['Moderate, with arms extended',2],['At rest, arms not extended',3]]},
    {label:'Sweats', opts:[['None',0],['Mild, barely visible',1],['Beads of sweat',2],['Drenching sweats',3]]},
    {label:'Agitation', opts:[['Alert and calm (RASS 0)',0],['Restless, anxious (RASS +1)',1],['Agitated, non-purposeful movement (RASS +2)',2],['Very agitated or combative (RASS +3 or +4)',3]]},
    {label:'Orientation', opts:[['Oriented to person, place and time',0],['Disoriented to time or place, not both',1],['Disoriented to time and place',2],['Disoriented to person',3]]},
    {label:'Hallucinations (visual, auditory, tactile)', opts:[['None',0],['Mild, reality testing intact',1],['Moderate, more defined',2],['Severe, responding to internal stimuli',3]]}],
  interpret:function(s){ return {lines:[s<3?'Below 3: mild withdrawal.':s<=5?'3 to 5: moderate withdrawal.':s<=8?'6 to 8: severe withdrawal.':'Above 8: very severe withdrawal. Involve a physician.'], note:'Range 0 to 15. Medication dosing follows the local protocol. Reassess at the intervals the protocol sets.'}; }});

add({id:'camicu', title:'CAM-ICU (delirium)', cat:'Critical care', desc:'Delirium screen for ICU patients, including ventilated patients. Do it after a RASS of -3 or higher.',
  fields:[
    {k:'f1',label:'Feature 1: acute onset or fluctuating course of mental status',t:'c'},
    {k:'f2',label:'Feature 2: inattention (for example, fails the letter or picture attention test)',t:'c'},
    {k:'f3',label:'Feature 3: altered level of consciousness (RASS other than 0)',t:'c'},
    {k:'f4',label:'Feature 4: disorganized thinking (fails questions or commands)',t:'c'}],
  calc:function(v){ var pos=v.f1&&v.f2&&(v.f3||v.f4);
    return {main:pos?'CAM-ICU positive: delirium':'CAM-ICU negative', lines:[pos?'Features 1 and 2 are present, with feature 3 or 4.':'Delirium needs features 1 and 2, and either feature 3 or feature 4.'], note:'Look for causes (pain, hypoxia, drugs, infection, metabolic problems, withdrawal) and use non-drug measures first.'}; }});

score({id:'bops', title:'Behavioral Observational Pain Scale (BOPS)', cat:'Pain', desc:'Postoperative pain in children aged 1 to 7 years.', label:'BOPS score',
  items:[
    {label:'Facial expression', opts:[['Neutral or positive, composed, calm',0],['Negative, concerned',1],['Negative with grimace or distorted face',2]]},
    {label:'Verbalization', opts:[['Normal conversation, laughing, crowing',0],['Completely quiet, or sobbing or complaining not about pain',1],['Crying, screaming or complaining about pain',2]]},
    {label:'Body position', opts:[['Inactive, lying relaxed, or sitting or walking',0],['Restless, shifting, touching the wound',1],['Lying rigid or drawn up with limbs close to the body',2]]}],
  interpret:function(s){ return {lines:[s>=3?'3 or more: treat the pain and reassess.':'Below 3: pain is unlikely or mild.'], note:'Range 0 to 6.'}; }});

score({id:'cheops', title:'CHEOPS (Children\'s Hospital of Eastern Ontario Pain Scale)', cat:'Pain', desc:'Behavioral pain score for children aged 1 to 7 after surgery.', label:'CHEOPS score',
  items:[
    {label:'Cry', opts:[['No cry (1)',1],['Moaning (2)',2],['Crying (2)',2],['Screaming (3)',3]]},
    {label:'Facial expression', opts:[['Smiling (0)',0],['Composed, neutral (1)',1],['Grimace (2)',2]]},
    {label:'Child verbal', opts:[['Positive statements (0)',0],['Not talking (1)',1],['Complains, not about pain (1)',1],['Complains about pain (2)',2]]},
    {label:'Torso', opts:[['Neutral (1)',1],['Shifting, tense, shivering, upright or restrained (2)',2]]},
    {label:'Touch (wound)', opts:[['Not touching (1)',1],['Reaching, touching, grabbing or restrained (2)',2]]},
    {label:'Legs', opts:[['Neutral (1)',1],['Squirming, kicking, drawn up, standing or restrained (2)',2]]}],
  interpret:function(s){ return {lines:[s<=4?'4 is the lowest score and means no pain.':'Above 4: the child is likely to be in pain. Treat and reassess.'], note:'Range 4 to 13.'}; }});

var proc=[['Hernia (ventral, inguinal, femoral)',0,0],['Anorectal',-1.3530,-0.8470],['Aortic',1.0781,0.7178],['Bariatric',-1.0112,-0.6282],['Brain',0.7336,0.6841],['Breast',-2.6462,-2.3318],['Cardiac',0.2744,0.1382],['ENT (except thyroid or parathyroid)',0.1060,-0.3665],['Foregut or hepatopancreatobiliary',0.9694,1.0660],['Gallbladder, appendix, adrenals or spleen',-0.5668,-0.3951],['Intestinal',0.5737,0.6169],['Neck (thyroid or parathyroid)',-0.5271,-0.0872],['Obstetric or gynecologic',-1.2431,-0.4101],['Orthopedic and non-vascular extremity',-0.8577,-0.5415],['Other abdominal',0.2416,0.4021],['Peripheral vascular',-0.2389,-0.4519],['Skin',-0.3206,-0.5075],['Spine',-0.5220,-0.5672],['Non-esophageal thoracic',0.6715,0.8901],['Vein',-2.0080,-1.4760],['Urology',0.3093,0.1076]];
var procOpts=proc.map(function(p,i){ return [p[0],String(i)]; });
var asaOpts=[['ASA 1: normal healthy','1'],['ASA 2: mild systemic disease','2'],['ASA 3: severe systemic disease','3'],['ASA 4: constant threat to life','4'],['ASA 5: moribund','5']];
var fsOpts=[['Independent','0'],['Partially dependent','1'],['Totally dependent','2']];
var sepOpts=[['None','0'],['Preoperative SIRS','1'],['Preoperative sepsis','2'],['Preoperative septic shock','3']];
add({id:'gupta-prf', title:'Gupta Postoperative Respiratory Failure Risk', cat:'Anesthesia', desc:'Risk of ventilation for more than 48 hours after surgery, or unplanned intubation within 30 days (NSQIP model).',
  fields:[{k:'fs',label:'Functional status',t:'s',opts:fsOpts},{k:'asa',label:'ASA physical status',t:'s',opts:asaOpts},{k:'sep',label:'Sepsis',t:'s',opts:sepOpts},{k:'em',label:'Emergency case',t:'s',opts:[['No','0'],['Yes','1']]},{k:'pr',label:'Type of procedure',t:'s',opts:procOpts}],
  calc:function(v){ var A={1:-3.5265,2:-2.0008,3:-0.6201,4:0.2441,5:0}, F=[0,0.7678,1.4046], S=[-0.7840,0,0.2752,0.9035];
    var x=-1.7397+A[v.asa]+F[+v.fs]+S[+v.sep]+(+v.em?0:-0.5739)+proc[+v.pr][1], p=100*Math.exp(x)/(1+Math.exp(x));
    return {main:'Risk of postoperative respiratory failure: '+(p<10?r1(p):r0(p))+'%', lines:[], note:'Logistic model from Gupta et al., Chest 2011, from ACS NSQIP data (adult non-cardiac and cardiac surgery). Use for counselling and planning, not as a sole decision tool.'}; }});
add({id:'gupta-pna', title:'Gupta Postoperative Pneumonia Risk', cat:'Anesthesia', desc:'Risk of pneumonia within 30 days of surgery (NSQIP model).',
  fields:[{k:'age',label:'Age',t:'n',unit:'years'},{k:'copd',label:'COPD causing disability or hospitalization, or FEV1 below 75%',t:'s',opts:[['No','0'],['Yes','1']]},{k:'fs',label:'Functional status',t:'s',opts:fsOpts},{k:'asa',label:'ASA physical status',t:'s',opts:asaOpts},{k:'sep',label:'Sepsis',t:'s',opts:sepOpts},{k:'sm',label:'Smoked within the last year',t:'s',opts:[['No','0'],['Yes','1']]},{k:'pr',label:'Type of procedure',t:'s',opts:procOpts}],
  calc:function(v){ if(!ok(v.age)) return null; var A={1:-3.0225,2:-1.6057,3:-0.4915,4:0.0123,5:0}, F=[0,0.7653,0.9400], S=[-0.7641,0,-0.0842,0.1048];
    var x=-2.8977+0.0144*v.age+(+v.copd?0:-0.4553)+F[+v.fs]+A[v.asa]+S[+v.sep]+(+v.sm?0:-0.4306)+proc[+v.pr][2], p=100*Math.exp(x)/(1+Math.exp(x));
    return {main:'Risk of postoperative pneumonia: '+(p<10?r1(p):r0(p))+'%', lines:[], note:'Logistic model from Gupta et al., Mayo Clin Proc 2013, from ACS NSQIP data. Use for counselling and planning, not as a sole decision tool.'}; }});

function band(x,cuts,pts){ for(var i=0;i<cuts.length;i++){ if(x<=cuts[i]) return pts[i]; } return pts[cuts.length]; }
add({id:'apache2', title:'APACHE II Score', cat:'Critical care', desc:'Severity of illness in ICU patients. Use the worst value in the first 24 hours. Leave a value blank to score it as 0 (normal).',
  fields:[
    {k:'t',label:'Core temperature',t:'n',unit:'C'},{k:'map',label:'Mean arterial pressure',t:'n',unit:'mmHg'},{k:'hr',label:'Heart rate',t:'n',unit:'bpm'},{k:'rr',label:'Respiratory rate',t:'n',unit:'per min'},
    {k:'fio2',label:'FiO2 (percent)',t:'n',unit:'%'},{k:'aado2',label:'A-aDO2 (use if FiO2 is 50% or more)',t:'n',unit:'mmHg'},{k:'pao2',label:'PaO2 (use if FiO2 is below 50%)',t:'n',unit:'mmHg'},
    {k:'ph',label:'Arterial pH',t:'n'},{k:'na',label:'Sodium',t:'n',unit:'mmol/L'},{k:'k',label:'Potassium',t:'n',unit:'mmol/L'},{k:'cr',label:'Creatinine',t:'n',unit:'mg/dL'},{k:'arf',label:'Acute renal failure (doubles the creatinine points)',t:'c'},
    {k:'hct',label:'Hematocrit',t:'n',unit:'%'},{k:'wbc',label:'White blood cells',t:'n',unit:'x1000/microL'},{k:'gcs',label:'Glasgow Coma Scale',t:'n'},{k:'age',label:'Age',t:'n',unit:'years'},
    {k:'ch',label:'Chronic health status',t:'s',opts:[['None','0'],['Severe organ insufficiency or immunocompromise, elective postoperative patient (2)','2'],['Severe organ insufficiency or immunocompromise, non-operative or emergency postoperative patient (5)','5']]}],
  calc:function(v){ if(!ok(v.age)) return null;
    function ab(x,lo,hi){ /* lo: [[max,pts],...] ascending thresholds for low side; hi: for high side */ return x; }
    var s=0, d=[];
    function add2(name,p){ s+=p; d.push(name+' '+p); }
    if(ok(v.t)) add2('Temp',v.t>=41?4:v.t>=39?3:v.t>=38.5?1:v.t>=36?0:v.t>=34?1:v.t>=32?2:v.t>=30?3:4);
    if(ok(v.map)) add2('MAP',v.map>=160?4:v.map>=130?3:v.map>=110?2:v.map>=70?0:v.map>=50?2:4);
    if(ok(v.hr)) add2('HR',v.hr>=180?4:v.hr>=140?3:v.hr>=110?2:v.hr>=70?0:v.hr>=55?2:v.hr>=40?3:4);
    if(ok(v.rr)) add2('RR',v.rr>=50?4:v.rr>=35?3:v.rr>=25?1:v.rr>=12?0:v.rr>=10?1:v.rr>=6?2:4);
    if(ok(v.fio2)&&v.fio2>=50){ if(ok(v.aado2)) add2('A-aDO2',v.aado2>=500?4:v.aado2>=350?3:v.aado2>=200?2:0); }
    else if(ok(v.pao2)) add2('PaO2',v.pao2>70?0:v.pao2>=61?1:v.pao2>=55?3:4);
    if(ok(v.ph)) add2('pH',v.ph>=7.7?4:v.ph>=7.6?3:v.ph>=7.5?1:v.ph>=7.33?0:v.ph>=7.25?2:v.ph>=7.15?3:4);
    if(ok(v.na)) add2('Na',v.na>=180?4:v.na>=160?3:v.na>=155?2:v.na>=150?1:v.na>=130?0:v.na>=120?2:v.na>=111?3:4);
    if(ok(v.k)) add2('K',v.k>=7?4:v.k>=6?3:v.k>=5.5?1:v.k>=3.5?0:v.k>=3?1:v.k>=2.5?2:4);
    if(ok(v.cr)){ var c=v.cr>=3.5?4:v.cr>=2?3:v.cr>=1.5?2:v.cr>=0.6?0:2; add2('Creatinine',v.arf?2*c:c); }
    if(ok(v.hct)) add2('Hct',v.hct>=60?4:v.hct>=50?2:v.hct>=46?1:v.hct>=30?0:v.hct>=20?2:4);
    if(ok(v.wbc)) add2('WBC',v.wbc>=40?4:v.wbc>=20?2:v.wbc>=15?1:v.wbc>=3?0:v.wbc>=1?2:4);
    if(ok(v.gcs)) add2('GCS',15-Math.min(15,Math.max(3,v.gcs)));
    var aps=s, ap=v.age<=44?0:v.age<=54?2:v.age<=64?3:v.age<=74?5:6, ch=+v.ch||0, tot=aps+ap+ch;
    return {main:'APACHE II: '+tot+' (maximum 71)', lines:['Acute physiology score: '+aps,'Age points: '+ap,'Chronic health points: '+ch], note:'A higher score means a higher risk of hospital death. Mortality prediction depends on the diagnosis and is not given here. Use the worst value in the first 24 hours of ICU stay.'}; }});

})();

/* ---------- ABG interpreter (Henderson-Hasselbalch, Winter, albumin-corrected anion gap, delta ratio, A-a gradient) ---------- */
var ABGCM=[["Metabolic acidosis", ["Check the anion gap first (Na, Cl, HCO3; correct for albumin).", "High gap: ketoacidosis, lactic acidosis, kidney failure, toxins.", "Normal gap: diarrhea or fistula losses, renal tubular acidosis, rapid saline infusion, acetazolamide.", "Check: lactate, glucose, BUN/creatinine, chloride, potassium; ketones.", "Treat the cause. A PaCO2 above Winter's range means an added respiratory acidosis."]], ["High anion gap", ["Ketoacidosis: diabetic, alcoholic, starvation.", "Lactic acidosis: shock (including septic), hypoxia from lung disease, seizures, metformin, carbon monoxide, cyanide, propofol, iron, isoniazid.", "Kidney failure, rhabdomyolysis.", "Toxins: methanol, ethylene glycol, salicylates.", "Check: lactate, renal function, ketones, osmolal gap, drug and toxin history.", "Advice: check CK."]], ["Normal anion gap acidosis", ["Causes: diarrhea, enteric fistula or ileostomy, renal tubular acidosis, rapid saline infusion, acetazolamide, ureteric diversion, hypoaldosteronism.", "Check: chloride, potassium, renal function, urine electrolytes (urine anion gap)."]], ["Metabolic alkalosis", ["Causes: vomiting or NG suction, diuretics, volume or chloride depletion, low potassium, alkali load (bicarbonate, calcium-carbonate antacids), mineralocorticoid excess, after chronic hypercapnia.", "Check: potassium, magnesium, calcium, volume status, urine chloride.", "Urine chloride below 20 mEq/L: usually responds to 0.9% saline. Correct low potassium and magnesium."]], ["Respiratory acidosis", ["Causes: opioids, sedatives, anesthetics; CNS injury, COPD, asthma, airway obstruction, neuromuscular weakness; obesity hypoventilation, chest wall disease.", "Advice: also think of residual neuromuscular block.", "Check: airway, breathing, consciousness.", "Advice: check ventilator settings and repeat the gas.", "In chronic CO2 retention give oxygen carefully, aiming for PaO2 about 60 mmHg. Do not withhold it from a hypoxemic patient."]], ["Respiratory alkalosis", ["Causes: hypoxemia, pain, anxiety, fever, CNS disease; sepsis, pulmonary embolism, pregnancy, liver disease, salicylates; over-ventilation on a ventilator.", "Look for hypoxemia, sepsis and PE before calling it anxiety."]], ["Mixed acidosis", ["Think of: salicylate poisoning with respiratory failure.", "Treat each disorder.", "Advice: also think of cardiac arrest, shock with respiratory failure, pulmonary edema, sedative or toxin overdose.", "Advice: support ventilation and circulation."]], ["Mixed alkalosis", ["Advice: think of vomiting, NG suction or diuretics together with hyperventilation (ventilator, liver disease, pregnancy, sepsis, pain).", "Severe alkalemia can cause arrhythmia and seizures. Check potassium, calcium, magnesium."]], ["Normal pH, two abnormal values", ["A normal pH can hide a mixed disorder. Compare with the expected compensation and the clinical history (lung disease, kidney failure, drugs).", "Advice: compare with previous gases."]], ["Second (additional) disorder", ["Look for a separate cause for each process.", "Example: salicylate poisoning (metabolic acidosis with respiratory alkalosis).", "Advice: also sepsis (same pair), and COPD with diuretics or vomiting (alkalosis with respiratory acidosis).", "Advice: if the second finding is only just outside the range, repeat the gas before acting on it."]], ["Hypoxemia", ["Severe hypoxemia.", "Confirm the sample is arterial: venous PO2 cannot be used to judge oxygenation. Compare with SpO2.", "Record FiO2: the A-a gradient depends on it.", "Causes: V/Q mismatch, shunt, hypoventilation; low inspired oxygen.", "Advice: also think of a diffusion defect.", "Give oxygen as needed and treat the cause."]], ["Raised osmolal gap", ["Toxic alcohols: methanol, ethylene glycol, isopropanol (raises the gap without acidosis), diethylene glycol, propylene glycol.", "Other causes: ethanol not entered, ketoacidosis, lactic acidosis, kidney failure, mannitol, shock.", "If toxic alcohol is possible: check levels, anion gap, renal function; call poison control or a toxicologist early.", "A normal gap does not exclude toxic alcohol poisoning, especially late."]], ["No clear primary cause", ["Advice: these values do not fit together. Check the entries and the sample, then repeat the gas."]]];
add({id:'abg', title:'Arterial Blood Gas Interpreter (ABG)', cat:'Critical care', fav:2, desc:'Enter the values you have. Only pH and PaCO2 are required. Each extra value adds to the interpretation. Tap a result card for formula, values, meaning, causes and next steps.',
  fields:[
    {k:'ph',label:'pH',t:'n'},{k:'pco2',label:'PaCO2',t:'n',unit:'mmHg'},{k:'hco3',label:'HCO3 (blank = calculated from pH and PaCO2)',t:'n',unit:'mmol/L'},{k:'be',label:'Base excess',t:'n',unit:'mmol/L'},
    {k:'pao2',label:'PaO2',t:'n',unit:'mmHg'},{k:'fio2',label:'FiO2 (21 for room air)',t:'n',unit:'%'},{k:'pb',label:'Barometric pressure (blank = 760)',t:'n',unit:'mmHg'},{k:'p50',label:'P50 (blank = standard 26.76)',t:'n',unit:'mmHg'},{k:'age',label:'Age',t:'n',unit:'years'},{k:'tmp',label:'Patient temperature (blank = 37)',t:'n',unit:'C'},
    {k:'hb',label:'Hemoglobin',t:'n',unit:'g/dL'},{k:'sao2',label:'SaO2, functional (blank = estimated from PaO2)',t:'n',unit:'%'},{k:'cohb',label:'Carboxyhemoglobin (COHb)',t:'n',unit:'%'},{k:'methb',label:'Methemoglobin (MetHb)',t:'n',unit:'%'},
    {k:'na',label:'Sodium',t:'n',unit:'mmol/L'},{k:'k',label:'Potassium',t:'n',unit:'mmol/L'},{k:'cl',label:'Chloride',t:'n',unit:'mmol/L'},{k:'alb',label:'Albumin',t:'n',unit:'g/dL'},{k:'lac',label:'Lactate',t:'n',unit:'mmol/L'},{k:'glu',label:'Glucose',t:'n',unit:'mg/dL'},{k:'bun',label:'BUN (optional, for total osmolality)',t:'n',unit:'mg/dL'},{k:'osm',label:'Measured osmolality (optional, for osmolal gap)',t:'n',unit:'mOsm/kg'},{k:'etoh',label:'Ethanol (optional, for osmolal gap)',t:'n',unit:'mg/dL'},{k:'svo2',label:'Mixed venous SaO2 (SvO2)',t:'n',unit:'%'},{k:'pvo2',label:'Mixed venous PO2 (PvO2, optional)',t:'n',unit:'mmHg'},{k:'co',label:'Cardiac output',t:'n',unit:'L/min'},{k:'map_aw',label:'Mean airway pressure (ventilated patients)',t:'n',unit:'cmH2O'},
    {k:'chr',label:'Respiratory disorder is known to be chronic (days to weeks)',t:'c'},{k:'ven',label:'This is a venous sample',t:'c'}],
  calc:function(v){
    if(!ok(v.ph,v.pco2)) return null;
    /* Entry check: a value outside its unit's possible range stops the interpretation until it is corrected or the field is cleared. Blank optional fields keep their usual behavior (the defaults shown in their labels apply). Bounds are unit or physics based, not clinical cutoffs: pH is on the 0 to 14 scale; percentages run 0 to 100 and the dyshemoglobins cannot exceed 100% combined; concentrations and pressures are never negative; gas tensions are above zero and, by Dalton's law, cannot exceed the barometric pressure (checked only when a barometric pressure was entered); temperature is above absolute zero. */
    var badEntries=[];
    var pbEntered=ok(v.pb)&&v.pb>0;
    function inv(k,label,unit,test,range){
      if(v['$bad'+k]){ badEntries.push(label+' (enter a number)'); return; }
      if(!ok(v[k])) return;
      if(!test(v[k])) badEntries.push(label+' = '+v[k]+(unit?' '+unit:'')+' (possible: '+range+')');
    }
    inv('ph','pH','',function(x){return x>0&&x<=14;},'above 0, up to 14');
    inv('pco2','PaCO2','mmHg',function(x){return x>0&&(!pbEntered||x<=v.pb);},'above 0'+(pbEntered?', up to the barometric pressure ('+v.pb+' mmHg)':''));
    inv('hco3','HCO3','mmol/L',function(x){return x>0;},'above 0');
    inv('pao2','PaO2','mmHg',function(x){return x>0&&(!pbEntered||x<=v.pb);},'above 0'+(pbEntered?', up to the barometric pressure ('+v.pb+' mmHg)':''));
    inv('fio2','FiO2','%',function(x){return x>0&&x<=100;},'1 to 100');
    inv('pb','Barometric pressure','mmHg',function(x){return x>0;},'above 0');
    inv('p50','P50','mmHg',function(x){return x>0;},'above 0');
    inv('age','Age','years',function(x){return x>=0;},'0 or more');
    inv('tmp','Temperature','C',function(x){return x>-273.15;},'above absolute zero (-273.15 C)');
    inv('hb','Hemoglobin','g/dL',function(x){return x>=0;},'0 or more');
    inv('sao2','SaO2','%',function(x){return x>=0&&x<=100;},'0 to 100');
    inv('cohb','COHb','%',function(x){return x>=0&&x<=100;},'0 to 100');
    inv('methb','MetHb','%',function(x){return x>=0&&x<=100;},'0 to 100');
    inv('na','Sodium','mmol/L',function(x){return x>=0;},'0 or more');
    inv('k','Potassium','mmol/L',function(x){return x>=0;},'0 or more');
    inv('cl','Chloride','mmol/L',function(x){return x>=0;},'0 or more');
    inv('alb','Albumin','g/dL',function(x){return x>=0;},'0 or more');
    inv('lac','Lactate','mmol/L',function(x){return x>=0;},'0 or more');
    inv('glu','Glucose','mg/dL',function(x){return x>=0;},'0 or more');
    inv('bun','BUN','mg/dL',function(x){return x>=0;},'0 or more');
    inv('osm','Measured osmolality','mOsm/kg',function(x){return x>0;},'above 0');
    inv('etoh','Ethanol','mg/dL',function(x){return x>=0;},'0 or more');
    inv('svo2','SvO2','%',function(x){return x>=0&&x<=100;},'0 to 100');
    inv('pvo2','PvO2','mmHg',function(x){return x>0&&(!pbEntered||x<=v.pb);},'above 0'+(pbEntered?', up to the barometric pressure ('+v.pb+' mmHg)':''));
    inv('co','Cardiac output','L/min',function(x){return x>0;},'above 0');
    inv('map_aw','Mean airway pressure','cmH2O',function(x){return x>=0;},'0 or more');
    if(ok(v.cohb)&&ok(v.methb)&&v.cohb+v.methb>100) badEntries.push('COHb + MetHb = '+r1(v.cohb+v.methb)+' % (possible: up to 100% combined)');
    if(badEntries.length) return {main:'',cards:[{title:'Check '+badEntries.length+' entr'+(badEntries.length===1?'y':'ies')+' before the interpretation runs',tone:'red',details:badEntries.map(function(x){return 'Out of range: '+x+'.';}).concat(['Correct each value above. If a field is optional, you can clear it instead and the default shown in its label applies. pH and PaCO2 are required.']) }],note:'No interpretation was produced.'};
    var ph=v.ph, pc=v.pco2, calc=false, h=v.hco3;
    if(!ok(h)){ h=0.03*pc*Math.pow(10,ph-6.1); calc=true; }
    var cards=[], extras=[], checked=false;
    function card(t,tone,d){ cards.push({title:t,tone:tone,details:d}); }
    var acid=ph<7.35, alk=ph>7.45, hi=pc>45, lo=pc<35, hh=h>26, hl=h<22, res=null, met=null, main;
    if(acid){ if(hi&&hl){main='Mixed respiratory and metabolic acidosis';res='acid';met='acid';} else if(hi){main='Respiratory acidosis';res='acid';} else if(hl){main='Metabolic acidosis';met='acid';} else main='Acidemia, no clear primary cause'; }
    else if(alk){ if(lo&&hh){main='Mixed respiratory and metabolic alkalosis';res='alk';met='alk';} else if(lo){main='Respiratory alkalosis';res='alk';} else if(hh){main='Metabolic alkalosis';met='alk';} else main='Alkalemia, no clear primary cause'; }
    else if(hi&&hh){main='Normal pH: compensated respiratory acidosis or mixed disorder';res='acid';met='alk';}
    else if(lo&&hl){main='Normal pH: compensated respiratory alkalosis or mixed disorder';res='alk';met='acid';}
    else if(hi){main='Normal pH with high PaCO2: compensated respiratory acidosis or mixed disorder';res='acid';}
    else if(lo){main='Normal pH with low PaCO2: compensated respiratory alkalosis or mixed disorder';res='alk';}
    else if(hl){main='Normal pH with low HCO3: compensated metabolic acidosis or mixed disorder';met='acid';}
    else if(hh){main='Normal pH with high HCO3: compensated metabolic alkalosis or mixed disorder';met='alk';}
    else main='No acid-base disorder';
    var tone=(acid||alk)?'red':'amber';
    var pcard=main==='No acid-base disorder'?'green':tone;
    var d=['Your values: pH '+ph+', PaCO2 '+pc+' mmHg, HCO3 '+r1(h)+' mmol/L'+(calc?' (calculated: 0.03 x PaCO2 x 10^(pH - 6.1))':'')+'.','Normal: pH 7.35 to 7.45, PaCO2 35 to 45 mmHg, HCO3 22 to 26 mmol/L.','Method: pH direction gives the acid or alkaline state. Then the change in PaCO2 or HCO3 that matches it is the primary disorder.'];
    if(!met&&!res&&!acid&&!alk) d.push('Next steps: Correlate with the clinical picture and repeat the gas if the situation changes.');
    card(main,pcard,d);
    var mainCard=cards[cards.length-1];
    if(ok(v.be)) card('Base excess '+v.be+' mmol/L', v.be<-2||v.be>2?'amber':'green',['Normal: -2 to +2 mmol/L.','Meaning: '+(v.be<-2?'a base deficit, which supports a metabolic acidosis.':v.be>2?'a base excess, which supports a metabolic alkalosis.':'no metabolic component by this measure.'),'Note: base excess reflects the metabolic part of the disorder independent of PaCO2.']);
    /* internal consistency: [H+] from 24 x PaCO2 / HCO3 against [H+] from the pH. Only when HCO3 was entered (a calculated HCO3 always agrees). The (7.8 - pH) x 100 shortcut holds for pH 7.25 to 7.50; outside it the exact 10^(9 - pH) is used. More than 15% apart warns. */
    if(!calc){
      var hGas=24*pc/h, near=ph>=7.25&&ph<=7.5, hPh=near?(7.8-ph)*100:Math.pow(10,9-ph), gapH=Math.abs(hGas-hPh)/hPh;
      if(gapH>0.15) cards.unshift({title:'You should repeat the sample because there is inconsistency',tone:'red',details:[
        '[H+] from 24 x PaCO2 / HCO3: 24 x '+pc+' / '+h+' = '+r1(hGas)+' nmol/L.',
        '[H+] from the pH: '+(near?'(7.8 - '+ph+') x 100':'10^(9 - '+ph+') (the shortcut only holds for pH 7.25 to 7.50)')+' = '+r1(hPh)+' nmol/L.',
        'The two differ by '+r0(gapH*100)+'% (warning above 15%). The interpretation below may not be reliable.']});
    }
    /* anion gap */
    var ag=null, agc=null;
    if(ok(v.na,v.cl)){
      ag=v.na-v.cl-h; agc=ag;
      var dd=['Formula: anion gap = Na - (Cl + HCO3).','Your values: '+v.na+' - ('+v.cl+' + '+r1(h)+') = '+r1(ag)+'.'];
      if(ok(v.alb)){ agc=ag+2.5*(4-v.alb); dd.push('Albumin correction: gap + 2.5 x (4.0 - albumin) = '+r1(ag)+' + 2.5 x (4.0 - '+v.alb+') = '+r1(agc)+'. Low albumin hides a raised gap.'); } else dd.push('Add albumin for the corrected gap. A low albumin lowers the gap and can hide a high-gap acidosis.');
      dd.push('Normal anion gap: 8 to 16 mEq/L (12 ± 4) without potassium, or 16 ± 4 mEq/L if potassium is included. Use the laboratory-specific reference interval.');
      if(ok(v.k)) dd.push('Gap including potassium: '+r1(ag+v.k)+' (normal 16 ± 4 mEq/L with potassium).');
      var hg=agc>16;
      dd.push('Meaning: '+(hg?'raised gap means unmeasured anions (a high anion gap metabolic acidosis exists regardless of the pH).':'gap is normal.'));
      card((ok(v.alb)?'Albumin-corrected anion gap: ':'Anion gap: ')+r1(agc)+(hg?' (high)':' (normal)'),hg?'red':'green',dd);
      if(hl&&!hg) card('Non-anion gap (hyperchloremic) metabolic acidosis','red',['Pattern: low HCO3 with a normal anion gap.','Your chloride: '+v.cl+' mmol/L.']);
      if(hg&&h<24){ var dr=(agc-12)/(24-h); if(dr<1) extras.push('non-anion gap metabolic acidosis'); if(dr>2) extras.push('metabolic alkalosis');
        card('Delta ratio: '+r2(dr), (dr>=1&&dr<=2)?'amber':'red',['Formula: delta ratio = (anion gap - 12) / (24 - HCO3).','Your values: ('+r1(agc)+' - 12) / (24 - '+r1(h)+') = '+r2(dr)+'.','Meaning: '+(dr<0.4?'below 0.4: the HCO3 fall is mostly from a normal-gap acidosis.':dr<1?'0.4 to 1: high-gap acidosis with an added normal-gap acidosis.':dr<=2?'1 to 2: a pure high-gap metabolic acidosis.':'above 2: high-gap acidosis with an added metabolic alkalosis or a high baseline HCO3.'),'Use it only when the anion gap is raised. It is an approximation.']); }
      else if(hg){ extras.push('metabolic alkalosis'); card('Delta ratio: not applicable','grey',['The anion gap is raised but HCO3 is 24 or higher, so a delta ratio cannot be calculated.','This pattern suggests a high-gap acidosis with a concurrent metabolic alkalosis.']); }
      else card('Delta ratio: not indicated','grey',['The delta ratio is used when the anion gap is raised. The gap here is normal.']);
      if(ok(v.lac)&&hg){ var un=agc-12-v.lac; card('Gap not explained by lactate: '+r1(un),un>5?'amber':'green',['Formula: corrected gap - 12 - lactate = '+r1(agc)+' - 12 - '+v.lac+' = '+r1(un)+'.','Meaning: '+(un>5?'a large residual gap. Think of ketones, uremia, toxic alcohols or other unmeasured anions.':'lactate explains most of the raised gap.')]); }
    }
    /* osmolal gap */
    if(ok(v.osm)){
      if(ok(v.na,v.glu,v.bun)){
        var et=ok(v.etoh), oc=2*v.na+v.glu/18+v.bun/2.8+(et?v.etoh/3.7:0), og=v.osm-oc;
        card('Osmolal gap: '+r0(og)+' mOsm/kg'+(og>10?' (raised)':' (usual)'),og>10?'red':'green',['Formula: calculated osmolality = 2 x Na + glucose / 18 + BUN / 2.8'+(et?' + ethanol / 3.7':'')+'. Osmolal gap = measured - calculated.','Your values: 2 x '+v.na+' + '+v.glu+' / 18 + '+v.bun+' / 2.8'+(et?' + '+v.etoh+' / 3.7':'')+' = '+r0(oc)+'. Gap = '+v.osm+' - '+r0(oc)+' = '+r0(og)+'.','Gap usually 10 mOsm/kg or less (depends on the laboratory). '+(et?'Ethanol is included in the calculated value.':'Account for ethanol if present: enter the ethanol level.'),'Note: the ethanol term is ethanol (mg/dL) / 3.7, the clinically measured factor (Purssell 2001), not the theoretical 4.6.']);
      } else card('Osmolal gap: add sodium, glucose and BUN','grey',['The osmolal gap needs the measured osmolality together with sodium, glucose and BUN.']);
    }
    /* compensation */
    if(met==='acid'){
      checked=true; if(pc<1.5*h+8-2) extras.push('respiratory alkalosis'); if(pc>1.5*h+8+2) extras.push('respiratory acidosis'); var e=1.5*h+8, st=pc<e-2?'Measured PaCO2 is lower: additional respiratory alkalosis.':pc>e+2?'Measured PaCO2 is higher: additional respiratory acidosis (inadequate compensation).':'Measured PaCO2 is within range: appropriate respiratory compensation.';
      var dupW=(pc>e+2&&res==='acid')||(pc<e-2&&res==='alk'); if(dupW) st='Measured PaCO2 is '+(res==='acid'?'higher':'lower')+' than this rule expects. That is the respiratory '+(res==='acid'?'acidosis':'alkalosis')+' already named above, not an extra one.';
      card("Expected PaCO2 (Winter's): "+r1(e-2)+' to '+r1(e+2)+' mmHg',dupW?'amber':(pc<e-2||pc>e+2)?'red':'green',["Formula: expected PaCO2 = 1.5 x HCO3 + 8, plus or minus 2.",'Your values: 1.5 x '+r1(h)+' + 8 = '+r1(e)+'. Measured PaCO2 '+pc+'.','Meaning: '+st,'Compensation takes 12 to 24 hours. Quick check: PaCO2 should be close to the last two digits of the pH.']);
    }
    if(met==='alk'){
      checked=true; var e2=0.7*h+20, lo2=e2-5, hi2=e2+5; if(pc<lo2) extras.push('respiratory alkalosis'); if(pc>hi2) extras.push('respiratory acidosis');
      var dupA=(pc>hi2&&res==='acid')||(pc<lo2&&res==='alk');
      card('Expected PaCO2 (metabolic alkalosis): '+r1(lo2)+' to '+r1(hi2)+' mmHg',dupA?'amber':(pc<lo2||pc>hi2)?'red':'green',['Formula: expected PaCO2 = 0.7 x HCO3 + 20, plus or minus 5.','Alternative: 40 + 0.7 x (HCO3 - 24). All compensation rules are approximate.','Your values: 0.7 x '+r1(h)+' + 20 = '+r1(e2)+'. Measured PaCO2 '+pc+'.','Meaning: '+(dupA?'measured is '+(res==='acid'?'higher':'lower')+' than this rule expects. That is the respiratory '+(res==='acid'?'acidosis':'alkalosis')+' already named above, not an extra one.':pc<lo2?'measured is lower: additional respiratory alkalosis.':pc>hi2?'measured is higher: additional respiratory acidosis.':'measured is within range: appropriate compensation.'),'Compensation is limited because hypoventilation is restrained by hypoxemia.']);
    }
    if(res==='acid'){
      checked=true; var dp=pc-40, aL=24+0.1*dp, aH=24+0.2*dp, cL=24+0.3*dp, cH=24+0.5*dp, vd;
      if(v.chr){ vd=h>cH+2?'HCO3 above the chronic range: additional metabolic alkalosis.':h<cL-2?'HCO3 below the chronic range: additional metabolic acidosis, or the disorder is not fully chronic.':'HCO3 fits chronic respiratory acidosis.'; if(h>cH+2) extras.push('metabolic alkalosis'); if(h<cL-2) extras.push('metabolic acidosis'); }
      else { vd=h<aL-2?'HCO3 below the acute range: additional metabolic acidosis.':h<=aH+2?'HCO3 fits an acute respiratory acidosis.':h<cL-2?'HCO3 between the acute and chronic ranges: acute on chronic.':h<=cH+2?'HCO3 fits chronic (compensated) respiratory acidosis.':'HCO3 above the chronic range: additional metabolic alkalosis.'; if(h<aL-2) extras.push('metabolic acidosis'); if(h>cH+2) extras.push('metabolic alkalosis'); }
      card('Expected HCO3 in respiratory acidosis: acute '+r1(aL)+' to '+r1(aH)+', chronic '+r1(cL)+' to '+r1(cH),'amber',['Formula: acute HCO3 rises 1 to 2 per 10 mmHg rise in PaCO2 above 40. Chronic HCO3 rises 3 to 5 per 10 mmHg.','Your values: acute 24 + (0.1 to 0.2) x '+r1(dp)+'. Chronic 24 + (0.3 to 0.5) x '+r1(dp)+'. Measured '+r1(h)+'. Allowed error 2.','Meaning: '+vd,'Next steps: look at the clinical history to separate acute from chronic CO2 retention.']);
    }
    if(res==='alk'){
      checked=true; var dq=40-pc, aL2=24-0.2*dq, aH2=24-0.1*dq, cL2=24-0.5*dq, cH2=24-0.4*dq, vq;
      if(v.chr){ vq=h<cL2-2?'HCO3 below the chronic range: additional metabolic acidosis.':h>cH2+2?'HCO3 above the chronic range: additional metabolic alkalosis.':'HCO3 fits chronic respiratory alkalosis.'; if(h<cL2-2) extras.push('metabolic acidosis'); if(h>cH2+2) extras.push('metabolic alkalosis'); }
      else { vq=h>aH2+2?'HCO3 above the acute range: additional metabolic alkalosis.':h>=aL2-2?'HCO3 fits an acute respiratory alkalosis.':h>cH2+2?'HCO3 between the acute and chronic ranges: acute on chronic.':h>=cL2-2?'HCO3 fits chronic respiratory alkalosis.':'HCO3 below the chronic range: additional metabolic acidosis.'; if(h>aH2+2) extras.push('metabolic alkalosis'); if(h<cL2-2) extras.push('metabolic acidosis'); }
      card('Expected HCO3 in respiratory alkalosis: acute '+r1(aL2)+' to '+r1(aH2)+', chronic '+r1(cL2)+' to '+r1(cH2),'amber',['Formula: acute HCO3 falls 1 to 2 per 10 mmHg fall in PaCO2 below 40. Chronic HCO3 falls 4 to 5 per 10 mmHg.','Your values: acute 24 - (0.1 to 0.2) x '+r1(dq)+'. Chronic 24 - (0.4 to 0.5) x '+r1(dq)+'. Measured '+r1(h)+'. Allowed error 2.','Meaning: '+vq]);
    }
    if(ok(v.lac)) card('Lactate '+v.lac+' mmol/L: '+(v.lac<2?'normal':v.lac<4?'raised':'markedly raised'),v.lac<2?'green':'red',['Normal: below 2 mmol/L.','Meaning: '+(v.lac<2?'no hyperlactatemia.':v.lac<4?'2 to 4 mmol/L suggests hypoperfusion or a metabolic cause.':'4 mmol/L or more is associated with shock and a worse outcome.'),'Likely causes: shock or hypoperfusion, sepsis, seizures, drugs (metformin, epinephrine), liver disease, thiamine deficiency, bowel ischemia.','Next steps: treat the cause, restore perfusion, and recheck the level within 2 to 6 hours.']);
    /* oxygenation */
    if(ok(v.pao2)){
      var f=ok(v.fio2)?v.fio2/100:0.21, pb=ok(v.pb)?v.pb:760;
      card('PaO2 '+v.pao2+' mmHg: '+(v.pao2<60?'hypoxemia':v.pao2<80?'mildly low':'adequate'),v.pao2<60?'red':v.pao2<80?'amber':'green',['Normal: 80 to 100 mmHg on room air (falls with age).','Meaning: '+(v.pao2<60?'below 60 mmHg is hypoxemia (respiratory failure if on room air).':v.pao2<80?'mildly reduced.':'oxygenation is adequate.')].concat(v.pao2<60&&!v.ven?[]:['Next steps: if low, find the cause, give oxygen and check the A-a gradient to separate hypoventilation from V/Q mismatch or shunt.']));
      if(ok(v.fio2)){ var pf=v.pao2/f; card('PaO2/FiO2 ratio: '+r0(pf),pf>300?'green':pf>200?'amber':'red',['Formula: PaO2 / FiO2 (as a fraction).','Your values: '+v.pao2+' / '+r2(f)+' = '+r0(pf)+'.','Normal: above 400. Below 300 is impaired.','Meaning: '+(pf>300?'above 300, oxygenation preserved.':pf>200?'200 to 300, mild impairment.':pf>100?'100 to 200, moderate impairment.':'100 or less, severe impairment.'),'ARDS also needs the timing, imaging and PEEP criteria. Bands here are a guide only.']); }
      var pA=f*(pb-47)-pc/0.8, aa=pA-v.pao2, ea=ok(v.age)?v.age/4+4:null, hgA=ea!==null?aa>ea:aa>15;
      var neg=r0(aa)<0;
      card('A-a gradient: '+r0(aa)+' mmHg'+(neg?' (check FiO2)':ea!==null?(hgA?' (high)':' (normal)'):''),neg?'amber':ea===null?'grey':hgA?'red':'green',(neg?['Caution: a negative gradient is not expected. The patient was probably on more oxygen than the FiO2 used here, or a value is wrong. Enter the actual FiO2 and check PaO2 and PaCO2.']:[]).concat(['Formula: PAO2 = FiO2 x (Pb - 47) - PaCO2 / 0.8, then A-a = PAO2 - PaO2.','Your values: '+r2(f)+' x ('+pb+' - 47) - '+pc+' / 0.8 = '+r0(pA)+'. A-a = '+r0(pA)+' - '+v.pao2+' = '+r0(aa)+'.',ea!==null?'Expected for age (room air): age/4 + 4 = '+r0(ea)+' mmHg.':'Add age to compare with the expected value (age/4 + 4). Upper normal is about 15 to 25 in younger adults.','Meaning: '+(neg?'not interpretable until FiO2 is checked.':ea===null?'enter age for a verdict.':hgA?'raised gradient points to V/Q mismatch, shunt or a diffusion problem (pneumonia, PE, edema, atelectasis).':'normal gradient with low PaO2 points to hypoventilation or low inspired oxygen.')+(f>0.21?' The gradient normally rises with a higher FiO2, so judge it cautiously.':''),'Uses a respiratory quotient of 0.8 and the values measured at 37 C.']));
    }
        /* P50 and oxygen-hemoglobin curve (Severinghaus 1979 equations) */
    var P50s=26.76, P50=ok(v.p50)&&v.p50>0?v.p50:P50s, kk=P50s/P50;
    function sat(po){ return 1/(23400/(po*po*po+150*po)+1); }
    function po2At(S){ var A=11700/(1/S-1), B=Math.sqrt(125000+A*A); return Math.cbrt(B+A)-Math.cbrt(B-A); }
    if(ok(v.p50)&&v.p50>0){
      var dv=P50-P50s, band=P50<22?0:P50<25.5?1:P50<=28.1?2:P50<=32?3:4;
      var shiftTxt=['marked left shift','left shift','normal','right shift','marked right shift'][band], pt=band===2?'green':(band===0||band===4)?'red':'amber';
      var pl=['Your P50: '+r2(P50)+' mmHg. Standard P50: 26.76 mmHg (adult blood at 37 C, pH 7.40). Difference: '+(dv>=0?'+':'')+r2(dv)+' mmHg.'];
      var expl=[
        ['Meaning: the curve is shifted far to the left. Hemoglobin binds oxygen very tightly (very high affinity).','Effect on oxygen delivery: oxygen loads easily in the lungs, so SaO2 is higher than expected for the PaO2. But oxygen is released poorly in the tissues, so tissues can be hypoxic even with a normal PaO2 and SaO2.','Likely causes: carboxyhemoglobin or methemoglobin, fetal hemoglobin, high-affinity hemoglobin variants, severe alkalosis or hypocapnia, marked hypothermia, very low 2,3-DPG (for example stored blood after massive transfusion, severe hypophosphatemia).','Clinical meaning: do not be reassured by a good SaO2. Look for tissue hypoxia (lactate, mixed venous or central venous saturation) and consider co-oximetry for COHb and MetHb.'],
        ['Meaning: the curve is shifted to the left. Hemoglobin holds oxygen more tightly (higher affinity).','Effect on oxygen delivery: loading is easier and SaO2 is a little higher than expected for the PaO2. Release to tissues is reduced, so a larger fall in tissue PO2 is needed to unload the same amount of oxygen.','Likely causes: alkalosis, hypocapnia, hypothermia, low 2,3-DPG (stored blood, hypophosphatemia), fetal hemoglobin, carbon monoxide.','Clinical meaning: SpO2 may overestimate tissue oxygen availability. Correct the cause (alkalosis, cold). Watch for signs of tissue hypoxia if the patient is anemic or has poor perfusion.'],
        ['Meaning: close to the standard curve. Oxygen affinity is normal (normal adult P50 is about 26 to 27 mmHg).','Effect on oxygen delivery: SaO2 matches the standard PaO2 relationship, and oxygen loading and release are balanced.','Clinical meaning: no meaningful shift of the curve. A normal P50 does not rule out a shifted curve at the patient\'s own pH, temperature and PaCO2, because the P50 is standardized.'],
        ['Meaning: the curve is shifted to the right. Hemoglobin holds oxygen less tightly (lower affinity).','Effect on oxygen delivery: oxygen is released to tissues more easily, which helps delivery. But SaO2 is lower than expected for the PaO2, and a higher PaO2 is needed to reach the same saturation.','Likely causes: acidosis, hypercapnia, fever, raised 2,3-DPG (chronic anemia, chronic hypoxemia, altitude, hyperthyroidism), sickle cell disease.','Clinical meaning: a low SpO2 may be partly the shift and not worse lung function. Judge oxygenation by PaO2, symptoms and tissue perfusion together. Treat the cause (acidosis, fever).'],
        ['Meaning: the curve is shifted far to the right. Hemoglobin has markedly reduced oxygen affinity.','Effect on oxygen delivery: tissues unload oxygen very easily, but loading in the lungs is impaired. SaO2 is clearly lower than expected for the PaO2, and a much higher PaO2 is needed to reach the same saturation. Oxygen delivery can fall at low PaO2, for example at altitude or with lung disease.','Likely causes: severe acidosis, severe hypercapnia, high fever, very high 2,3-DPG, low-affinity hemoglobin variants, sickle cell disease.','Clinical meaning: aim for higher oxygen targets and treat the acid-base disorder or fever. A very high P50 value should be checked, since it is unusual.']][band];
      pl=pl.concat(expl);
      if(ok(v.pao2)){
        var s0=sat(v.pao2), s1=sat(v.pao2*kk), vp=v.pao2*kk;
        pl.push('Formula: SaO2 = 1 / (23400 / (PO2^3 + 150 x PO2) + 1) for the standard curve. For a shifted curve the PO2 is scaled by 26.76 / P50 before use: virtual PO2 = PaO2 x 26.76 / P50.');
        pl.push('Your values: virtual PO2 = '+r1(v.pao2)+' x 26.76 / '+r2(P50)+' = '+r1(vp)+' mmHg.');
        pl.push('SaO2 at PaO2 '+v.pao2+' mmHg: standard curve '+r1(s0*100)+'%, with your P50 '+r1(s1*100)+'%.');
        pl.push('Measured SaO2 or SpO2 that differs from the standard-curve estimate, with a normal blood gas, suggests a shift or dyshemoglobin.');
      }
      var p90=po2At(0.9)/kk, p90s=po2At(0.9);
      pl.push('PaO2 needed for an SaO2 of 90%: '+r0(p90)+' mmHg with your P50 (standard '+r0(p90s)+' mmHg).');
      pl.push('Note: the curve equation fits the standard curve within about 0.5% saturation. The shift by scaling PO2 is an approximation. P50 itself changes with pH, PaCO2 and temperature, so use the P50 measured at 37 C and pH 7.40 (or the standardized P50 the analyzer reports).');
      card('P50 '+r2(P50)+' mmHg: '+shiftTxt+(ok(v.pao2)?', SaO2 about '+r1(sat(v.pao2*kk)*100)+'%':''),pt,pl);
    }
    /* hemoglobin, saturation, dyshemoglobins, oxygen content, delivery, shunt, indices */
    var dys=(ok(v.cohb)?v.cohb:0)+(ok(v.methb)?v.methb:0), fav=1-dys/100;
    var Sest=ok(v.pao2)?sat(v.pao2*kk):null, S=ok(v.sao2)?v.sao2/100:Sest;
    if(ok(v.hb)){
      var hb=v.hb, hbn=hb<7?['severe anemia','red']:hb<10?['moderate anemia','red']:hb<12?['mild anemia','amber']:hb<=17?['in the usual range','green']:['raised (polycythemia or hemoconcentration)','amber'];
      card('Hemoglobin '+r1(hb)+' g/dL: '+hbn[0],hbn[1],['Usual range: about 12 to 17 g/dL (higher in men than women). The bands used here are working bands.','Meaning: hemoglobin sets how much oxygen the blood can carry. Each 1 g/dL carries up to 1.34 mL of oxygen at full saturation. A normal PaO2 or SpO2 does not guarantee normal oxygen content.',hb<12?'Likely causes: blood loss, hemolysis, marrow failure, iron or B12 deficiency, chronic disease, hemodilution (large fluid volumes).':hb>17?'Likely causes: dehydration, chronic hypoxemia (lung disease, altitude), polycythemia, smoking.':'No action needed on its own.',hb<7?'Clinical meaning: oxygen delivery is at risk. Many guidelines use about 7 g/dL as a transfusion trigger in stable patients, with higher thresholds in active ischemia or bleeding. Follow your local policy.':hb<10?'Clinical meaning: lower oxygen-carrying capacity. Look at the trend and at tissue perfusion and symptoms before deciding to transfuse.':'Clinical meaning: correlate with symptoms and the trend.']);
    }
    if(S!==null){
      var meas=ok(v.sao2), lines=['Used: '+(meas?'measured SaO2 '+r1(v.sao2)+'% (functional saturation, O2Hb / (O2Hb + HHb); a pulse oximeter reading is close to this).':'estimated from PaO2 '+v.pao2+' mmHg'+(ok(v.p50)?' with your P50 ('+r2(P50)+' mmHg).':' on the standard curve (P50 26.76 mmHg).')),'Normal: SaO2 95 to 100% at a PaO2 of 80 to 100 mmHg.'];
      var dsat=meas&&Sest!==null?(S-Sest)*100:null;
      if(dsat!==null){ lines.push('Estimated from PaO2 on the '+(ok(v.p50)?'shifted':'standard')+' curve: '+r1(Sest*100)+'%. Difference: '+(dsat>=0?'+':'')+r1(dsat)+' points.'); lines.push('Meaning: '+(Math.abs(dsat)<=3?'the measured saturation matches the PaO2.':dsat<0?'saturation is lower than the PaO2 predicts. Think of a right-shifted curve (acidosis, fever, high 2,3-DPG), methemoglobin, a sample or sensor error, or venous contamination.':'saturation is higher than the PaO2 predicts. Think of a left-shifted curve (alkalosis, hypothermia, low 2,3-DPG, fetal hemoglobin), or a measurement error.')); }
      lines.push(S<0.9?'Clinical meaning: saturation below 90% is hypoxemia and a drop in oxygen content. Look for the cause and treat.':S<0.94?'Clinical meaning: mildly low. Check trend and target for the patient (for example, COPD targets are lower).':'Clinical meaning: saturation is adequate.');
      card((meas?'SaO2 ':'Estimated SaO2 ')+r1(S*100)+'%',S<0.9?'red':S<0.94?'amber':'green',lines);
    }
    if(ok(v.cohb)){
      var co_=v.cohb, cc=co_<2?['normal','green']:co_<10?['raised, mild','amber']:co_<30?['raised, symptomatic range','red']:co_<=50?['severe','red']:['life-threatening','red'];
      card('Carboxyhemoglobin '+r1(co_)+'%: '+cc[0],cc[1],['Normal: below 2% in healthy non-smokers. Smokers are often higher (up to about 15%).','Meaning: carbon monoxide binds hemoglobin about 240 times more strongly than oxygen. It lowers the oxygen-carrying capacity and shifts the curve to the left, so tissues are poorly supplied. PaO2 stays normal and a pulse oximeter reads falsely normal because it cannot tell COHb from O2Hb.','Effect on oxygen content here: the usable hemoglobin is reduced by '+r1(co_)+'%.','Symptoms by level: below about 10% usually none. Above 10%: headache, dizziness, nausea. About 30 to 50%: confusion, fast heart and breathing rate, syncope. Above 50%: life-threatening.','Likely causes: smoke inhalation, faulty heaters or exhaust, fires, methylene chloride, heavy smoking.','Next steps: give 100% oxygen, use co-oximetry (not pulse oximetry), and consider hyperbaric oxygen in severe or pregnant cases per local protocol.']);
    }
    if(ok(v.methb)){
      var mm=v.methb, mc=mm<2?['normal','green']:mm<15?['raised','amber']:['raised, likely symptomatic','red'];
      card('Methemoglobin '+r1(mm)+'%: '+mc[0],mc[1],['Normal: about 1 to 2% or less. The bands used here are working bands.','Meaning: methemoglobin (iron oxidized) cannot carry oxygen and shifts the curve to the left. PaO2 is normal. At high levels the pulse oximeter reads about 85% regardless of the true saturation, and the blood looks chocolate brown.','Effect on oxygen content here: the usable hemoglobin is reduced by '+r1(mm)+'%.','Likely causes: drugs and toxins (dapsone, nitrates and nitrites, local anesthetics such as benzocaine or prilocaine, sulfonamides, nitric oxide), G6PD deficiency or inherited forms.','Clinical meaning: suspect it in cyanosis and low SpO2 that do not improve with oxygen. Confirm with co-oximetry. Treatment (stop the trigger, methylene blue in symptomatic patients) follows the local protocol, with caution in G6PD deficiency.']);
    }
    var CaO2=null;
    if(ok(v.hb)&&S!==null&&ok(v.pao2)){
      CaO2=1.34*v.hb*S*fav+0.0031*v.pao2;
      card('Arterial oxygen content (CaO2): '+r1(CaO2)+' mL/dL',CaO2>=17?'green':CaO2>=14?'amber':'red',['Formula: CaO2 = 1.34 x Hb x SaO2 x (1 - COHb - MetHb) + 0.0031 x PaO2.','Your values: 1.34 x '+r1(v.hb)+' x '+r2(S)+(dys>0?' x '+r2(fav):'')+' + 0.0031 x '+v.pao2+' = '+r1(CaO2)+' mL/dL ('+r1(1.34*v.hb*S*fav)+' bound to hemoglobin, '+r2(0.0031*v.pao2)+' dissolved).','Normal: about 17 to 20 mL/dL (reference ranges run 16 to 22).','Meaning: '+(CaO2>=17?'oxygen content is normal.':CaO2>=14?'mildly low. Anemia, low saturation or dyshemoglobin is lowering the oxygen carried.':'low. The blood carries much less oxygen than normal.'),'Dissolved oxygen is only about 0.3 mL/dL at a PaO2 of 100 mmHg, so hemoglobin and saturation dominate content.',ok(v.p50)?'P50: the saturation used is the P50-adjusted value, so a shifted curve changes the content at the same PaO2.':'Next steps: if low, treat the cause (anemia, hypoxemia, CO or methemoglobin).']);
    }
    var CvO2=null;
    if(ok(v.hb)&&ok(v.svo2)){
      CvO2=1.34*v.hb*(v.svo2/100)*fav+(ok(v.pvo2)?0.0031*v.pvo2:0);
      var cvt=v.svo2<60?['low','red']:v.svo2<65?['low','amber']:v.svo2<=75?['normal','green']:['high','amber'];
      card('Mixed venous saturation '+r1(v.svo2)+'%, CvO2 '+r1(CvO2)+' mL/dL: '+cvt[0],cvt[1],['Formula: CvO2 = 1.34 x Hb x SvO2 x (1 - COHb - MetHb) + 0.0031 x PvO2'+(ok(v.pvo2)?'.':' (PvO2 not entered, dissolved part left out).'),'Normal: SvO2 about 65 to 75% (some references allow 60 to 80%), CvO2 about 12 to 15 mL/dL. Source for SvO2: clinical review, https://pmc.ncbi.nlm.nih.gov/articles/PMC3334733/','Meaning: '+(v.svo2<65?'low venous saturation means tissues are extracting a lot of oxygen. Delivery is low for demand (low cardiac output, anemia, hypoxemia, high oxygen consumption).':v.svo2<=75?'tissue oxygen extraction is in the usual range.':'a high value can mean low extraction (sepsis, shunting, cyanide, hypothermia) or a wedged sample.'),'Use a true mixed venous sample from the pulmonary artery. A central venous (ScvO2) sample is only an approximation.']);
      if(CaO2!==null){
        var avd=CaO2-CvO2, er=avd/CaO2*100;
        card('Oxygen extraction ratio: '+r0(er)+'% (a-v difference '+r1(avd)+' mL/dL)',er>40?'red':er>=22&&er<=30?'green':er>30?'amber':'amber',['Formula: O2ER = (CaO2 - CvO2) / CaO2. a-v difference = CaO2 - CvO2.','Your values: ('+r1(CaO2)+' - '+r1(CvO2)+') / '+r1(CaO2)+' = '+r2(avd/CaO2)+'.','Normal: O2ER 22 to 30%. a-v difference 4 to 6 mL/dL.','Meaning: '+(er>30?'tissues are taking more of the oxygen supplied, so delivery is falling short of demand. Above about 40% anaerobic metabolism becomes likely.':er<22?'low extraction. Think sepsis, impaired tissue use, shunt or a sampling issue.':'extraction is normal.')]);
      }
    }
    if(CaO2!==null&&ok(v.co)){
      var DO2=v.co*CaO2*10;
      card('Oxygen delivery (DO2): '+r0(DO2)+' mL/min'+(CvO2!==null?', consumption (VO2) '+r0(v.co*(CaO2-CvO2)*10)+' mL/min':''),DO2<700?'red':DO2<950?'amber':'green',['Formula: DO2 = cardiac output x CaO2 x 10. VO2 (Fick) = cardiac output x (CaO2 - CvO2) x 10.','Your values: '+v.co+' x '+r1(CaO2)+' x 10 = '+r0(DO2)+' mL/min'+(CvO2!==null?'. VO2 = '+v.co+' x ('+r1(CaO2)+' - '+r1(CvO2)+') x 10 = '+r0(v.co*(CaO2-CvO2)*10)+' mL/min.':'.'),'Normal: DO2 about 950 to 1150 mL/min. VO2 about 200 to 250 mL/min (for an average adult at rest).','Meaning: '+(DO2<950?'delivery is below the usual range. Check cardiac output, hemoglobin and saturation. Absolute numbers depend on body size, so judge them against cardiac index and the patient.':'delivery is in the usual range or above.'),'Next steps: if DO2 is low, correct the weakest link (flow, hemoglobin or saturation) and watch lactate and SvO2.']);
    }
    var f2=ok(v.fio2)?v.fio2/100:0.21, pbx=ok(v.pb)?v.pb:760, PA=f2*(pbx-47)-pc/0.8;
    if(ok(v.pao2)){
      var aA=v.pao2/PA;
      card('a/A ratio: '+r2(aA),aA>0.75?'green':aA>=0.5?'amber':'red',['Formula: a/A = PaO2 / PAO2, with PAO2 = FiO2 x (Pb - 47) - PaCO2 / 0.8.','Your values: '+v.pao2+' / '+r0(PA)+' = '+r2(aA)+'.','Normal: above about 0.75. It is less affected by FiO2 than the A-a gradient.','Meaning: '+(aA>0.75?'gas exchange across the lung is adequate.':'low ratio means impaired transfer of oxygen (V/Q mismatch, shunt, diffusion defect). A low PaO2 with a normal ratio points to hypoventilation or low inspired oxygen.')]);
    }
    if(ok(v.pao2,v.map_aw)&&ok(v.fio2)){
      var oi=v.map_aw*v.fio2/v.pao2, ot=oi<4?['below the mild range','green']:oi<8?['mild','amber']:oi<16?['moderate','red']:['severe','red'];
      card('Oxygenation index: '+r1(oi)+' ('+ot[0]+')',ot[1],['Formula: OI = mean airway pressure (cmH2O) x FiO2 (%) / PaO2 (mmHg).','Your values: '+v.map_aw+' x '+v.fio2+' / '+v.pao2+' = '+r1(oi)+'.','Severity (PALICC, pediatric invasively ventilated patients): 4 to below 8 mild, 8 to below 16 moderate, 16 or more severe.','Meaning: combines how much oxygen and pressure support are needed for the PaO2 reached. Higher is worse. Use with imaging and the clinical picture. It was developed for children, and adults use the PaO2/FiO2 ratio instead.']);
    }
    if(CaO2!==null&&CvO2!==null&&ok(v.pao2)){
      var Cc=1.34*v.hb*fav+0.0031*PA, qs=(Cc-CaO2)/(Cc-CvO2)*100;
      card('Shunt fraction (Qs/Qt): '+r0(Math.max(0,qs))+'%',qs<=5?'green':qs<15?'amber':'red',['Formula: Qs/Qt = (CcO2 - CaO2) / (CcO2 - CvO2), where CcO2 = 1.34 x Hb x 1.0 x (1 - COHb - MetHb) + 0.0031 x PAO2.','Your values: CcO2 = '+r1(Cc)+', CaO2 = '+r1(CaO2)+', CvO2 = '+r1(CvO2)+'. Qs/Qt = ('+r1(Cc)+' - '+r1(CaO2)+') / ('+r1(Cc)+' - '+r1(CvO2)+') = '+r2(qs/100)+'.','Normal: up to about 5%.','Meaning: '+(qs<=5?'a normal physiologic shunt.':qs<15?'raised shunt or venous admixture.':'large shunt. Oxygen alone will not correct the hypoxemia.')+(f2<0.99?' Strictly, the true shunt is measured on 100% oxygen. At a lower FiO2 this is venous admixture, which also includes V/Q mismatch.':''),'Likely causes: atelectasis, consolidation, ARDS, pulmonary edema, intracardiac or pulmonary shunt.']);
    }
    /* glucose */
    if(ok(v.glu)){
      var g=v.glu, gt=g<54?['severe hypoglycemia','red']:g<70?['hypoglycemia','red']:g<=140?['usual range','green']:g<=180?['mildly raised','amber']:g<600?['hyperglycemia','red']:['severe hyperglycemia','red'];
      var gl=['Normal: fasting 70 to 99 mg/dL. Random values up to about 140 are usual.','Hypoglycemia levels (ADA): level 1 below 70 and 54 or above, level 2 below 54 mg/dL.'];
      if(g<70) gl.push('Meaning: low glucose. Symptoms include sweating, tremor, confusion, seizures and coma. Treat right away. Give oral glucose if the patient can swallow, otherwise IV dextrose or glucagon, then recheck. Look for the cause (insulin or sulfonylurea, missed meals, liver or kidney failure, sepsis, adrenal insufficiency).');
      else if(g<=180) gl.push('Meaning: '+(g<=140?'no treatment needed on its own.':'raised. In critical illness the usual target is 140 to 180 mg/dL. Insulin is started for persistent values of 180 or more (ADA).'));
      else gl.push('Meaning: hyperglycemia. Persistent values of 180 mg/dL or more in the ICU are treated with insulin. Check for ketones and acidosis in a patient with diabetes or a high value.');
      var sodiumLine=null, effOsm=null;
      if(ok(v.na)){
        var k1=v.na+1.6*(g-100)/100, k2=v.na+2.4*(g-100)/100; effOsm=2*v.na+g/18;
        gl.push('Sodium corrected for glucose: '+(g>100?r0(k1)+' mmol/L (Katz, 1.6 per 100 mg/dL) or '+r0(k2)+' mmol/L (Hillier, 2.4 per 100 mg/dL). The true value probably lies between them.':'no correction needed below 100 mg/dL.')+' Formula: Na + factor x (glucose - 100) / 100.');
        gl.push('Effective osmolality = 2 x Na + glucose / 18 = '+r0(effOsm)+' mOsm/kg (normal about 275 to 295).'+(ok(v.bun)?' Total osmolality adds BUN / 2.8: '+r0(effOsm+v.bun/2.8)+' mOsm/kg.':' Add BUN for total osmolality.'));
      } else gl.push('Add sodium to see the glucose-corrected sodium and the effective osmolality.');
      var totOsm=ok(v.na,v.bun)?effOsm+v.bun/2.8:null;
      if(g>=200){ var dka=(ph<7.3||h<18), hhs=g>=600&&ph>=7.3&&h>=15&&effOsm!==null&&(effOsm>300||(totOsm!==null&&totOsm>320));
        gl.push('DKA and HHS check (ADA/EASD 2024 consensus): DKA needs glucose of 200 mg/dL or more (or known diabetes), ketosis (beta-hydroxybutyrate 3.0 mmol/L or more, or urine ketones 2+), and acidosis (pH below 7.3 or HCO3 below 18). HHS needs glucose of 600 or more, effective osmolality above 300 (or total above 320), little ketosis (BHB below 3.0) and no significant acidosis (pH 7.3 or higher, HCO3 15 or more).');
        gl.push(dka?'This gas shows acidosis (pH '+ph+', HCO3 '+r1(h)+'). With ketones above the cutoff, this fits DKA. Ketones are needed to confirm.'+(ag!==null&&agc>16?' A raised anion gap supports it.':''):hhs?'No significant acidosis with very high glucose and high osmolality: this fits HHS if ketones are low. Mixed DKA and HHS features exist too.':'Acidosis criteria for DKA are not met by this gas, and the HHS criteria are not fully met with the values entered.');
        gl.push('Next steps: IV fluids first, then insulin once potassium is checked. Check potassium, ketones, renal function and the precipitating cause (infection, missed insulin, MI). Lower glucose slowly in HHS (about 90 to 120 mg/dL per hour at most), and keep the sodium fall under 10 mmol/L in 24 hours.');
      }
      card('Glucose '+r0(g)+' mg/dL: '+gt[0],gt[1],gl);
    }
    /* temperature */
    var T=ok(v.tmp)?v.tmp:37, dT=37-T;
    if(Math.abs(dT)<0.05){ card('Temperature '+(ok(v.tmp)?r1(T):'37')+' C'+(ok(v.tmp)?'':' (assumed)'),'grey',['No temperature correction is needed at 37 C. Blood gas analyzers measure at 37 C, so the values shown are the values at 37 C.','Enter the patient temperature to see temperature-corrected values.']); }
    else {
      var phT=ph+0.015*dT, pcT=pc/Math.pow(10,0.0185*dT), o2T=null;
      if(ok(v.pao2)){ var po=v.pao2*kk, steps=Math.max(1,Math.ceil(Math.abs(dT)/0.25)), dt=-dT/steps; for(var q=0;q<steps;q++){ var ff=0.058/(Math.pow(0.243*po/100,3.88)+1)+0.013; po=po*Math.exp(ff*dt); } o2T=po/kk; }
      var tl=['Measured at 37 C: pH '+ph+', PaCO2 '+pc+' mmHg'+(o2T!==null?', PaO2 '+v.pao2+' mmHg':'')+'.','Corrected to '+r1(T)+' C: pH '+r2(phT)+', PaCO2 '+r1(pcT)+' mmHg'+(o2T!==null?', PaO2 '+r1(o2T)+' mmHg':'')+'.',
        'Formulas: pH change 0.015 per C (corrected pH = pH + 0.015 x (37 - T)). PaCO2 corrected = PaCO2 / 10^(0.0185 x (37 - T)), about 4.4% per C. PaO2: the Severinghaus temperature coefficient, d ln PO2 / dT = 0.058 / ((0.243 x PO2/100)^3.88 + 1) + 0.013, integrated in small steps.'+(ok(v.p50)?' With a P50 entered, the coefficient is evaluated on the virtual PO2 (PaO2 x 26.76 / P50), because the slope depends on saturation, then scaled back. This is an approximation.':' P50 is assumed standard (26.76 mmHg).'),
        'Alpha-stat: interpret the uncorrected 37 C values against the normal values at 37 C (pH 7.40, PaCO2 40). The interpretation cards above use this method. It is the usual approach for most patients and for adult cardiopulmonary bypass.',
        'pH-stat: aim for the corrected values to match pH 7.40 and PaCO2 40 at the patient temperature, which means adding CO2 during cooling. Corrected pH here is '+r2(phT)+' and corrected PaCO2 '+r1(pcT)+'.',
        'Meaning: '+(dT>0?'in cooling, gas solubility rises, so PaCO2 and PaO2 fall and pH rises compared with the 37 C values.':'in fever, gas solubility falls, so PaCO2 and PaO2 rise and pH falls compared with the 37 C values.'),
        'The benefit of correction in routine practice is debated. The oxygen correction is approximate and depends on hemoglobin and pH. Use it for information, and follow the local protocol (bypass, hypothermia, post-arrest care).'];
      card('Temperature-corrected values at '+r1(T)+' C','amber',tl);
    }
    if(res==='alk'&&ph>=7.4&&extras.indexOf('metabolic acidosis')<0&&extras.indexOf('non-anion gap metabolic acidosis')<0) cards=cards.filter(function(x){ return x.title!=='Non-anion gap (hyperchloremic) metabolic acidosis'; });
    var seen={}, named=res==='acid'?'respiratory acidosis':res==='alk'?'respiratory alkalosis':'', ex=extras.filter(function(x){ if(seen[x]||x===named||(x==='metabolic acidosis'&&main==='Mixed respiratory and metabolic acidosis')||(x==='metabolic alkalosis'&&main==='Mixed respiratory and metabolic alkalosis')) return false; seen[x]=1; return true; });
    if(ex.length) cards.splice(1,0,{title:'Additional '+ex.join(' and additional '),tone:'red',details:['Meaning: a second acid-base disorder is present on top of the primary one. The detail is in the compensation and delta ratio cards below.','Found by: measured PaCO2 or HCO3 outside the expected compensation range, or a delta ratio outside 1 to 2 (or a raised gap with HCO3 of 24 or more).']});
    else if(checked) cards.splice(1,0,{title:'No additional disorder identified',tone:'green',details:['Measured values fit the expected compensation for a single primary disorder.','This does not exclude a second disorder when the values are near the range limits. Correlate with the clinical picture.']});
    /* comment cards */
    var has=function(x){ return ex.indexOf(x)>=0; };
    var on=[met==='acid'||has('metabolic acidosis'), !!hg,
      has('non-anion gap metabolic acidosis')||cards.some(function(x){ return x.title==='Non-anion gap (hyperchloremic) metabolic acidosis'; }),
      met==='alk'||has('metabolic alkalosis'), res==='acid'||has('respiratory acidosis'), res==='alk'||has('respiratory alkalosis'),
      main==='Mixed respiratory and metabolic acidosis', main==='Mixed respiratory and metabolic alkalosis',
      !acid&&!alk&&(hi||lo)&&(hh||hl), ex.length>0, ok(v.pao2)&&v.pao2<60&&!v.ven, og>10, /no clear primary cause/.test(main)];
    var comments=ABGCM.filter(function(x,i){ return on[i]; }).map(function(x){ return {title:'Comment: '+x[0],tone:'grey',details:x[1]}; });
    var at=cards.indexOf(mainCard)+1; while(cards[at]&&/^(Additional |No additional )/.test(cards[at].title)) at++;
    cards.splice.apply(cards,[at,0].concat(comments));
    if(v.ven) cards.unshift({title:'Venous sample: oxygen results do not apply',tone:'red',details:['The interpretation rules here are for arterial blood.','Do not judge oxygenation from this sample: ignore the PaO2, saturation, oxygen content and gradient results.','Venous pH is usually a little lower and PCO2 a little higher than arterial, so read the acid-base result with caution. Take an arterial sample if the answer matters.']});
    return {main:'', cards:cards, note:'Rules of thumb that assume a single pattern. The interpretation uses the 37 C (alpha-stat) values. Interpret with the clinical picture and trend.'};
  }});

/* ---------- BATCH 5 (items checked against mdcalc.com HEAVEN and CARE pages, ecgwaves.com NVPS page, JEM 2018 HEAVEN abstract) ---------- */
(function(){
score({id:'heaven', title:'HEAVEN Criteria (difficult emergency airway)', cat:'Emergency medicine', desc:'Predicts a difficult first-attempt emergency intubation. Count the criteria present.', label:'HEAVEN criteria present',
  items:[
    {label:'Hypoxemia: SpO2 93% or less at the time of first laryngoscopy', pts:1},
    {label:'Extremes of size: child 8 years or younger, or clinical obesity', pts:1},
    {label:'Anatomic challenge: trauma, mass, swelling, foreign body or other structural problem limiting the view', pts:1},
    {label:'Vomit, blood or fluid: significant fluid in the pharynx at laryngoscopy', pts:1},
    {label:'Exsanguination: suspected anemia that could speed desaturation during apnea', pts:1},
    {label:'Neck: limited cervical movement from immobilization or arthritis', pts:1}],
  interpret:function(s){ return {lines:[s===0?'No criteria: a difficult first attempt is less likely (first-attempt success was about 94% in the derivation data).':s>=5?'5 or more criteria: first-attempt success was about 43% in the derivation data. Prepare a backup plan.':'Each criterion lowers the chance of first-attempt success. More criteria means higher risk.','With criteria present, consider video laryngoscopy or a bougie, and plan an alternative strategy such as delayed-sequence intubation or a surgical airway.'], note:'Derived in air medical rapid sequence intubation. Use with clinical judgment.'}; }});

score({id:'care', title:'CARE Score (Cardiac Anesthesia Risk Evaluation)', cat:'Anesthesia', desc:'Simple risk class for morbidity and mortality after cardiac surgery.', label:'CARE class',
  items:[{label:'Patient status', opts:[
    ['1: stable cardiac disease, no other medical problems, noncomplex surgery',1],
    ['2: stable cardiac disease, one or more controlled medical problems, noncomplex surgery',2],
    ['3: any uncontrolled medical problem, OR complex surgery',3],
    ['4: any uncontrolled medical problem AND complex surgery',4],
    ['5: chronic or advanced cardiac disease, surgery as a last hope to save or improve life',5]]}],
  interpret:function(s){ return {lines:[s>=3?'Higher-risk class. Consider enhanced monitoring, optimization of medical problems and multidisciplinary planning.':'Lower-risk class.','Risk rises with the class. Use with other risk indices and clinical judgment.'], note:'Dupuis et al., Anesthesiology 2001. Complex surgery includes reoperation and combined procedures.'}; }});

score({id:'nvps', title:'Nonverbal Pain Scale (NVPS)', cat:'Pain', desc:'Pain assessment in adults who cannot report pain, such as ICU patients.', label:'NVPS',
  items:[
    {label:'Face', opts:[['No particular expression or smile',0],['Occasional grimace, tearing, frowning, wrinkled forehead',1],['Frequent grimace, tearing, frowning, wrinkled forehead',2]]},
    {label:'Activity (movement)', opts:[['Lying quietly, normal position',0],['Seeking attention through movement, or slow cautious movement',1],['Restless, excessive activity, or withdrawal reflexes',2]]},
    {label:'Guarding', opts:[['Lying quietly, no guarding',0],['Splinting or protecting body parts, tense',1],['Stiff, rigid',2]]},
    {label:'Physiologic I (heart rate, blood pressure, respiratory rate)', opts:[['Within normal range',0],['Change from baseline in 1 to 2 of the last 3 measurements',1],['Change from baseline in all 3 of the last 3 measurements',2]]},
    {label:'Physiologic II (skin, pupils, SpO2)', opts:[['Warm, dry skin, normal color and pupils',0],['Dilated pupils, flushing or clammy skin, or SpO2 below 95%',1],['Clammy, pale, or SpO2 below 95% and slow to correct with oxygen',2]]}],
  interpret:function(s){ return {lines:[s===0?'0: no pain indicated.':s<=2?'1 to 2: low suspicion of pain. Observe the trend and reassess.':s<=5?'3 to 5: moderate suspicion of pain. Evaluate and adjust analgesia, and exclude other causes (delirium, anxiety, hypoxia).':'6 to 10: strong suspicion of pain. Treat unless there is another explanation, then reassess.'], note:'Range 0 to 10. A behavioral surrogate. Fever, shock, hypoxia and vasopressors can raise the score without pain.'}; }});
})();

/* ---------- DRUG INFUSIONS (concentrations and ranges from product labels, hospital drip charts and drug references; see notes on each card) ---------- */
(function(){
var S={
 ne:'DailyMed norepinephrine label (https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ddbef60d-c20a-4ada-928f-e87074c08a54), BC EHS monograph (https://handbook.bcehs.ca/drug-monographs/norepinephrine/), LITFL (https://litfl.com/drug-infusion-doses/).',
 ep:'CEM Scotland (https://www.cem.scot.nhs.uk/drugs/drgadr.pdf), BC EHS (https://handbook.bcehs.ca/drug-monographs/medication-infusions/epinephrine-infusion/), LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf).',
 vp:'Drugs.com monograph (https://www.drugs.com/monograph/vasopressin.html), GlobalRPh (https://globalrph.com/dilution/vasopressin-pitressin/), LITFL (https://litfl.com/drug-infusion-doses/).',
 ph:'LITFL (https://litfl.com/drug-infusion-doses/), UW Medicine drip chart (https://occam.uwmedicine.org/media/1768/iv_drip_chart_final_jun13.pdf), Stanford Anesthesia Emergency Manual (https://web.stanford.edu/dept/anesthesia/em/Old/epic-manual_old2020.pdf), ICU Basics (https://icubasics.com/drips/phenylephrine.html).',
 dop:'UW Medicine drip chart (https://occam.uwmedicine.org/media/1768/iv_drip_chart_final_jun13.pdf), Downstate drip chart, LITFL (https://litfl.com/drug-infusion-doses/).',
 dob:'UW Medicine drip chart, Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), LITFL (https://litfl.com/drug-infusion-doses/).',
 mil:'UW Medicine drip chart (https://occam.uwmedicine.org/media/1768/iv_drip_chart_final_jun13.pdf), VUMC CVICU drip guide (https://www.vumc.org/cvicu/sites/default/files/2020-02/Drip-Guide.pdf), LITFL.',
 ntg:'GasGuide (https://gasguide.app/reference/drips), LITFL (https://litfl.com/drug-infusion-doses/), UW Medicine drip chart.',
 snp:'LITFL (https://litfl.com/drug-infusion-doses/), GasGuide (https://gasguide.app/reference/drips), Stanford CV Anesthesia (https://cvanes.stanford.edu/preferred-dilutions/).',
 nic:'UW Medicine drip chart (https://occam.uwmedicine.org/media/1768/iv_drip_chart_final_jun13.pdf), GasGuide (https://gasguide.app/reference/drips), Stanford CV Anesthesia (https://cvanes.stanford.edu/preferred-dilutions/).',
 esm:'UW Medicine drip chart (https://occam.uwmedicine.org/media/1768/iv_drip_chart_final_jun13.pdf), Downstate drip chart, LITFL (https://litfl.com/drug-infusion-doses/).',
 pro:'Diprivan FDA label (https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/019627Orig1s077lbl.pdf), UCSF Hospital Handbook (https://hospitalhandbook.ucsf.edu/09-icu-sedation/09-icu-sedation), pKinetic drip chart (https://pkineticdrugdosing.com/documents/drip_rate_charts/propofol.pdf).',
 proa:'LITFL (https://litfl.com/drug-infusion-doses/), UTHSC anesthesiology pocket reference (https://uthsc.edu/anesthesiology/residency/documents/pocket-reference.pdf), Sinai anesthesia quick reference (http://sinaioms.com/anesrefcard.pdf).',
 dex:'Precedex FDA label (https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/021038s061lbl.pdf), Downstate drip chart, LITFL.'};
/* u: dose unit. num mcg|mg|units, per kg|'' , time min|h */
var U={kgmin:{t:'mcg/kg/min',num:1,kg:1,h:60},min:{t:'mcg/min',num:1,kg:0,h:60},kgh:{t:'mcg/kg/h',num:1,kg:1,h:1},mgh:{t:'mg/h',num:1000,kg:0,h:1},umin:{t:'units/min',num:1,kg:0,h:60},mch:{t:'mcg/h',num:1,kg:0,h:1},mgkgh:{t:'mg/kg/h',num:1000,kg:1,h:1},mgmin:{t:'mg/min',num:1000,kg:0,h:60},ukgh:{t:'units/kg/h',num:1,kg:1,h:1},mgh:{t:'mg/h',num:1000,kg:0,h:1},meqh:{t:'mEq/h',num:1,kg:0,h:1},gh:{t:'g/h',num:1000000,kg:0,h:1}};
var D={
 ne:{name:'Norepinephrine',u:'kgmin',lo:0.02,hi:0.5,mx:1,alt:{lo:2,hi:40,mx:80},use:'First-line vasopressor for septic and other distributive shock after fluids, and for hypotension in other shock states. A MAP of 65 mmHg is a common starting target, set by the team.',rng:'Usual adult range: 0.02 to 0.5 mcg/kg/min (2 to 40 mcg/min). Label start is 8 to 12 mcg/min with a usual maintenance of 2 to 4 mcg/min. Some protocols allow up to 80 mcg/min (about 1 mcg/kg/min) in refractory shock.',safe:'Central line preferred. Short-term peripheral use through a good proximal vein is accepted in many units while central access is arranged, with close site checks for extravasation. Wean slowly. Correct hypovolemia first.',src:S.ne},
 ep:{name:'Adrenaline (epinephrine)',u:'kgmin',lo:0.01,hi:0.5,mx:1,alt:{lo:1,hi:40,mx:40},use:'Refractory shock, cardiogenic shock with low output, refractory anaphylaxis, and add-on therapy in septic shock. Inotrope, chronotrope and vasoconstrictor.',rng:'Usual adult range: 0.01 to 0.5 mcg/kg/min (1 to 40 mcg/min). Some drip charts cap at 10 mcg/min for ward or step-down use, and LITFL lists up to 1 mcg/kg/min in ICU.',safe:'Concentrated bags have caused serious harm, so use the unit standard bag. Central access preferred. Expect tachycardia, arrhythmia, hyperglycemia and a lactate rise that is not always hypoperfusion.',src:S.ep},
 vp:{name:'Vasopressin',au:'units',u:'umin',lo:0.01,hi:0.04,mx:0.04,use:'Add-on vasopressor in vasodilatory and septic shock when norepinephrine is escalating, and in post-cardiotomy vasoplegia. Not weight-based, usually a fixed rate.',rng:'Usual adult range: 0.01 to 0.04 units/min. Septic shock is commonly run at a fixed 0.03 units/min. The label starts at 0.01 (septic) or 0.03 (post-cardiotomy) units/min and raises by 0.005 units/min every 10 to 15 minutes. Higher doses are linked with ischemia and cardiac arrest.',safe:'Do not titrate quickly. Taper in about 0.01 units/min steps, since rebound hypotension is common. Watch for digital, mesenteric and cardiac ischemia and for low sodium.',src:S.vp},
 ph:{name:'Phenylephrine',u:'kgmin',lo:0.1,hi:2,mx:3,use:'Pure alpha-1 vasoconstrictor for hypotension, common in anesthesia (for example after induction or with neuraxial block). It can lower heart rate and cardiac output.',rng:'Usual range: 0.1 to 2 mcg/kg/min (about 5 to 100 mcg/min in many anesthesia references). One drip chart lists 0.05 to 3 mcg/kg/min as the maximum.',safe:'Avoid extravasation: use a free-flowing vein and watch the site. Central access preferred for high concentrations. Reflex bradycardia is common. Bag strengths vary widely between hospitals, so check the label.',src:S.ph},
 dop:{name:'Dopamine',u:'kgmin',lo:2,hi:20,mx:20,use:'Vasopressor and inotrope, used less often now because of arrhythmias. Useful in symptomatic bradycardia or when other agents are not available.',rng:'Usual range: 2 to 20 mcg/kg/min. Many charts start at 5 mcg/kg/min and cap at 20.',safe:'Central line preferred. Peripheral use with a large vein and low concentration only for a short time, with close site checks. Extravasation can cause tissue necrosis.',src:S.dop},
 dob:{name:'Dobutamine',u:'kgmin',lo:1,hi:20,mx:20,use:'Inotrope for low cardiac output and cardiogenic shock. It can cause vasodilation and tachyarrhythmia.',rng:'Usual range: 1 to 20 mcg/kg/min (common start 2 to 5). Some charts list a maximum of 20, and one lists 25.',safe:'Watch heart rate, rhythm and blood pressure. Correct volume status first. Tolerance can develop over days.',src:S.dob},
 mil:{name:'Milrinone',u:'kgmin',lo:0.25,hi:0.75,mx:0.75,use:'Inotrope and vasodilator (PDE3 inhibitor) for low output states and right heart failure. Does not depend on beta receptors.',rng:'Usual range: 0.25 to 0.75 mcg/kg/min. A loading dose of 50 mcg/kg is rarely used because of hypotension.',safe:'Reduce the dose in renal impairment. Expect hypotension and arrhythmia. Long half-life, so effects last after stopping.',src:S.mil},
 ntg:{name:'Nitroglycerin (glyceryl trinitrate)',u:'min',lo:5,hi:200,mx:400,use:'Venodilator and, at higher doses, arterial dilator for ischemia, heart failure and hypertensive emergency.',rng:'Usual range: 5 to 200 mcg/min (about 0.05 to 4 mcg/kg/min in some charts), titrated to effect. One hospital chart allows up to 400 mcg/min for severe pulmonary edema, with a start of 10 to 20 mcg/min.',safe:'Requires non-PVC tubing in many products. Hypotension and tolerance after 24 hours. Avoid with PDE5 inhibitors.',src:S.ntg},
 snp:{name:'Sodium nitroprusside',u:'kgmin',lo:0.25,hi:2,mx:10,use:'Rapid arterial and venous vasodilator for hypertensive emergency and acute heart failure, with an arterial line recommended.',rng:'Usual range: 0.25 to 2 mcg/kg/min (start 0.25 to 0.5). Doses up to 10 mcg/kg/min are listed for refractory hypertension, but only for a short time (about 10 minutes in one hospital chart). Cyanide risk rises from about 2 to 3 mcg/kg/min.',safe:'Cyanide and thiocyanate toxicity risk, higher with high doses, long use, and renal or hepatic disease. Protect bag and tubing from light. Check the arterial line trace and acid base status.',src:S.snp},
 nic:{name:'Nicardipine',u:'mgh',lo:1,hi:15,mx:15,use:'Calcium channel blocker for blood pressure control in the OR and ICU, for example after stroke or in hypertensive emergency.',rng:'Usual range: 5 to 15 mg/h in most charts (5 mg/h start, raise by 2.5 mg/h every 15 minutes), and 1 to 15 mg/h in one anesthesia chart.',safe:'Peripheral site rotation per local protocol. Reflex tachycardia and headache are common.',src:S.nic},
 esm:{name:'Esmolol',u:'kgmin',lo:50,hi:300,mx:300,use:'Short-acting beta blocker for rate control and blood pressure control, including intraoperative tachycardia.',rng:'Usual range: 50 to 300 mcg/kg/min. Start at 25 to 50 mcg/kg/min, optional bolus 500 mcg/kg over 1 minute.',safe:'Hypotension and bradycardia. Vesicant at high concentration, so avoid small veins. Half-life about 9 minutes.',src:S.esm},
 pro:{name:'Propofol (ICU sedation)',u:'kgmin',lo:5,hi:80,mx:80,use:'Sedation of intubated and ventilated adults in ICU. Titrate to a sedation target such as RASS.',rng:'Usual range: 5 to 80 mcg/kg/min. The label notes maintenance rates of 25 to 75 mcg/kg/min, and other references list 5 to 50 or 10 to 80.',safe:'Hypotension, respiratory depression, hypertriglyceridemia and pancreatitis, and propofol infusion syndrome with high doses over long periods. Count the lipid calories (1.1 kcal/mL). Change tubing and syringe at 12 hours.',src:S.pro},
 proa:{name:'Propofol (anesthesia maintenance)',u:'kgmin',lo:50,hi:200,mx:200,use:'Maintenance of general anesthesia (TIVA), usually with an opioid such as remifentanil.',rng:'Usual range: 50 to 200 mcg/kg/min. A typical TIVA maintenance is 100 to 200 mcg/kg/min, lower with an opioid, in the elderly or in unstable patients. Rule of thumb: 170 mcg/kg/min is about the weight in kg as mL/h of 1%.',safe:'Hypotension and apnea. Reduce the dose in elderly, frail or hypovolemic patients. Consider target controlled infusion where available.',src:S.proa},
 dex:{name:'Dexmedetomidine (Precedex)',au:'mcg',u:'kgh',lo:0.2,hi:0.7,mx:1.5,use:'Alpha-2 agonist for ICU sedation and as an anesthesia adjunct. Little respiratory depression.',rng:'Label ICU maintenance: 0.2 to 0.7 mcg/kg/h. Some units go up to 1.5 mcg/kg/h. A loading dose of 1 mcg/kg over 10 minutes is optional and can cause hypotension or bradycardia, so many units skip it.',safe:'Bradycardia, hypotension and, with a load, transient hypertension. Titrate every 15 to 30 minutes. Not a reliable deep sedative.',src:S.dex},
 mdz:{name:'Midazolam',u:'mgh',lo:1,hi:10,mx:25,use:'ICU sedation, status epilepticus (neurology dosing) and anesthesia adjunct. Titrate to a sedation target such as RASS.',rng:'Usual range: 1 to 10 mg/h. A hospital chart starts at 1 mg/h and lists a maximum of 25 mg/h. LITFL lists 0.03 to 0.2 mg/kg/h. A bolus of 2 to 4 mg is given at start and with dose increases.',safe:'Accumulates in renal and hepatic failure and with long infusions (active metabolite), so wake-ups are delayed. Respiratory depression and delirium. Light sedation is preferred to deep sedation in most ventilated adults.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), NYC H+H sedation in the ICU (https://ess.nychhc.org/uploads/Sedation%20in%20the%20ICU.pdf), PharmacyAcute (https://pharmacyacute.com/pearls/post-intubation-sedation/).'},
 fen:{name:'Fentanyl',au:'mcg',u:'mch',lo:10,hi:100,mx:150,use:'Analgesia and analgosedation in ICU, and an anesthesia adjunct. Treat pain first, then sedate.',rng:'Usual range: 10 to 100 mcg/h. A hospital chart starts at 25 to 50 mcg/h with a maximum of 150 mcg/h. Another reference lists 25 to 300 mcg/h, so higher rates are used in tolerant patients under close monitoring.',safe:'Respiratory depression, chest wall rigidity with fast boluses, and accumulation with long infusions (context-sensitive half-life rises). Interacts with CYP3A4 inhibitors.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart, PharmacyAcute (https://pharmacyacute.com/pearls/post-intubation-sedation/).'},
 rem:{name:'Remifentanil',au:'mg',u:'kgmin',lo:0.05,hi:1,mx:2,use:'Ultra-short acting opioid for TIVA and balanced anesthesia, and for ICU analgesia in selected patients. Gone within minutes of stopping, so plan the next analgesic before stopping.',rng:'Anesthesia maintenance: 0.05 to 2 mcg/kg/min (typical 0.1 to 1). ICU analgesia: 0.1 to 0.4 mcg/kg/min. Bolus about 1 mcg/kg is given at start.',safe:'Bradycardia, hypotension, apnea and chest wall rigidity. Rapid offset leaves no residual analgesia, and acute opioid tolerance or hyperalgesia can follow high doses. Never flush a line holding remifentanil into the patient.',src:'LITFL (https://litfl.com/drug-infusion-doses/), UTHSC pocket reference (https://uthsc.edu/anesthesiology/residency/documents/pocket-reference.pdf), Sinai anesthesia quick reference (http://sinaioms.com/anesrefcard.pdf).'},
 ketan:{name:'Ketamine (analgesic dose)',u:'mgkgh',lo:0.05,hi:0.3,mx:0.5,use:'Sub-anesthetic analgesic infusion for opioid-sparing in perioperative and ICU pain.',rng:'Usual range: 0.05 to 0.3 mg/kg/h (LITFL 0.05 to 0.1, NYC H+H 0.1 to 0.3).',safe:'Psychotomimetic effects, hypertension, tachycardia, raised secretions. Caution in uncontrolled hypertension, psychosis and raised intracranial or intraocular pressure.',src:'LITFL (https://litfl.com/drug-infusion-doses/), NYC H+H sedation in the ICU (https://ess.nychhc.org/uploads/Sedation%20in%20the%20ICU.pdf).'},
 kets:{name:'Ketamine (ICU sedation)',u:'mgkgh',lo:0.2,hi:2,mx:2,use:'Sedation in ICU, including as an adjunct to propofol or dexmedetomidine and in severe bronchospasm.',rng:'Usual range: 0.2 to 2 mg/kg/h after an optional 0.1 to 0.5 mg/kg bolus. Status epilepticus doses are much higher and set by neurology, so they are not covered here.',safe:'Psychotomimetic effects, hypertension, tachycardia, raised secretions. Often used with a benzodiazepine.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), LITFL (https://litfl.com/drug-infusion-doses/).'},
 cis:{name:'Cisatracurium',u:'kgmin',lo:0.5,hi:3,mx:5,use:'Neuromuscular blockade infusion for ARDS, anesthesia and ventilator dyssynchrony. Organ-independent (Hofmann) elimination.',rng:'Usual range: 0.5 to 3 mcg/kg/min, maximum 5 mcg/kg/min (one chart doses by ideal body weight). Titrate to train-of-four. Initial bolus 0.15 to 0.2 mg/kg.',safe:'Paralysis without sedation or analgesia. Always give adequate sedation and analgesia, protect the eyes, and review the need daily (a drug holiday). Monitor train-of-four. Prolonged use is linked with weakness.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf).'},
 lid:{name:'Lidocaine (antiarrhythmic infusion)',u:'mgmin',lo:1,hi:4,mx:4,use:'Ventricular arrhythmia infusion after a bolus (alternative to amiodarone). This is not the dose for local anesthetic infiltration or analgesic infusion.',rng:'Usual range: 1 to 4 mg/min. A hospital chart starts at 1 mg/min with a bolus of 100 mg (1 to 1.5 mg/kg) and never exceeds 4 mg/min.',safe:'Toxicity gives perioral numbness, tinnitus, seizures and conduction block. Reduce the dose in heart failure, shock and liver disease. Do not combine with other lidocaine sources without counting the total.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart, GasGuide (https://gasguide.app/reference/drips).'},
 lab:{name:'Labetalol',u:'mgmin',lo:0.5,hi:2,mx:2,use:'Blood pressure control in hypertensive emergency, pre-eclampsia and perioperative hypertension. Alpha and beta blocker.',rng:'Usual range: 0.5 to 2 mg/min. Start at 0.5 mg/min after a 5 to 10 mg bolus. LITFL lists 0.25 to 3 mg/kg/h. Cumulative IV dose limit about 300 mg in a hospital chart.',safe:'Bradycardia, heart block and bronchospasm. Avoid in acute heart failure, severe asthma and cocaine toxicity.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), LITFL (https://litfl.com/drug-infusion-doses/).'},
 clv:{name:'Clevidipine',u:'mgh',lo:1,hi:16,mx:21,use:'Rapid ultra-short acting arterial calcium channel blocker for perioperative and ICU blood pressure control.',rng:'Start 1 to 2 mg/h, then double about every 90 seconds at first, then smaller steps. Usual maintenance 4 to 6 mg/h. Maximum about 16 mg/h (LITFL, no more than 500 mg per day) and 21 mg/h in a hospital chart (limited by lipid load).',safe:'Lipid emulsion: avoid in soy or egg allergy, count the calories, and check triglycerides on long, high-rate use. Reflex tachycardia. Use within 4 hours of opening the vial.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf).'},
 iso:{name:'Isoprenaline (isoproterenol)',au:'mg',u:'min',lo:0.5,hi:10,mx:10,use:'Bradycardia refractory to other treatment, heart block and bridge to pacing, and some pulmonary hypertension cases.',rng:'Usual range: 0.5 to 10 mcg/min, titrated to heart rate. Starts at 0.5 to 5 mcg/min (a hospital chart starts at 1 mcg/min, and another chart lists 2 to 20 mcg/min).',safe:'Tachyarrhythmia, ischemia and hypotension from vasodilation. Avoid in ischemic heart disease where possible.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), VUMC CVICU drip guide (https://www.vumc.org/cvicu/sites/default/files/2020-02/Drip-Guide.pdf).'},
 ins:{name:'Insulin (DKA infusion)',au:'units',u:'ukgh',lo:0.05,hi:0.1,mx:0.1,use:'Diabetic ketoacidosis insulin infusion. Titrate to the glucose and acidosis targets in your DKA protocol. Hospital charts for non-DKA hyperglycemia use their own protocols, not covered here.',rng:'Usual range: 0.05 to 0.1 units/kg/h (0.1 units/kg/h is the common start). Add dextrose when glucose falls to the protocol level and keep potassium above 3.3 mmol/L before and during treatment.',safe:'Hypoglycemia and hypokalemia. Check glucose hourly and potassium every 2 to 4 hours. Do not stop the insulin before the ketoacidosis has cleared.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf), 2024 hyperglycemic crises consensus (https://consultqd.clevelandclinic.org/hyperglycemic-crises-in-adults-the-2024-consensus-report).'},
 fur:{name:'Furosemide',u:'mgh',lo:5,hi:20,mx:40,use:'Continuous loop diuretic for fluid overload and heart failure.',rng:'Usual range: 5 to 20 mg/h after a 40 to 100 mg bolus. A hospital chart caps the rate at 40 mg/h.',safe:'Ototoxicity at high rates (above about 4 mg/min), hypokalemia, hypomagnesemia and volume depletion. Check electrolytes and urine output.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf).'},
 mor:{name:'Morphine',u:'mgh',lo:1,hi:10,mx:30,use:'ICU analgesia. Treat pain first, then sedate.',rng:'Usual range: 1 to 10 mg/h (LITFL). An ICU guideline table lists 2 to 30 mg/h, so rates above 10 are for opioid-tolerant patients with close monitoring.',safe:'Active metabolites accumulate in renal failure. Histamine release and hypotension. Reduce the dose in renal and hepatic impairment and in the elderly.',src:'LITFL (https://litfl.com/drug-infusion-doses/), Acute and Critical Care (https://accjournal.org/upload/pdf/acc-2022-00094.pdf).'},
 ami:{name:'Amiodarone',u:'mgmin',lo:0.5,hi:1,mx:1,use:'Ventricular and supraventricular arrhythmias after the 150 mg load over 10 minutes.',rng:'First 6 hours: 1 mg/min, then 0.5 mg/min for the next 18 hours (about 1 g in the first 24 hours). Rates can be raised for breakthrough arrhythmia only on a specialist order. This calculator does not cover the load.',safe:'Hypotension and bradycardia, phlebitis (central line preferred, in-line filter on peripheral lines), QT prolongation. Repeat the load for breakthrough VF or unstable VT per protocol.',src:'DailyMed amiodarone label (https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d8d04647-8e25-4127-8ecf-360ce1991c2f), BC VCH amiodarone (https://pdtm.vch.ca/Documents/amiodarone%20NEW.pdf), Downstate drip chart.'},
 kcl:{name:'Potassium chloride (IV)',au:'units',bl:'mEq',u:'meqh',lo:1,hi:10,mx:20,use:'Intravenous potassium replacement for hypokalemia when oral replacement is not possible or the level is dangerously low.',rng:'Routine rate: up to 10 mEq/h. Maximum 20 mEq/h with continuous ECG monitoring. In an ICU with severe symptomatic hypokalemia (potassium below about 2 to 3 mEq/L, or ECG changes), up to 40 mEq/h is allowed through a central line only, with hourly potassium checks. Peripheral concentration should not exceed 0.2 mEq/mL (20 mEq/100 mL), and central concentration should not exceed 0.4 mEq/mL (20 mEq/50 mL). Total 24-hour dose in non-urgent cases is usually kept under 200 mEq.',safe:'High risk drug. Never give as a bolus or push. Use a pump and premixed bags where possible, and mix concentrated potassium well. Check renal function first and recheck potassium often. Watch the ECG at 20 mEq/h and above. Burning at the site and phlebitis are common peripherally. Stop if the potassium rises quickly or if ECG changes appear.',src:'Pfizer potassium chloride label (https://www.pfizermedical.com/potassium-chloride/dosage-admin), Bon Secours potassium policy (https://emupdates.com/wp-content/uploads/2010/07/KCLINFUS4.pdf), TriHealth electrolyte protocol (https://bridge.trihealth.com/-/media/bridge/public/elearning/bn-clinical-decision-unit-e-learning-bundle/adult-electrolyte-replacement-protocol.pdf), WA Health IV potassium standard (https://www.health.wa.gov.au/~/media/Corp/Policy-Frameworks/Clinical-Governance-Safety-and-Quality/High-Risk-Medication-Management-Policy/Supporting/Intravenous-Potassium-Standard.pdf).'},
 mag:{name:'Magnesium sulfate (IV)',au:'mg',cmg:1,u:'gh',lo:1,hi:2,mx:2,use:'Maintenance infusion after a loading dose, for pre-eclampsia and eclampsia seizure prevention, and for repletion in severe hypomagnesemia.',rng:'Maintenance: 1 to 2 g/h. Pre-eclampsia: load 4 to 6 g over 15 to 20 minutes, then 1 to 2 g/h (the UK BNF lists 1 g/h for 24 hours). For hypomagnesemia the maximum infusion rate is 2 g/h. Severe asthma uses a single 1.2 to 2 g dose over 20 minutes instead of a continuous infusion, so it is not covered here.',safe:'Toxicity gives loss of reflexes, then respiratory depression and cardiac arrest. Check patellar reflexes, respiratory rate and urine output every hour, and check the serum level on long infusions. Reduce or stop in renal impairment. Calcium gluconate is the antidote. Check the bag strength twice, since 1 g equals 4 mmol or 8.1 mEq of magnesium.',src:'FDA magnesium sulfate in dextrose label (https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/020488Orig1s024lbl.pdf), Pfizer magnesium sulfate label (https://www.pfizermedical.com/magnesium-sulfate-injection-usp-vial/dosage-admin), BNF (https://bnf.nice.org.uk/drugs/magnesium-sulfate/), UK emc SmPC (https://www.medicines.org.uk/emc/files/pil.13170.pdf), BC EHS (https://handbook.bcehs.ca/drug-monographs/magnesium-sulfate/).'},
 suf:{name:'Sufentanil',nr:1,u:'kgh',use:'Opioid for balanced and opioid-based anesthesia and for analgesia.',rng:'Dose unit here: mcg/kg/h. Enter your own bag with the custom fields.',safe:'Respiratory depression, chest wall rigidity, bradycardia. Very potent, so check units (mcg) twice. Published ranges differ widely between references (0.05 to 0.4 and 0.3 to 1.5 mcg/kg/h), which is why none is shown.',src:'UTHSC pocket reference (https://uthsc.edu/anesthesiology/residency/documents/pocket-reference.pdf) and Sinai quick reference (http://sinaioms.com/anesrefcard.pdf) disagree. Enter the concentration from your pharmacy label with the custom bag.'},
 roc:{name:'Rocuronium',nr:1,u:'kgmin',use:'Neuromuscular blockade infusion in ICU and anesthesia.',rng:'Dose unit here: mcg/kg/min.',safe:'Paralysis without sedation or analgesia. Always give adequate sedation and analgesia, monitor train-of-four, protect the eyes, and review the need daily. Prolonged use is linked with weakness. Duration is longer in hepatic or renal failure.',src:'VCH rocuronium monograph (https://pdtm.vch.ca/Documents/rocuronium%20NEW.pdf) lists a 2 mg/mL standard solution (200 mg in 100 mL, or 500 mg in 250 mL). VCH infusion chart (https://pdtm.vch.ca/Supporting%20Documents/Infusion%20Charts/Regional/rocuronium%202%20mg%20per%20mL%20IV%20infusion%20chart.pdf) is in mg/kg/h (0.2 to 1 mg/kg/h = about 3 to 17 mcg/kg/min). Only one chart found, so no range is shown.'},
 vec:{name:'Vecuronium',nr:1,u:'kgmin',use:'Neuromuscular blockade infusion.',rng:'Dose unit here: mcg/kg/min. Enter your own bag with the custom fields.',safe:'Paralysis without sedation or analgesia. Always give adequate sedation and analgesia and monitor train-of-four. Up to 35% is cleared by the kidney, and the effect is prolonged in renal and hepatic failure.',src:'Only one source found for the dose: AJHP neuromuscular blocker review (https://academic.oup.com/ajhp/article-pdf/59/2/179/28436812/ajhp0179.pdf) cites 0.8 to 1.2 mcg/kg/min after a bolus. No standard bag found.'},
 hep:{name:'Heparin (unfractionated)',nr:1,u:'ukgh',au:'units',use:'Anticoagulation by infusion for thrombosis and acute coronary syndrome. Titrated to aPTT or anti-Xa with a local nomogram.',rng:'Dose unit here: units/kg/h.',safe:'Bleeding and heparin-induced thrombocytopenia. Always use your local weight-based nomogram, and check aPTT or anti-Xa at the intervals it sets. Initial infusion rates in the protocols found were 12 units/kg/h (cardiac, stroke) and 18 units/kg/h (venous thromboembolism), but nomograms differ and the rate changes with each result, so no range is shown.',src:'Alberta Health Services (https://www.albertahealthservices.ca/frm-21760bond.pdf) and NSW Health standard (https://www.cec.health.nsw.gov.au/__data/assets/pdf_file/0008/458999/Amended-Intravenous-Unfractionated-Heparin-Recommended-Standard.pdf) use 25,000 units in 250 mL (100 units/mL). Downstate drip chart uses the same premix.'},
 arg:{name:'Argatroban',nr:1,u:'kgmin',use:'Anticoagulant for heparin-induced thrombocytopenia, titrated to aPTT.',rng:'Dose unit here: mcg/kg/min.',safe:'Bleeding. Titrate to the aPTT target in your protocol. Reduce the dose in hepatic failure and critical illness.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf) lists 250 mg in 250 mL (1 mg/mL) and 0.5 to 2 mcg/kg/min under a protocol. Only one source, so no range is shown.'},
 dil:{name:'Diltiazem',nr:1,u:'mgh',use:'Rate control in atrial fibrillation or flutter.',rng:'Dose unit here: mg/h.',safe:'Hypotension, bradycardia, heart block. Avoid in heart failure with reduced ejection fraction and with beta blockers.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf) lists 125 mg in 125 mL (1 mg/mL), start 5 mg/h, maximum 15 mg/h. Only one source, so no range is shown.'},
 oct:{name:'Octreotide',nr:1,u:'mch',au:'mcg',use:'Variceal bleeding and other uses.',rng:'Dose unit here: mcg/h.',safe:'Bradycardia and glucose changes. Do not stop abruptly without a plan.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf) lists 500 mcg in 100 mL, start 25 mcg/h, maximum 50 mcg/h. Only one source, so no range is shown.'},
 lor:{name:'Lorazepam',nr:1,u:'mgh',use:'ICU sedation and status epilepticus.',rng:'Dose unit here: mg/h.',safe:'Accumulates, and the solvent (propylene glycol) can cause toxicity and acidosis at high doses. Respiratory depression and delirium.',src:'Downstate drip chart (https://www.downstate.edu/education-training/fellowship-residency-programs/pharmacy/_documents/std-adult-cont-iv-drip-chart-jul-2026.pdf) lists 40 mg in 40 mL and 60 mg in 60 mL (1 mg/mL), start 1 mg/h, maximum 10 mg/h. Only one source, so no range is shown.'},
 met:{name:'Metaraminol',nr:1,u:'mgh',use:'Vasopressor for hypotension, common in anesthesia in some countries.',rng:'Dose unit here: mg/h.',safe:'Reflex bradycardia, extravasation and hypertension. Consider norepinephrine if requirements rise.',src:'LITFL (https://litfl.com/drug-infusion-doses/) lists 30 mg in 60 mL (0.5 mg/mL) and 0.5 to 10 mg/h. Only one source, so no range is shown.'},
 sal:{name:'Salbutamol (albuterol) IV',nr:1,u:'min',au:'mg',use:'Severe bronchospasm refractory to inhaled therapy.',rng:'Dose unit here: mcg/min.',safe:'Tachycardia, tremor, hypokalemia, lactic acidosis. Watch potassium and lactate.',src:'LITFL (https://litfl.com/drug-infusion-doses/) lists 5 mg in 50 mL (100 mcg/mL) and 5 to 20 mcg/min. Only one source, so no range is shown.'},
 levo:{name:'Levosimendan',nr:1,u:'kgmin',au:'mg',use:'Inotrope for acute heart failure, not available in all countries.',rng:'Dose unit here: mcg/kg/min.',safe:'Hypotension, tachyarrhythmia, hypokalemia. Long-acting active metabolite, so effects last for days.',src:'LITFL (https://litfl.com/drug-infusion-doses/) lists 12.5 mg in 250 mL (50 mcg/mL). Only one source, so no range is shown.'},
 nimo:{name:'Nimodipine',nr:1,u:'kgh',use:'Subarachnoid hemorrhage vasospasm prophylaxis.',rng:'Dose unit here: mcg/kg/h.',safe:'Hypotension. Give through a central line with a dedicated line in many units, because the solution contains alcohol.',src:'LITFL (https://litfl.com/drug-infusion-doses/) lists 10 mg in 50 mL (200 mcg/mL) and 20 mcg/kg/h. Only one source, so no range is shown.'},
 thio:{name:'Thiopentone (thiopental)',nr:1,u:'mgkgh',au:'mg',use:'Barbiturate coma for refractory raised intracranial pressure or status epilepticus.',rng:'Dose unit here: mg/kg/h.',safe:'Hypotension, long accumulation, immunosuppression and loss of the neurological exam. Use with EEG or BIS monitoring.',src:'LITFL (https://litfl.com/drug-infusion-doses/) lists 2.5 g in 50 mL (50 mg/mL) and 1 to 4 mg/kg/h. Only one source, so no range is shown.'}};
var P=[
 ['ne|4|250','Norepinephrine 4 mg in 250 mL (16 mcg/mL)'],['ne|8|250','Norepinephrine 8 mg in 250 mL (32 mcg/mL)'],['ne|16|250','Norepinephrine 16 mg in 250 mL (64 mcg/mL)'],['ne|c','Norepinephrine, custom bag (enter amount in mg)'],
 ['ep|1|250','Adrenaline (epinephrine) 1 mg in 250 mL (4 mcg/mL)'],['ep|2|250','Adrenaline (epinephrine) 2 mg in 250 mL (8 mcg/mL)'],['ep|3|250','Adrenaline (epinephrine) 3 mg in 250 mL (12 mcg/mL)'],['ep|4|250','Adrenaline (epinephrine) 4 mg in 250 mL (16 mcg/mL)'],['ep|4|50','Adrenaline (epinephrine) 4 mg in 50 mL (80 mcg/mL, central line)'],['ep|c','Adrenaline (epinephrine), custom bag (enter amount in mg)'],
 ['vp|20|100','Vasopressin 20 units in 100 mL (0.2 units/mL)'],['vp|40|100','Vasopressin 40 units in 100 mL (0.4 units/mL)'],['vp|c','Vasopressin, custom bag (enter amount in units)'],
 ['ph|20|250','Phenylephrine 20 mg in 250 mL (80 mcg/mL)'],['ph|50|250','Phenylephrine 50 mg in 250 mL (200 mcg/mL)'],['ph|10|500','Phenylephrine 10 mg in 500 mL (20 mcg/mL)'],['ph|c','Phenylephrine, custom bag (enter amount in mg)'],
 ['dop|400|250','Dopamine 400 mg in 250 mL (1600 mcg/mL)'],['dop|800|250','Dopamine 800 mg in 250 mL (3200 mcg/mL)'],['dop|c','Dopamine, custom bag (enter amount in mg)'],
 ['dob|250|250','Dobutamine 250 mg in 250 mL (1000 mcg/mL)'],['dob|500|250','Dobutamine 500 mg in 250 mL (2000 mcg/mL)'],['dob|1000|250','Dobutamine 1000 mg in 250 mL (4000 mcg/mL)'],['dob|c','Dobutamine, custom bag (enter amount in mg)'],
 ['mil|20|100','Milrinone 20 mg in 100 mL (200 mcg/mL)'],['mil|c','Milrinone, custom bag (enter amount in mg)'],
 ['ntg|50|250','Nitroglycerin 50 mg in 250 mL (200 mcg/mL)'],['ntg|50|100','Nitroglycerin 50 mg in 100 mL (500 mcg/mL)'],['ntg|c','Nitroglycerin, custom bag (enter amount in mg)'],
 ['snp|50|250','Nitroprusside 50 mg in 250 mL (200 mcg/mL)'],['snp|50|100','Nitroprusside 50 mg in 100 mL (500 mcg/mL)'],['snp|50|500','Nitroprusside 50 mg in 500 mL (100 mcg/mL)'],['snp|c','Nitroprusside, custom bag (enter amount in mg)'],
 ['nic|25|250','Nicardipine 25 mg in 250 mL (100 mcg/mL)'],['nic|c','Nicardipine, custom bag (enter amount in mg)'],
 ['esm|2500|250','Esmolol 2500 mg in 250 mL (10 mg/mL)'],['esm|600|60','Esmolol 600 mg in 60 mL (10 mg/mL)'],['esm|2000|100','Esmolol 2 g in 100 mL (20 mg/mL)'],['esm|c','Esmolol, custom bag (enter amount in mg)'],
 ['pro|1000|100','Propofol 1% 1000 mg in 100 mL, ICU sedation (10 mg/mL)'],['pro|500|50','Propofol 1% 500 mg in 50 mL, ICU sedation (10 mg/mL)'],
 ['proa|1000|100','Propofol 1% 1000 mg in 100 mL, anesthesia (10 mg/mL)'],['proa|500|50','Propofol 1% 500 mg in 50 mL, anesthesia (10 mg/mL)'],
 ['dex|200|50','Dexmedetomidine (Precedex) 200 mcg in 50 mL (4 mcg/mL)'],['dex|400|100','Dexmedetomidine (Precedex) 400 mcg in 100 mL (4 mcg/mL)'],['dex|1000|250','Dexmedetomidine (Precedex) 1000 mcg in 250 mL (4 mcg/mL)'],['dex|c','Dexmedetomidine (Precedex), custom bag (enter amount in mcg)'],
 ['mdz|100|100','Midazolam 100 mg in 100 mL (1 mg/mL)'],['mdz|50|50','Midazolam 50 mg in 50 mL (1 mg/mL)'],['mdz|c','Midazolam, custom bag (enter amount in mg)'],
 ['fen|1250|250','Fentanyl 1250 mcg in 250 mL (5 mcg/mL)'],['fen|500|50','Fentanyl 500 mcg in 50 mL (10 mcg/mL)'],['fen|c','Fentanyl, custom bag (enter amount in mcg)'],
 ['rem|5|100','Remifentanil 5 mg in 100 mL (50 mcg/mL)'],['rem|c','Remifentanil, custom bag (enter amount in mg)'],
 ['ketan|600|60','Ketamine analgesic dose, 600 mg in 60 mL (10 mg/mL)'],['ketan|500|250','Ketamine analgesic dose, 500 mg in 250 mL (2 mg/mL)'],['ketan|c','Ketamine analgesic dose, custom bag (enter amount in mg)'],
 ['kets|600|60','Ketamine ICU sedation, 600 mg in 60 mL (10 mg/mL)'],['kets|500|250','Ketamine ICU sedation, 500 mg in 250 mL (2 mg/mL)'],['kets|1000|500','Ketamine ICU sedation, 1000 mg in 500 mL (2 mg/mL)'],['kets|c','Ketamine ICU sedation, custom bag (enter amount in mg)'],
 ['cis|50|25','Cisatracurium 50 mg in 25 mL (2 mg/mL)'],['cis|100|100','Cisatracurium 100 mg in 100 mL (1 mg/mL)'],['cis|c','Cisatracurium, custom bag (enter amount in mg)'],
 ['lid|2000|500','Lidocaine 2 g in 500 mL (4 mg/mL)'],['lid|2000|250','Lidocaine 2 g in 250 mL (8 mg/mL)'],['lid|c','Lidocaine, custom bag (enter amount in mg)'],
 ['lab|200|100','Labetalol 200 mg in 100 mL (2 mg/mL)'],['lab|300|100','Labetalol 300 mg in 100 mL (3 mg/mL)'],['lab|100|100','Labetalol 100 mg in 100 mL (1 mg/mL)'],['lab|c','Labetalol, custom bag (enter amount in mg)'],
 ['clv|50|100','Clevidipine 50 mg in 100 mL (0.5 mg/mL)'],['clv|25|50','Clevidipine 25 mg in 50 mL (0.5 mg/mL)'],
 ['iso|1|100','Isoprenaline 1 mg in 100 mL (10 mcg/mL)'],['iso|1|250','Isoprenaline 1 mg in 250 mL (4 mcg/mL)'],['iso|c','Isoprenaline, custom bag (enter amount in mg)'],
 ['ins|100|100','Insulin 100 units in 100 mL (1 unit/mL)'],['ins|50|50','Insulin 50 units in 50 mL (1 unit/mL)'],['ins|c','Insulin, custom bag (enter amount in units)'],
 ['fur|250|25','Furosemide 250 mg in 25 mL (10 mg/mL)'],['fur|100|100','Furosemide 100 mg in 100 mL (1 mg/mL)'],['fur|250|250','Furosemide 250 mg in 250 mL (1 mg/mL)'],['fur|c','Furosemide, custom bag (enter amount in mg)'],
 ['mor|60|60','Morphine 60 mg in 60 mL (1 mg/mL)'],['mor|100|100','Morphine 100 mg in 100 mL (1 mg/mL)'],['mor|c','Morphine, custom bag (enter amount in mg)'],
 ['ami|900|500','Amiodarone 900 mg in 500 mL (1.8 mg/mL)'],['ami|360|200','Amiodarone 360 mg in 200 mL (1.8 mg/mL)'],['ami|c','Amiodarone, custom bag (enter amount in mg)'],
 ['kcl|10|100','Potassium chloride 10 mEq in 100 mL (0.1 mEq/mL, peripheral or central)'],['kcl|20|100','Potassium chloride 20 mEq in 100 mL (0.2 mEq/mL, central preferred)'],['kcl|10|50','Potassium chloride 10 mEq in 50 mL (0.2 mEq/mL, central)'],['kcl|20|50','Potassium chloride 20 mEq in 50 mL (0.4 mEq/mL, central only)'],['kcl|40|1000','Potassium chloride 40 mEq in 1000 mL (0.04 mEq/mL)'],['kcl|c','Potassium chloride, custom bag (enter amount in mEq)'],
 ['mag|20000|500','Magnesium sulfate 20 g in 500 mL (40 mg/mL)'],['mag|40000|1000','Magnesium sulfate 40 g in 1000 mL (40 mg/mL)'],['mag|4000|100','Magnesium sulfate 4 g in 100 mL (40 mg/mL)'],['mag|2000|50','Magnesium sulfate 2 g in 50 mL (40 mg/mL)'],['mag|5000|50','Magnesium sulfate 5 g in 50 mL (100 mg/mL)'],['mag|c','Magnesium sulfate, custom bag (enter amount in mg)'],
 ['suf|c','Sufentanil, custom bag (enter amount in mg)'],
 ['roc|200|100','Rocuronium 200 mg in 100 mL (2 mg/mL)'],['roc|500|250','Rocuronium 500 mg in 250 mL (2 mg/mL)'],['roc|c','Rocuronium, custom bag (enter amount in mg)'],
 ['vec|c','Vecuronium, custom bag (enter amount in mg)'],
 ['hep|25000|250','Heparin 25,000 units in 250 mL (100 units/mL)'],['hep|25000|500','Heparin 25,000 units in 500 mL (50 units/mL)'],['hep|c','Heparin, custom bag (enter amount in units)'],
 ['arg|250|250','Argatroban 250 mg in 250 mL (1 mg/mL)'],['arg|c','Argatroban, custom bag (enter amount in mg)'],
 ['dil|125|125','Diltiazem 125 mg in 125 mL (1 mg/mL)'],['dil|c','Diltiazem, custom bag (enter amount in mg)'],
 ['oct|500|100','Octreotide 500 mcg in 100 mL (5 mcg/mL)'],['oct|c','Octreotide, custom bag (enter amount in mcg)'],
 ['lor|40|40','Lorazepam 40 mg in 40 mL (1 mg/mL)'],['lor|60|60','Lorazepam 60 mg in 60 mL (1 mg/mL)'],['lor|c','Lorazepam, custom bag (enter amount in mg)'],
 ['met|30|60','Metaraminol 30 mg in 60 mL (0.5 mg/mL)'],['met|c','Metaraminol, custom bag (enter amount in mg)'],
 ['sal|5|50','Salbutamol 5 mg in 50 mL (100 mcg/mL)'],['sal|c','Salbutamol, custom bag (enter amount in mg)'],
 ['levo|12.5|250','Levosimendan 12.5 mg in 250 mL (50 mcg/mL)'],['levo|c','Levosimendan, custom bag (enter amount in mg)'],
 ['nimo|10|50','Nimodipine 10 mg in 50 mL (200 mcg/mL)'],['nimo|c','Nimodipine, custom bag (enter amount in mg)'],
 ['thio|2500|50','Thiopentone 2.5 g in 50 mL (50 mg/mL)'],['thio|c','Thiopentone, custom bag (enter amount in mg)']];
P=P.map(function(p,i){return {p:p,i:i,n:p[1].replace(/(,| \d).*$/,'').toLowerCase()};}).sort(function(x,y){return x.n<y.n?-1:x.n>y.n?1:x.i-y.i;}).map(function(o){return o.p;});
function r3(x){ return Math.round(x*1000)/1000; }
function fm(x){ return x>=100?Math.round(x):(x>=10?r1(x):r3(x)); }
add({id:'drug-infusion', title:'Drug Infusion Calculator (anesthesia and ICU)', cat:'Critical care', fav:1.5, desc:'Pick a drug and bag. Drugs without a verified usual range (sufentanil, rocuronium, vecuronium, heparin and others) are plain converters with a note. Converts dose to pump rate (mL/h) or pump rate to dose, with the usual dose range, safety notes and sources. Vasopressors, inotropes, vasodilators, sedatives, opioids, neuromuscular blockers, antiarrhythmics, insulin and furosemide.',
  fields:[
    {k:'pre',label:'Drug and bag',t:'s',opts:P.map(function(p){return [p[1],p[0]];})},
    {k:'mode',label:'Calculate',t:'s',opts:[['Dose to pump rate (mL/h)','d2r'],['Pump rate (mL/h) to dose','r2d']]},
    {k:'unit',label:'Dose unit (norepinephrine and adrenaline only)',t:'s',opts:[['mcg/kg/min','std'],['mcg/min (fixed dose)','fixed']]},
    {k:'line',label:'Line (potassium chloride only)',t:'s',opts:[['Peripheral line','p'],['Central line','c']]},
    {k:'wt',label:'Weight (needed for per kg doses)',t:'n',unit:'kg'},
    {k:'dose',label:'Dose, in the drug unit named in the result (for dose to pump rate)',t:'n'},
    {k:'rate',label:'Pump rate (for pump rate to dose)',t:'n',unit:'mL/h'},
    {k:'camt',label:'Custom bag: amount of drug, in the unit named after the drug in the list (mg, mcg or units)',t:'n'},
    {k:'cvol',label:'Custom bag: total volume',t:'n',unit:'mL'}],
  calc:function(v){
    var p=String(v.pre).split('|'), d=D[p[0]], amt, vol;
    if(p[1]==='c'){ if(!ok(v.camt,v.cvol)||v.camt<=0||v.cvol<=0) return null; amt=v.camt; vol=v.cvol; } else { amt=+p[1]; vol=+p[2]; }
    var uk=d.u, rg={lo:d.lo,hi:d.hi,mx:d.mx}; if(p[0]==='kcl'&&v.line!=='c') rg={lo:1,hi:10,mx:20};  if(p[0]==='kcl'&&v.line==='c') rg={lo:1,hi:10,mx:40};
    if(v.unit==='fixed'&&d.alt){ uk='min'; rg=d.alt; }
    var U1=U[uk], kgd=!!U1.kg, wt=v.wt;
    if(kgd&&!ok(wt)) return {main:'',cards:[{title:'Enter the weight',tone:'amber',details:['A weight is needed for '+U1.t+'.']}],note:''};
    var au=d.au||'mg'; var amtBase=(au==='mg')?amt*1000:amt;
    var bu=d.bl||((au==='units')?'units':'mcg'), conc=amtBase/vol, cdv=d.cmg?1000:1, cu=d.cmg?'mg/mL':bu+'/mL';
    var fac=U1.num*(kgd?wt:1)*(U1.h); /* base per hour per dose unit */
    var rate,dose;
    if(v.mode==='d2r'){ if(!ok(v.dose)||v.dose<0) return null; dose=v.dose; rate=dose*fac/conc; }
    else { if(!ok(v.rate)||v.rate<0) return null; rate=v.rate; dose=rate*conc/fac; }
    var perHr=dose*fac;
    var mainT=v.mode==='d2r'?'Pump rate: '+fm(rate)+' mL/h':'Dose delivered: '+fm(dose)+' '+U1.t;
    var ampShow=amt+' '+(d.bl||au);
    var det=['Drug: '+d.name+'. Bag: '+ampShow+' in '+vol+' mL. Concentration: '+fm(conc/cdv)+' '+cu+'.',
     v.mode==='d2r'?'Formula: pump rate (mL/h) = dose x '+(kgd?'weight x ':'')+(U1.h===60?'60 x ':'')+(U1.num===1000?'1000 x ':'')+'1 / concentration.':'Formula: dose = pump rate x concentration / ('+(kgd?'weight x ':'')+(U1.h===60?'60':'1')+(U1.num===1000?' x 1000':'')+').',
     v.mode==='d2r'?'Your values: '+dose+' '+U1.t+(kgd?' x '+wt+' kg':'')+' = '+fm(perHr)+' '+bu+' per hour; / '+fm(conc/cdv)+' = '+fm(rate)+' mL/h.':'Your values: '+fm(rate)+' mL/h x '+fm(conc/cdv)+' = '+fm(rate*conc)+' '+bu+' per hour = '+fm(dose)+' '+U1.t+(kgd?' at '+wt+' kg':'')+'.',
     'The bag lasts about '+(rate>0?Math.min(999,r1(vol/rate)):'more than 999')+' hours at this rate.'];
    var cards=[{title:mainT,tone:'grey',details:det}];
    if(d.nr){ cards.push({title:'Dose '+fm(dose)+' '+U1.t+': no verified usual range shown',tone:'grey',details:['No verified usual range is shown for this drug, and the calculator does not check the dose against a range. It only converts between dose and pump rate. Take the dose, the bag and the limits from the order and your local protocol. Your dose: '+fm(dose)+' '+U1.t+'.','Use: '+d.use,'Notes: '+d.safe,'Sources: '+d.src+' Confirm against your local protocol.']}); return {main:'',cards:cards,note:'Education and quick reference only. Check the drug, concentration, weight, units and pump programming with a second person, and follow your local protocol and drug library. The calculator does not replace the order.'}; }
    var tone,title;
    if(dose<rg.lo){tone='amber';title='Dose '+fm(dose)+' '+U1.t+': below the usual range';}
    else if(dose<=rg.hi){tone='green';title='Dose '+fm(dose)+' '+U1.t+': within the usual range';}
    else if(dose<=rg.mx){tone='amber';title='Dose '+fm(dose)+' '+U1.t+': above the usual range, within the published maximum';}
    else {tone='red';title='Dose '+fm(dose)+' '+U1.t+': above the published maximum';}
    var rl=['Usual range for this unit: '+rg.lo+' to '+rg.hi+' '+U1.t+(rg.mx>rg.hi?' (published maximum '+rg.mx+')':'')+'. Your dose: '+fm(dose)+' '+U1.t+'.'];
    if(tone==='red'||tone==='amber'&&dose>rg.hi) rl.push('Check the order, the bag concentration, the weight and the pump programming before going on.');
    rl.push(d.rng); rl.push('Use: '+d.use); rl.push('Safety: '+d.safe); rl.push('Sources and range notes: '+d.src+' Ranges differ between institutions, so confirm against your local protocol.');
    if(p[0]==='kcl'){ var cm=(v.line==='c')?0.4:0.2, cc=amt/vol; if(cc>cm+1e-9){ cards.push({title:'Concentration '+r3(cc)+' mEq/mL is above the '+(v.line==='c'?'central':'peripheral')+' maximum of '+cm+' mEq/mL',tone:'red',details:['Do not give this bag through a '+(v.line==='c'?'central':'peripheral')+' line. Use a more dilute bag'+(v.line==='c'?'.':' or a central line.')]}); }
      rl.unshift('Line selected: '+(v.line==='c'?'central. Rates above 20 mEq/h need continuous ECG monitoring and are only for severe, symptomatic hypokalemia in a monitored unit.':'peripheral. Above 10 mEq/h is outside routine practice and above 20 mEq/h is outside the usual published maximum.')); }
    cards.push({title:title,tone:tone,details:rl});
    return {main:'',cards:cards,note:'Education and quick reference only. Check the drug, concentration, weight, units and pump programming with a second person, and follow your local protocol and drug library. The calculator does not replace the order.'};
  }});
})();

/* MET: estimated cardiac functional capacity by activity */
add({id:'met-capacity', title:'MET, estimated cardiac functional capacity', cat:'Anesthesia', fav:0.5,
  desc:'Estimated cardiac functional capacity by activity (METs*). *1 MET (metabolic equivalent) = volume of oxygen consumed at rest (3.5 mL O2 uptake/kg/min).',
  fields:[{k:'f0', label:'Capacity', t:'s', opts:[['<4 METs','1'],['\u22654 METs','2']]}],
  calc:function(v){
    if(v.f0==='1') return {main:'<4 METs', lines:['* Eat, dress, use toilet','* Walk indoors in the house','* Do light housework (eg, vacuuming)']};
    if(v.f0==='2') return {main:'\u22654 METs', lines:['* Climb a flight of stairs','* Run a short distance','* Do yardwork (eg, raking leaves)','* Participate in golf, tennis, or dancing']};
    return null;
  }});

/* build the public interface */
var order = {'Anesthesia':0,'Critical care':1,'Pain':2,'Emergency medicine':3};
/* Airway Assessment: every bedside airway tool under one title, with a Find box. */
(function(){
var SRC={
 sp:['StatPearls, difficult airway','https://www.ncbi.nlm.nih.gov/books/NBK470224/'],
 bja:['BJA Education 2017, airway assessment','https://www.bjaed.org/article/S2058-5349(17)30135-X/fulltext'],
 mn:['LEMON, MOANS, RODS, SHORT (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC10635845/'],
 han:['Han mask ventilation scale','https://www.e-safe-anaesthesia.org/sessions/03_01/d/ELFH_Session/522/tab_677.html'],
 co:['Cochrane review of bedside tests','https://pmc.ncbi.nlm.nih.gov/articles/PMC6404686/'],
 sav:['Savva 1994, sternomental distance','https://www.bjanaesthesia.org/article/S0007-0912(17)44621-6/fulltext'],
 rh:['Height to thyromental ratio study','https://pmc.ncbi.nlm.nih.gov/articles/PMC9528921/'],
 nc:['Gonzalez 2008, neck circumference','https://doi.org/10.1213/ane.0b013e3181679659'],
 tab:['Bedside test thresholds (table)','https://accessanesthesiology.mhmedical.com/content.aspx?bookid=572&sectionid=42543584'],
 wil:['Wilson 1988','http://academic.oup.com/bja/article-pdf/61/2/211/809600/61-2-211.pdf'],
 wil2:['Wilson score cut-off (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC11338369/'],
 arn:['Arné 1998','https://www.bjanaesthesia.org/article/S0007-0912(17)40530-7/pdf'],
 mac:['MACOCHA 2013','https://ccforum.biomedcentral.com/articles/10.1186/cc12095/tables/1'],
 ids:['Adnet 1997, Intubation Difficulty Scale','https://journals.lww.com/anesthesiology/fulltext/1997/12000/the_intubation_difficulty_scale__ids____proposal.5.aspx'],
 us:['Airway ultrasound (review)','https://pmc.ncbi.nlm.nih.gov/articles/PMC12248689/'],
 cop:['Colorado Pediatric Airway Score','https://journals.viamedica.pl/disaster_and_emergency_medicine/article/view/DEMJ.a2023.0025'],
 cl:['Miller and Cole 1996, cuff leak','https://journal.chestnet.org/article/S0012-3692(15)46443-8/abstract']
};
function cb(label,pts){ return {t:'c',label:label,pts:pts}; }
function sel(label,opts){ return {t:'s',label:label,opts:opts}; }
function num(label,unit){ return {t:'n',label:label,unit:unit}; }
function sum(f,v){ var s=0; f.forEach(function(x,i){ var a=v[i]; if(x.t==='c'){ if(a) s+=x.pts||1; } else if(x.t==='s'&&a!=='') s+=Number(a); }); return s; }
function all(f,v){ return f.every(function(x,i){ return x.t==='c'||v[i]!==''; }); }
function any(v){ return v.some(function(a){ return a===true||(typeof a==='string'&&a!==''); }); }
function checklist(name,keys,labels,cut,hi,lo,src){
  var f=labels.map(function(l){ return cb(l); });
  return {name:name,keys:keys,fields:f,src:src,run:function(v){ var n=sum(f,v); return [n+' of '+f.length+' present. '+(n>=cut?hi:lo), n>=cut?'bad':'ok']; }, idle:'Tick what is present.'};
}
function scored(name,keys,fields,read,src,idle){ return {name:name,keys:keys,fields:fields,src:src,idle:idle||'Answer every line to get the score.',run:function(v){ if(!all(fields,v)) return null; return read(sum(fields,v)); }}; }
function measure(name,keys,unit,label,bad,badText,okText,src,rule){
  return {name:name,keys:keys,fields:[num(label,unit)],src:src,idle:rule,run:function(v){ if(v[0]==='') return null; var x=Number(v[0]); if(!(x>0)) return null; return bad(x)?[badText,'bad']:[okText,'ok']; }};
}
function yn(a,b){ return [['Select',''],[a,'0'],[b,'1']]; }
function existing(id,name,keys){ return {existing:id,name:name,keys:keys}; }
var G=[
['1. Mask ventilation',[
 checklist('OBESE','mask ventilation beard snoring edentulous langeron',['Obese (BMI above 26)','Bearded','Elderly (above 55 years)','Snorer','Edentulous (no teeth)'],2,'2 or more: difficult mask ventilation is more likely.','Fewer than 2 predictors.',['bja','mn']),
 checklist('MOANS','mask ventilation',['Mask seal problem (beard, facial injury)','Obstruction or obesity','Age above 55 years','No teeth','Stiff lungs or cervical spine'],1,'Plan for difficult mask ventilation (two-person technique, airway adjuncts).','No MOANS feature ticked.',['mn']),
 {name:'Han mask ventilation scale',keys:'grade mask ventilation',fields:[sel('Grade seen',[['Select',''],['1: easy','1'],['2: needs oral airway or other adjunct, with or without relaxant','2'],['3: difficult, inadequate, unstable or needs two people','3'],['4: impossible to ventilate','4']])],src:['han'],idle:'Recorded after induction.',run:function(v){ if(v[0]==='') return null; return ['Han grade '+v[0]+(v[0]>2?': difficult mask ventilation.':'.'), v[0]>2?'bad':'ok']; }}
]],
['2. Bedside tests',[
 existing('mallampati','Modified Mallampati','mallampati oral view tongue'),
 measure('Mouth opening (inter-incisor gap)','interincisor','cm','Gap between upper and lower teeth',function(x){return x<3;},'Below 3 cm: suggests difficulty.','3 cm or more.',['sp','bja'],'Concern: below 3 cm.'),
 measure('Thyromental distance','tmd patil','cm','Thyroid notch to chin, neck extended',function(x){return x<6.5;},'Below 6.5 cm: suggests difficulty (below 6 cm more so).','6.5 cm or more.',['sp','tab'],'Concern: below 6 to 6.5 cm.'),
 measure('Sternomental distance','smd savva','cm','Sternal notch to chin, head extended, mouth closed',function(x){return x<=12.5;},'12.5 cm or less: suggests difficulty.','Above 12.5 cm.',['sav','co'],'Concern: 12.5 cm or less.'),
 {name:'Height to thyromental distance ratio',keys:'rhtmd',fields:[num('Height','cm'),num('Thyromental distance','cm')],src:['rh'],idle:'Concern: above 23.5.',run:function(v){ var h=Number(v[0]),t=Number(v[1]); if(!(h>0&&t>0)) return null; var r=Math.round(h/t*10)/10; return ['Ratio '+r+(r>23.5?': above 23.5, suggests difficult laryngoscopy.':': 23.5 or less.'), r>23.5?'bad':'ok']; }},
 {name:'Upper lip bite test',keys:'ulbt mandible jaw protrusion',fields:[sel('Lower teeth on upper lip',[['Select',''],['Class I: bite above the vermilion line','1'],['Class II: bite the lip below the vermilion line','2'],['Class III: cannot bite the upper lip','3']])],src:['sp','co'],idle:'Class III is high risk.',run:function(v){ if(v[0]==='') return null; return v[0]==='3'?['Class III: high risk of difficult laryngoscopy.','bad']:['Class '+['','I','II'][v[0]]+': lower risk.','ok']; }},
 measure('Head extension','neck movement mobility atlanto occipital','degrees','Range of head and neck extension',function(x){return x<=80;},'80 degrees or less: limited movement.','Above 80 degrees.',['tab'],'Concern: 80 degrees or less.'),
 measure('Neck circumference','thick neck obesity','cm','Neck circumference at the thyroid cartilage',function(x){return x>43;},'Above 43 cm: more difficult intubation in obesity studies.','43 cm or less.',['nc'],'Concern: above 43 cm.'),
 checklist('3-3-2 rule','three finger mouth hyoid thyroid',['Mouth opening less than 3 fingers','Chin to hyoid less than 3 fingers','Hyoid to thyroid notch less than 2 fingers'],1,'Suggests a difficult laryngoscopy.','3-3-2 is met.',['mn','sp'])
]],
['3. Laryngoscopy and intubation scores',[
 checklist('LEMON','emergency look evaluate obstruction neck',['Look: facial trauma, large incisors, beard or large tongue','Evaluate 3-3-2: any part not met','Mallampati III or IV','Obstruction or obesity','Neck mobility limited'],1,'Difficult intubation is possible: prepare a backup plan.','No LEMON feature ticked.',['mn']),
 existing('elganzouri','El-Ganzouri Risk Index (EGRI / SARI)','el-ganzouri elganzouri egri sari'),
 scored('Wilson risk sum score','wilson buck teeth receding mandible',[
   sel('Weight',[['Select',''],['Below 90 kg','0'],['90 to 110 kg','1'],['Above 110 kg','2']]),
   sel('Head and neck movement',[['Select',''],['Above 90 degrees','0'],['About 90 degrees','1'],['Below 90 degrees','2']]),
   sel('Jaw movement',[['Select',''],['Gap 5 cm or more, or lower teeth can pass in front','0'],['Gap below 5 cm and teeth only meet','1'],['Gap below 5 cm and teeth stay behind','2']]),
   sel('Receding mandible',[['Select',''],['None','0'],['Moderate','1'],['Severe','2']]),
   sel('Buck teeth',[['Select',''],['None','0'],['Moderate','1'],['Severe','2']])],
   function(s){ return ['Wilson score '+s+' of 10. '+(s>=2?'2 or more: predicts difficulty (many false positives).':'Below 2.'), s>=2?'bad':'ok']; },['wil','wil2']),
 scored('Arné multivariate score','arne ent',[
   sel('Previous difficult intubation',yn('No','Yes').map(function(o){return o[1]==='1'?[o[0],'10']:o;})),
   sel('Disease linked to difficult intubation',[['Select',''],['No','0'],['Yes','5']]),
   sel('Symptoms of airway disease (dyspnea, dysphonia, dysphagia, sleep apnea)',[['Select',''],['No','0'],['Yes','3']]),
   sel('Inter-incisor gap (IG) and mandible luxation (ML)',[['Select',''],['IG 5 cm or more, or ML above 0','0'],['IG 3.5 to 5 cm and ML = 0','3'],['IG below 3.5 cm and ML below 0','13']]),
   sel('Thyromental distance',[['Select',''],['6.5 cm or more','0'],['Below 6.5 cm','4']]),
   sel('Head and neck movement',[['Select',''],['Above 100 degrees','0'],['About 90 degrees','2'],['Below 80 degrees','5']]),
   sel('Modified Mallampati',[['Select',''],['Class 1','0'],['Class 2','2'],['Class 3','6'],['Class 4','8']])],
   function(s){ return ['Arné score '+s+' of 48. '+(s>=11?'11 or more: predicts difficult intubation.':'Below 11.'), s>=11?'bad':'ok']; },['arn']),
 scored('MACOCHA (ICU intubation)','macocha icu critical care',[cb('Mallampati III or IV',5),cb('Obstructive sleep apnea',2),cb('Reduced cervical spine movement',1),cb('Mouth opening below 3 cm',1),cb('Coma',1),cb('Severe hypoxemia (below 80%)',1),cb('Operator is not an anesthesiologist',1)],
   function(s){ return ['MACOCHA '+s+' of 12. '+(s>=3?'3 or more: risk of difficult intubation.':'Below 3: difficult intubation unlikely.'), s>=3?'bad':'ok']; },['mac'],'Tick what is present.'),
 existing('heaven','HEAVEN (emergency intubation)','heaven emergency')
]],
['4. Supraglottic airway and front-of-neck access',[
 checklist('RODS (supraglottic airway)','lma sga',['Restricted mouth opening','Obstruction','Disrupted or distorted airway','Stiff lungs or cervical spine'],1,'A supraglottic airway may fail: have another rescue plan.','No RODS feature ticked.',['mn']),
 checklist('SHORT (front-of-neck access)','cricothyroidotomy surgical airway fona efona cricothyroid',['Surgery or previous neck surgery','Hematoma','Obesity','Radiation','Tumor'],1,'Front-of-neck access may be difficult: identify and mark the cricothyroid membrane before starting (ultrasound helps).','No SHORT feature ticked.',['mn','sp'])
]],
['5. Ultrasound',[
 measure('Skin to epiglottis distance','dse ultrasound pocus','cm','Measured at the thyrohyoid membrane',function(x){return x>2.5;},'Above 2.5 cm: linked to Cormack-Lehane III or IV (one study uses 2.75 cm).','2.5 cm or less.',['us'],'Concern: above 2.5 cm.')
]],
['6. Children',[
 scored('COPUR (Colorado Pediatric Airway Score)','copur paediatric child',[
   sel('C: chin, side view',[['Select',''],['Normal','1'],['Small, moderately hypoplastic','2'],['Markedly recessive','3'],['Extremely hypoplastic','4']]),
   sel('O: opening between front teeth',[['Select',''],['40 mm','1'],['20 to 40 mm','2'],['10 to 20 mm','3'],['Below 10 mm','4']]),
   sel('P: previous intubation or sleep apnea',[['Select',''],['Previous intubation without difficulty','1'],['No past intubation, no sleep apnea','2'],['Previous difficulty or symptoms of sleep apnea','3'],['Difficult intubation that was extreme or failed, or severe sleep apnea','4']]),
   sel('U: uvula, mouth open, tongue out',[['Select',''],['Tip of uvula visible','1'],['Uvula partly visible','2'],['Uvula hidden, soft palate visible','3'],['Soft palate not visible','4']]),
   sel('R: range of head movement',[['Select',''],['Above 120 degrees','1'],['60 to 120 degrees','2'],['30 to 60 degrees','3'],['Below 30 degrees','4']]),
   cb('Modifier: prominent front teeth',1),cb('Modifier: very large tongue',1),cb('Modifier: extreme obesity',1),cb('Modifier: mucopolysaccharidosis (+2)',2)],
   function(s){ return ['COPUR '+s+'. '+(s<=7?'5 to 7: easy intubation expected.':s<=10?'8 to 10: more difficult, laryngeal pressure may help.':s<=13?'Around 12: difficult, fibreoptic is less traumatic.':s<=15?'Around 14: difficult, advanced methods needed.':'16 or more: dangerous airway, consider awake intubation and advanced methods.'), s>=8?'bad':'ok']; },['cop'])
]],
['7. At laryngoscopy and after',[
 {name:'Cormack-Lehane grade',keys:'cormack lehane glottis view',fields:[sel('View',[['Select',''],['Grade 1: most of the glottis seen','1'],['Grade 2: only the back of the glottis or arytenoids','2'],['Grade 3: only the epiglottis','3'],['Grade 4: neither glottis nor epiglottis','4']])],src:['bja','ids'],idle:'Grades 3 and 4 are a difficult view.',run:function(v){ if(v[0]==='') return null; return ['Grade '+v[0]+(v[0]>2?': difficult laryngoscopy.':'.'), v[0]>2?'bad':'ok']; }},
 scored('Intubation Difficulty Scale (IDS)','ids adnet',[
   sel('Extra attempts',[['Select',''],['0','0'],['1','1'],['2','2'],['3','3']]),
   sel('Extra operators',[['Select',''],['0','0'],['1','1'],['2','2']]),
   sel('Extra techniques used',[['Select',''],['0','0'],['1','1'],['2','2'],['3','3']]),
   sel('Cormack-Lehane grade',[['Select',''],['1','0'],['2','1'],['3','2'],['4','3']]),
   cb('Increased lifting force needed',1),cb('Laryngeal pressure needed',1),cb('Vocal cords closed (adducted)',1)],
   function(s){ return ['IDS '+s+'. '+(s===0?'Easy intubation.':s<=5?'1 to 5: slight difficulty.':'Above 5: moderate to major difficulty.'), s>5?'bad':'ok']; },['ids']),
 measure('Cuff leak test (before extubation)','extubation stridor laryngeal edema','mL','Leak volume with the cuff down (volume-control ventilation)',function(x){return x<110;},'Below 110 mL: higher risk of stridor after extubation.','110 mL or more.',['cl'],'Concern: below 110 mL.')
]]
];
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function fieldHtml(f,key){
  if(f.t==='n') return '<label class="clab">'+esc(f.label)+(f.unit?' ('+esc(f.unit)+')':'')+'</label><input class="in" type="number" inputmode="decimal" step="any" data-a="'+key+'">';
  if(f.t==='s') return '<label class="clab">'+esc(f.label)+'</label><select class="in" data-a="'+key+'">'+f.opts.map(function(o){return '<option value="'+esc(o[1])+'">'+esc(o[0])+'</option>';}).join('')+'</select>';
  return '<label class="cchk"><input type="checkbox" data-a="'+key+'"><span>'+esc(f.label)+(f.pts&&f.pts>1?' <b>(+'+f.pts+')</b>':'')+'</span></label>';
}
/* El-Ganzouri, Mallampati and HEAVEN keep their one existing formula, read from the calculator list. */
function tool(t){
  if(!t.existing) return t;
  var c=CALCS_GET(t.existing);
  var fields=c.fields.map(function(f){ var o={t:f.t,label:f.label,unit:f.unit,pts:f.pts,k:f.k,opts:f.opts}; if(f.t==='s'&&f.opts[0][1]!=='') o.opts=[['Select','']].concat(f.opts); return o; });
  return {name:t.name,keys:t.keys,fields:fields,idle:'Answer the lines above.',links:c.sources,src:[],run:function(v){
    var o={}; fields.forEach(function(f,i){ o[f.k]=v[i]; });
    if(!any(v)) return null;
    var r=c.calc(o); if(!r) return null;
    return [r.main+'. '+(r.lines&&r.lines[0]||''),'info'];
  }};
}
var CALCS_GET=function(id){ return C_GET(id); };
function links(t){ var a=(t.links||[]).concat((t.src||[]).map(function(k){return SRC[k];})); if(!a.length) return ''; return '<p class="cwarn">Source: '+a.map(function(s){return '<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+esc(s[0])+'</a>';}).join(' · ')+'</p>'; }
var BUILT=[];
function html(){
  BUILT=[];
  var h='<p class="calcdesc">'+esc(DESC)+'</p><input class="in aw-find" type="search" placeholder="Find: Mallampati, Ganzouri, LEMON, cuff leak...">';
  G.forEach(function(g){
    h+='<details class="aw-g"><summary>'+esc(g[0])+'</summary>';
    g[1].forEach(function(raw){
      var t=tool(raw), i=BUILT.push(t)-1;
      h+='<details class="aw-t" data-i="'+i+'" data-s="'+esc((t.name+' '+t.keys+' '+g[0]).toLowerCase())+'"><summary>'+esc(t.name)+'</summary><div class="aw-b">'+t.fields.map(function(f,j){return fieldHtml(f,j);}).join('')+'<div class="aw-r" aria-live="polite"></div>'+links(t)+'</div></details>';
    });
    h+='</details>';
  });
  return h+'<p class="aw-none" hidden>No airway tool matches that word.</p><p class="cwarn">No single test predicts a difficult airway reliably: use them together with the history. For education and quick reference. Check against your own judgment and local protocols.</p>';
}
function bind(box){
  function run(el){
    var t=BUILT[el.getAttribute('data-i')], v=t.fields.map(function(f,j){ var x=el.querySelector('[data-a="'+j+'"]'); return f.t==='c'?x.checked:x.value; });
    var r=(t.fields.every(function(f){return f.t==='c';})&&!any(v))?null:t.run(v), out=el.querySelector('.aw-r');
    out.className='aw-r'+(r?' aw-'+r[1]:''); out.textContent=r?r[0]:t.idle;
  }
  var tools=[].slice.call(box.querySelectorAll('.aw-t')); tools.forEach(run);
  function on(e){ var el=e.target.closest('.aw-t'); if(el) run(el); }
  box.addEventListener('input',on); box.addEventListener('change',on);
  var find=box.querySelector('.aw-find');
  find.addEventListener('input',function(){
    var q=find.value.trim().toLowerCase(), hits=0;
    [].forEach.call(box.querySelectorAll('.aw-g'),function(g){
      var n=0;
      [].forEach.call(g.querySelectorAll('.aw-t'),function(el){ var m=!q||el.getAttribute('data-s').indexOf(q)>-1; el.hidden=!m; el.open=!!q&&m; if(m) n++; });
      g.hidden=!n; g.open=!!q&&n>0; hits+=n;
    });
    box.querySelector('.aw-none').hidden=hits>0;
  });
}
var DESC='All airway assessment tools in one place: Mallampati, El-Ganzouri (EGRI, SARI), LEMON, MOANS, OBESE, Han, mouth opening, thyromental and sternomental distance, upper lip bite, neck movement and circumference, 3-3-2, Wilson, Arne, MACOCHA, HEAVEN, RODS, SHORT, ultrasound, COPUR, Cormack-Lehane, IDS, cuff leak.';
(function(){ var st=document.createElement('style'); st.textContent='.aw-g{border:1px solid #d5e0e6;border-radius:14px;margin:10px 0;background:#fff;overflow:hidden}.aw-g>summary{background:#0f2a3d;color:#fff;padding:14px 16px;font-weight:700;cursor:pointer}.aw-t{margin:8px 10px;border-radius:10px;background:#eceff4}.aw-t>summary{padding:12px 14px;font-weight:600;cursor:pointer;color:#111}.aw-b{padding:0 12px 10px}.aw-r{margin:10px 0 6px;padding:10px 12px;border-radius:10px;background:#fff;color:#111}.aw-r.aw-ok{background:#d5f0d0}.aw-r.aw-bad{background:#ffe0a3}.aw-r.aw-info{background:#dbeafe}'; document.head.appendChild(st); })();
add({id:'airway', title:'Airway Assessment', cat:'Anesthesia', desc:DESC, fields:[], custom:{html:html, bind:bind}});
var C_GET=function(id){ return C.filter(function(c){return c.id===id;})[0]; };
})();
C.sort(function(a,b){ return a.title.localeCompare(b.title,'en',{sensitivity:'base',numeric:true}); }); /* A to Z (M, Dec 31) */

function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
function get(id){ for(var i=0;i<C.length;i++) if(C[i].id===id) return C[i]; return null; }
function html(id){
  var c = get(id); if(!c) return '';
  if(c.custom) return '<div class="calc" data-calc="'+esc(id)+'">'+c.custom.html()+'</div>';
  var h = '<div class="calc" data-calc="'+esc(id)+'"><p class="calcdesc">'+esc(c.desc)+'</p>';
  if(c.top) h += '<div class="cnote">'+esc(c.top)+'</div>';
  if(id==='abg') h += '<button type="button" class="go abgpick">Read from a report photo</button><input type="file" accept="image/*" class="abgfile" style="display:none"><div class="abgphoto" aria-live="polite"></div>';
  c.fields.forEach(function(f){
    if(f.t==='n'){
      var fieldId = id==='abg' ? 'calc-abg-'+esc(f.k) : '';
      h += '<label class="clab"'+(fieldId?' for="'+fieldId+'"':'')+'>'+esc(f.label)+(f.unit?' ('+esc(f.unit)+')':'')+'</label><input class="in" type="number" inputmode="decimal" step="any" data-k="'+f.k+'"'+(fieldId?' id="'+fieldId+'"':'')+(f.def!=null?' placeholder="'+f.def+'"':'')+'>';
    }
    else if(f.t==='s'){ h += '<label class="clab"'+(f.id?' for="'+esc(f.id)+'"':'')+'>'+esc(f.label)+'</label><select class="in" data-k="'+f.k+'"'+(f.id?' id="'+esc(f.id)+'"':'')+'>'; if(c.fields.length&&f.opts&&/^f\d+$/.test(f.k)) h += '<option value="0">Select</option>'; f.opts.forEach(function(o){ h += '<option value="'+esc(o[1])+'">'+esc(o[0])+'</option>'; }); h += '</select>'; }
    else h += '<label class="cchk"><input type="checkbox" data-k="'+f.k+'"><span>'+esc(f.label)+(f.pts?' <b>(+'+f.pts+')</b>':'')+'</span></label>';
  });
  var sources=c.sources ? '<p class="cwarn">Sources: '+c.sources.map(function(a){return '<a href="'+esc(a[1])+'" target="_blank" rel="noopener">'+esc(a[0])+'</a>';}).join(' · ')+'</p>' : '';
  var under=c.under ? '<div class="cnote">'+esc(c.under)+'</div>' : '';
  return h + '<div class="cres" aria-live="polite"></div>'+under+sources+'<p class="cwarn">For education and quick reference. Check the result against your own judgment and local protocols before using it in patient care.</p></div>';
}
function bind(root){
  var box = root.querySelector('.calc'); if(!box) return; var c = get(box.getAttribute('data-calc'));
  if(c && c.custom){ c.custom.bind(box); return; }
  function run(){
    var v = {};
    [].forEach.call(box.querySelectorAll('[data-k]'), function(el){
      var k = el.getAttribute('data-k');
      if(el.type==='checkbox') v[k] = el.checked;
      else if(el.type==='number'){ var nv=el.value===''?NaN:parseFloat(el.value); v[k]=nv; if((el.value!==''&&!isFinite(nv))||(el.validity&&el.validity.badInput)) v['$bad'+k]=1; }
      else v[k] = el.value;
    });
    var r = null; try{ r = c.calc(v); }catch(e){ r = null; }
    var out = box.querySelector('.cres');
    if(box.dataset.pending){ out.innerHTML = '<div class="cempty">Check the values read from the photo, then confirm to see the result.</div>'; return; }
    if(!r){ out.innerHTML = '<div class="cempty">Enter the values above to see the result.</div>'; return; }
    if(r.cards){ out.innerHTML = r.cards.map(function(cd){ return '<details class="rcard rc-'+cd.tone+'"><summary>'+esc(cd.title)+'</summary><div class="rcd">'+cd.details.map(function(x){ return '<p>'+esc(x)+'</p>'; }).join('')+'</div></details>'; }).join('')+(r.note?'<div class="cnote">'+esc(r.note)+'</div>':''); return; }
    out.innerHTML = '<div class="cmain">'+esc(r.main)+'</div>' + (r.lines||[]).map(function(l){ return '<div class="cline">'+esc(l)+'</div>'; }).join('') + (r.note||c.note ? '<div class="cnote">'+esc(r.note||c.note)+'</div>' : '');
  }
  box.addEventListener('input', run); box.addEventListener('change', run); run();
  var pick = box.querySelector('.abgpick'), file = box.querySelector('.abgfile');
  if(pick){
    pick.addEventListener('click', function(){ file.click(); });
    file.addEventListener('change', function(){
      var f = file.files && file.files[0]; if(!f) return; file.value = '';
      var fail = function(){ box.querySelector('.abgphoto').innerHTML = '<div class="cnote">The photo reader could not load. Type the values instead.</div>'; };
      if(window.ABGPhoto){ window.ABGPhoto.start(box, f); return; }
      var s = document.createElement('script'); s.src = 'ocr/abg-photo.js?v=1'; s.onload = function(){ window.ABGPhoto.start(box, f); }; s.onerror = fail; document.head.appendChild(s);
    });
  }
}
(function(){ if(document.getElementById('rcard-css')) return; var st=document.createElement('style'); st.id='rcard-css'; st.textContent='.rcard{border-radius:12px;margin:8px 0;overflow:hidden;color:#111;background:#eceff4}.rcard summary{padding:14px 16px;font-weight:600;cursor:pointer;list-style:none;text-align:center}.rcard summary::-webkit-details-marker{display:none}.rc-red{background:#ff6b6b}.rc-green{background:#7ed36f}.rc-amber{background:#ffc857}.rc-grey{background:#e6e8ee}.rcd{background:rgba(255,255,255,.88);padding:6px 16px 12px;font-size:14px;line-height:1.45;text-align:left;color:#1a1a1a}.rcd p{margin:8px 0;overflow-wrap:anywhere}'; document.head.appendChild(st); })();
window.CALCS = {list:C.filter(function(c){return c.id!=='elganzouri';}), html:html, bind:bind, get:get};
})();
