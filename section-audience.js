export const EPOCH = 'sectionAudienceEpochV1';
export const CRQ_GENERAL = 'crqGeneralV1';
export const PRIVATE_TOKEN = 'sectionArrayWriteV1';
const CUSTOM = /^(shared|full)-section-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i;
export const customAudienceId = id => CUSTOM.test(id);
export const exactSection = (rows,id) => {
  const matches = (rows || []).filter(row => row?.id === id);
  if (matches.length > 1) throw Error('Duplicate section. Refresh before changing access.');
  return matches[0] || null;
};
const goodLink = value => {
  if (!value) return true;
  try {
    const link = new URL(value);
    return link.protocol === 'https:' && !link.username && !link.password && !/(?:firebase|googleapis|cloudfront|r2\.dev|doha-anesthesia\.com)/i.test(link.hostname);
  } catch { return false; }
};
export const ordinaryItems = items => Array.isArray(items) && items.every(item => item && typeof item.title === 'string' && Object.entries(item).every(([k,v]) => typeof v === 'string' && (k === 'title' || (k === 'body' && !/(?:\bmedia:|\bdata:|firebase|storage\.googleapis|<\s*(?:img|video|audio|iframe|object)|!\[|https?:\/\/)/i.test(v)) || (k === 'url' && goodLink(v)))));
export function sectionEligible(section, exclusion) {
  if (!section || section.id === exclusion || !ordinaryItems(section.items)) return false;
  if (section.id === 'crqs') return true;
  return customAudienceId(section.id) && !/^(?:exam online|live test|doha['’]s triangles)$/i.test(section.title.trim());
}
export const audienceIsFull = (id, content) => id === 'crqs' ? content[CRQ_GENERAL] !== true : id.startsWith('full-section-');
const without = (rows,id) => rows.filter(row => row.id !== id);
const replace = (rows,id,value) => rows.some(x=>x.id===id) ? rows.map(x=>x.id===id?value:x) : [...rows,value];
const present = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
const recordKeys = (x, keys) => Object.keys(x).every(k=>keys.includes(k));
export function planAudience({content,restricted,privateData,id,expectedFull,title,items,hidden,epoch,token,excluded}) {
  if (!content || !restricted || !privateData || content[EPOCH] !== epoch || audienceIsFull(id,content)!==expectedFull) throw Error('Access changed elsewhere. Refresh before trying again.');
  const publicRows = content.sections, restrictedRows = restricted.sections, privateRows = privateData.sections;
  if (![publicRows,restrictedRows,privateRows].every(Array.isArray)) throw Error('Some site data did not load. Refresh before trying again.');
  const pub = exactSection(publicRows,id), rest = exactSection(restrictedRows,id), priv = exactSection(privateRows,id);
  const source = id === 'crqs' ? (expectedFull ? rest : pub) : (expectedFull ? priv : pub);
  const currentHidden = id !== 'crqs' && expectedFull ? source?.hidden === true : (content.hiddenSecs || []).includes(id);
  if (!source || source.title !== title || currentHidden !== hidden || !sectionEligible(source,excluded) || JSON.stringify(source.items) !== JSON.stringify(items)) throw Error('This section changed or needs a separate media review. Refresh before trying again.');
  const patch = {[EPOCH]:(epoch||0)+1};
  if (id === 'crqs') {
    if (priv || (expectedFull ? pub && (!ordinaryItems(pub.items) || pub.items.length) : !!rest) || !recordKeys(source,['id','title','items'])) throw Error('CRQs storage needs review. Nothing was changed.');
    patch[CRQ_GENERAL] = expectedFull;
    patch.sections = replace(publicRows,id,expectedFull ? source : {...source,items:[]});
    return {patch, restrictedSections:expectedFull?without(restrictedRows,id):replace(restrictedRows,id,source), privateSections:null, id};
  }
  const nextId = id.replace(CUSTOM, `${expectedFull?'shared':'full'}-section-$2`);
  if (rest || (expectedFull ? pub : priv) || [publicRows,restrictedRows,privateRows].some(rows=>exactSection(rows,nextId)) || !recordKeys(source,['id','title','items','hidden'])) throw Error('This section has extra settings. Nothing was changed.');
  if (['subs','renames','hiddenSubs'].some(k=>present(content[k]||{},id)||present(content[k]||{},nextId))) throw Error('This section has subsection settings that need a separate review. Nothing was changed.');
  const row = {...source,id:nextId}; delete row.hidden;
  patch.hiddenSecs = (content.hiddenSecs || []).filter(x=>x!==id&&x!==nextId);
  if (expectedFull && hidden) patch.hiddenSecs.push(nextId);
  patch.sections = expectedFull ? [...publicRows,row] : without(publicRows,id);
  return {patch, restrictedSections:null, privateSections:expectedFull?without(privateRows,id):[...privateRows,{...row,hidden}], id:nextId};
}
