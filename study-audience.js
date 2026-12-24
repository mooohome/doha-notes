export const STUDY_IDS = ['summary10','az','mcq'];
export const STUDY_POLICY = 'study-audience-v2';
export const STUDY_GUARD = 'studyAudienceWriterV2';
export const emptyStudyPolicy = () => ({revision:0,general:{summary10:false,az:false,mcq:false},summaryChunks:0});
export const studySupported = id => STUDY_IDS.includes(id);
export const studyGeneral = (policy,id) => studySupported(id) && policy?.general?.[id] === true;
export function parseStudyPolicy(data){
  if(!data)return emptyStudyPolicy();
  const safe = Number.isSafeInteger(data.revision)&&data.revision>0&&data.general&&Object.keys(data.general).length===3&&STUDY_IDS.every(id=>typeof data.general[id]==='boolean')&&Number.isSafeInteger(data.summaryChunks)&&data.summaryChunks>=0&&data.summaryChunks<=20;
  if(!safe||(!data.general.summary10&&data.summaryChunks!==0))throw Error('Could not verify section access settings.');
  return {revision:data.revision,general:{...data.general},summaryChunks:data.summaryChunks};
}
export function safeSummaryRows(items){return Array.isArray(items)&&items.every(row=>row&&typeof row.title==='string'&&typeof row.body==='string'&&Object.entries(row).every(([key,val])=>['title','body','sub'].includes(key)&&typeof val==='string')&&!/(?:^|[\s"(])(?:media:|gs:)|!\[|<\s*(?:img|video|audio|iframe|object)|firebasestorage|storage\.googleapis/i.test(row.body));}
export function safeAzBody(text){
  if(typeof text!=='string')return false;
  for(const [,url] of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)){
    // External HTTPS embeds and inline raster images need no separate protection rule.
    if(/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(url))continue;
    try {const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password&&!/firebase|storage\.googleapis|doha-anesthesia\.com/i.test(u.hostname))continue;}catch{}
    return false;
  }
  return true;
}
const MCQ_IMAGE = 'img-physics2-thermodilution';
export function safeMcqFile(data){
  return !!data && typeof data.title==='string' && Array.isArray(data.questions) && !data.section && data.questions.every(q=>q&&(!q.image||q.image===MCQ_IMAGE)&&!(q.solutionImage)&&!Object.values(q).some(v=>typeof v==='string'&&/!\[|(?:^|[\s"(])(?:gs:|media:)|firebasestorage|storage\.googleapis/i.test(v)));
}
export function planStudyAccess({policy,id,expectedRevision,expectedGeneral,summaryChunks=0}){
  if(!studySupported(id)||expectedRevision!==policy.revision||expectedGeneral!==studyGeneral(policy,id))throw Error('Section access changed elsewhere. Refresh before trying again.');
  if(id==='summary10'&&!expectedGeneral&&(!Number.isInteger(summaryChunks)||summaryChunks<0||summaryChunks>20))throw Error('Summary storage could not be verified.');
  const next={revision:policy.revision+1,general:{...policy.general,[id]:!expectedGeneral},summaryChunks:policy.summaryChunks};
  if(id==='summary10')next.summaryChunks=expectedGeneral?0:summaryChunks;
  return next;
}
