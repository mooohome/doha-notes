// Full Access switch for Picture Quiz, Anesthesia Tips and Calculators.
// No policy document means every switch is On (Full Access), which is today's access.
export const EXTRA_IDS = ['picquiz','tips','calculators'];
export const EXTRA_POLICY = 'extra-audience-v1';
export const COPY_DOC = {tips:'general-tips', picquiz:'general-picquiz'};
export const emptyExtraPolicy = () => ({revision:0,general:{picquiz:false,tips:false,calculators:false},tipsAssets:[],pqAssets:[]});
export const extraSupported = id => EXTRA_IDS.includes(id);
export const extraGeneral = (policy,id) => extraSupported(id) && policy?.general?.[id] === true;
export function parseExtraPolicy(data){
  if(!data)return emptyExtraPolicy();
  const ok=Number.isSafeInteger(data.revision)&&data.revision>0&&data.general&&Object.keys(data.general).length===3&&EXTRA_IDS.every(id=>typeof data.general[id]==='boolean')&&Array.isArray(data.tipsAssets)&&Array.isArray(data.pqAssets);
  if(!ok)throw Error('Could not verify section access settings.');
  return {revision:data.revision,general:{...data.general},tipsAssets:[...data.tipsAssets],pqAssets:[...data.pqAssets]};
}
// Image files referred to anywhere inside the section data.
export function assetKeys(value,out=new Set()){
  if(typeof value==='string'){
    if(/^img-[\w-]+$/.test(value))out.add(value);
    for(const [,k] of value.matchAll(/media:(img-[\w-]+)/g))out.add(k);
    for(const [,n] of value.matchAll(/!\[[^\]]*\]\(([\w-]+)\.(?:png|jpe?g)\)/gi))out.add('img-'+n);
  }else if(value&&typeof value==='object')for(const v of Object.values(value))assetKeys(v,out);
  return out;
}
// Images kept in Storage are linked by their download address in the General copy.
export async function withStorageLinks(value,linkFor){
  if(typeof value==='string'){
    let text=value;
    for(const [ref,path] of value.matchAll(/(?:media:)?gs:(img\/[\w.-]+)/g))text=text.split(ref).join((ref.startsWith('media:')?'media:':'')+await linkFor(path));
    return text;
  }
  if(Array.isArray(value))return Promise.all(value.map(v=>withStorageLinks(v,linkFor)));
  if(value&&typeof value==='object')return Object.fromEntries(await Promise.all(Object.entries(value).map(async([k,v])=>[k,await withStorageLinks(v,linkFor)])));
  return value;
}
