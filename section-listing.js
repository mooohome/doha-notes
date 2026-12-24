export const LISTING_FIELD='fullAccessListingV1';
const custom=/^full-section-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const customListingId=id=>typeof id==='string'&&custom.test(id);
export const listingEligible=(id,legacy)=>typeof id==='string'&&(Object.hasOwn(legacy,id)&&legacy[id]===1||customListingId(id));
const previewTitle=title=>typeof title==='string'&&title.trim().length>0&&title.length<=160&&!/[\u0000-\u001f\u007f]/.test(title)?title.trim():null;
export function cleanListing(raw,legacy){
 const out=Object.create(null);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [id,v] of Object.entries(raw)){
  if(Object.hasOwn(legacy,id)&&legacy[id]===1&&v===true)out[id]=true;
  if(customListingId(id)&&Object.keys(out).length<80){const title=previewTitle(v?.title);if(v?.hidden===true)out[id]={hidden:true};else if(title)out[id]={title,hidden:false};}
 }
 return out;
}
export function listingOn(prefs,id,legacy){
 if(!listingEligible(id,legacy))return false;
 return customListingId(id)?!Object.hasOwn(prefs,id):prefs[id]===true;
}
export function listingState(raw,id,desired,privateSections,legacy){
 if(!listingEligible(id,legacy))throw Error('This section is not eligible.');
 const prefs=cleanListing(raw,legacy);
 if(customListingId(id)){
  const s=privateSections.find(x=>x?.id===id);
  if(!s)throw Error('This section no longer exists.');
  if(desired)delete prefs[id];
  else{
   const title=previewTitle(s.title);
   if(!title)throw Error('This section needs a title of 1 to 160 characters.');
   if(!Object.hasOwn(prefs,id)&&Object.keys(prefs).length>=80)throw Error('The section display list is full.');
   prefs[id]=s.hidden===true?{hidden:true}:{title,hidden:false};
  }
 }else if(desired)prefs[id]=true;
 else delete prefs[id];
 return {...prefs};
}
export function syncPrivateListing(raw,privateSections,legacy){
 const prefs=cleanListing(raw,legacy), byId=new Map(privateSections.map(s=>[s.id,s]));
 for(const id of Object.keys(prefs))if(customListingId(id)){
  const s=byId.get(id), title=previewTitle(s?.title);
  if(!title)delete prefs[id];else prefs[id]=s.hidden===true?{hidden:true}:{title,hidden:false};
 }
 return {...prefs};
}
export function lockedPreviews(prefs){
 return Object.entries(prefs).filter(([id,v])=>customListingId(id)&&!v.hidden).map(([id,v])=>({id,title:v.title,items:[],listingPreview:true}));
}
