export function createAz(deps){
// A to Z only. Build from already loaded, visible titles; no further network reads.
var AZ_ALIAS_TITLES = [
  ['Spinal anaesthesia', 'Spinal anaesthesia (Subarachnoid/intrathecal anaesthesia)'],
  ['Coaxial anesthetic breathing systems', 'Coaxial anaesthetic breathing systems'],
  ['Infiltration anesthesia', 'Infiltration anaesthesia'],
  ['Regional anesthesia', 'Regional anaesthesia'],
  ['Topical anesthesia', 'Topical anaesthesia'],
  ['Epidural anesthesia', 'Epidural anaesthesia'],
  ['Vasopressin', 'Vasopressin (Arginine vasopressin, AVP; Antidiuretic hormone, ADH)'],
  ['Anesthetic breathing systems', 'Anaesthetic breathing systems'],
  ['Pethidine', 'Pethidine hydrochloride'],
  ['Anesthetic morbidity and mortality', 'Anaesthetic morbidity and mortality'],
  ['Postoperative nausea and vomiting', 'Postoperative nausea and vomiting (PONV)'],
  ['Environmental safety of anesthetists', 'Environmental safety of anaesthetists'],
  ['Phenylephrine', 'Phenylephrine hydrochloride'],
  ['Transcutaneous electrical nerve stimulation', 'Transcutaneous electrical nerve stimulation (TENS)'],
  ['Sodium nitroprusside', 'Sodium nitroprusside (SNP)'],
  ['Orphanin FQ', 'Orphanin FQ (OFQ; nociceptin)'],
  ['Patient-controlled analgesia', 'Patient-controlled analgesia (PCA)'],
  ['Elderly, anesthesia for', 'Elderly, anaesthesia for'],
  ['Pentoxifylline', 'Pentoxifylline (Oxpentifylline)']
];
var AZ_RETURN = [];
var $=deps.$, inline=deps.inline, allItems=deps.allItems, subHidden=deps.subHidden, adminMode=deps.adminMode, openItem=deps.openItem, closeItem=deps.closeItem;
function azTitleKey(title){
  return title.normalize('NFC').trim().toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
}
function azResolve(index, label){
  var exact=index.exact.get(label)||[], norm=index.normal.get(azTitleKey(label))||[];
  if(exact.length) return {kind:exact.length===1?'exact':'ambiguous',entry:exact.length===1?exact[0]:null};
  if(norm.length) return {kind:norm.length===1?'normalized':'ambiguous',entry:norm.length===1?norm[0]:null};
  var alias=AZ_ALIAS_TITLES.find(function(pair){return pair[0]===label;});
  var dest=alias && index.exact.get(alias[1]);
  if(dest && dest.length) return {kind:dest.length===1?'alias':'ambiguous',entry:dest.length===1?dest[0]:null};
  return {kind:'unresolved',entry:null};
}
function azIndex(items){
  var index={exact:new Map(),normal:new Map()};
  function add(map,k,e){var set=map.get(k)||[]; set.push(e); map.set(k,set);}
  items.forEach(function(it,i){
    if(!it || !/^[A-Z]$/.test(it.title||'') || (subHidden('az',it.sub) && !adminMode())) return;
    azEntries(it).forEach(function(heading){
      var e={...heading,item:i};
      add(index.exact,e.title,e); add(index.normal,azTitleKey(e.title),e);
    });
  });
  return index;
}
const entryMemo=new WeakMap();
function azEntries(it){
  var body=String(it.body||''), cached=entryMemo.get(it);
  if(cached && cached.body===body && cached.letter===it.title)return cached.entries;
  var lines=body.split('\n').filter(function(line){return line.trim();}), entries=[];
  const tpl=document.createElement('template'); // Inert: do not load anything while indexing.
  lines.forEach(function(line,n){
    if(!n || lines[n-1].trim()!=='---' || !/^\*\*[^*]+\*\*$/.test(line)) return;
    tpl.innerHTML=inline(line);
    const root=tpl.content;
    if(root.childNodes.length!==1 || root.firstChild?.tagName!=='STRONG') return;
    entries.push({letter:it.title,ordinal:entries.length,title:root.textContent});
  });
  entryMemo.set(it,{body,letter:it.title,entries});return entries;
}
function azJumpTo(entry){
  var h=$(azHeadingId(entry.letter,entry.ordinal));
  if(h && h.textContent===entry.title)azJump(h);
}
function azSeeParts(line){
  var match=/^(\s*See\s*:\s*)(.+?)(\s*)$/i.exec(line);
  if(!match) return null;
  var content=match[2], end=match[3];
  if(content.endsWith('.')){content=content.slice(0,-1);end='.'+end;}
  var start=0, stack=[], parts=[];
  for(var i=0;i<content.length;i++){
    var c=content[i];
    if(c==='(' || c==='[')stack.push(c);
    else if(c===')' || c===']'){
      if(stack.pop()!==(c===')'?'(':'['))return null;
    } else if(c===';' && !stack.length){parts.push(content.slice(start,i),';');start=i+1;}
  }
  if(stack.length) return null;
  parts.push(content.slice(start));
  return {prefix:match[1],parts:parts,suffix:end};
}
function azHeadingId(letter,ordinal){return 'az-'+letter.toLowerCase()+'-entry-'+(ordinal+1);}
function azJump(el){
  var viewport=$('itemview'), header=viewport.querySelector('.ivhead');
  el.focus({preventScroll:true});
  viewport.scrollTop+=el.getBoundingClientRect().top-viewport.getBoundingClientRect().top-(header?header.offsetHeight:0)-12;
}
function azGo(current,source,sourceTitle,dest){
  var DATA=deps.data(), sec=(DATA && DATA.sections||[]).find(function(s){return s.id==='az';});
  if(!deps.user() || deps.tier()==='free' || !sec || (subHidden('az',allItems(sec)[dest.item]?.sub) && !adminMode()))return;
  var same=dest.item===current, scroll=$('itemview').scrollTop;
  if(!same)openItem('az',dest.item,true);
  var h=$(azHeadingId(dest.letter,dest.ordinal));
  if(!h || h.textContent!==dest.title){if(!same){openItem('az',current,true);$('itemview').scrollTop=scroll;}return;}
  AZ_RETURN.push({item:current,scroll:scroll,source:source,title:sourceTitle});
  $('ivback').onclick=azBack;
  azJump(h);
}
function azBack(){
  var prev=AZ_RETURN.pop();
  if(!prev){$('ivback').onclick=null;closeItem();return;}
  openItem('az',prev.item,true);
  var source=$(prev.source);
  if(source&&source.textContent===prev.title)source.focus({preventScroll:true});
  $('itemview').scrollTop=prev.scroll;
  $('ivback').onclick=AZ_RETURN.length?azBack:null;
}
function azLinkBlock(block,source,current,index){
  // Only a trailing See: clause is eligible. Resolve full labels, never substrings.
  var text=block.textContent, start=/(?:^|\s)See\s*:\s*/i.exec(text);
  if(!start)return;
  var offset=start.index+(/^\s/.test(start[0])?1:0);
  var see=azSeeParts(text.slice(offset)); if(!see)return;
  var walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT), nodes=[], pos=0, node;
  while((node=walker.nextNode())){nodes.push({node:node,start:pos,end:pos+node.length});pos+=node.length;}
  var edits=[], at=offset+see.prefix.length;
  see.parts.forEach(function(part,i){
    if(i%2===0){
      var label=part.trim(), dest=label&&azResolve(index,label).entry;
      if(dest && azHeadingId(dest.letter,dest.ordinal)!==source.id){
        var l=at+part.indexOf(label), r=l+label.length;
        var affected=nodes.filter(function(n){return n.start<r&&n.end>l;});
        // Leave previously linked or otherwise complex target markup untouched.
        if(affected.length===1 && !affected[0].node.parentElement.closest('a')){
          edits.push({node:affected[0].node,l:l-affected[0].start,r:r-affected[0].start,dest:dest});
        }
      }
    }
    at+=part.length;
  });
  // Work right to left so earlier offsets stay valid. Preserve all surrounding HTML.
  edits.reverse().forEach(function(e){
    var range=document.createRange(); range.setStart(e.node,e.l);range.setEnd(e.node,e.r);
    var a=document.createElement('a');a.href='#'+azHeadingId(e.dest.letter,e.dest.ordinal);a.className='az-see';
    a.addEventListener('click',function(ev){ev.preventDefault();azGo(current,source.id,source.textContent,e.dest);});
    range.surroundContents(a);
  });
}
function azLinkSee(root,heads,letter,current,items){
  if(!deps.user() || deps.tier()==='free')return;
  var index=azIndex(items), source=null;
  Array.from(root.children).forEach(function(p){
    if(heads.indexOf(p)!==-1){source=p;return;}
    if(!source)return;
    if(p.tagName==='P')azLinkBlock(p,source,current,index);
    else if(p.tagName==='UL'||p.tagName==='OL'){
      Array.from(p.querySelectorAll('li')).forEach(function(li){
        if(!li.querySelector('ul, ol'))azLinkBlock(li,source,current,index);
      });
    }
  });
}

function azEnhance(root,letter,current,items){
  var kids=[].slice.call(root.children), heads=[];
  kids.forEach(function(p,i){
    if(p.tagName==='P' && p.textContent.trim()==='---'){ var h=document.createElement('hr'); p.parentNode.replaceChild(h,p); kids[i]=h; }
  });
  kids.forEach(function(p,i){
    if(p.tagName==='P' && p.children.length===1 && p.firstChild.tagName==='STRONG' && p.textContent===p.firstChild.textContent && i>0 && kids[i-1].tagName==='HR'){ heads.push(p); }
  });
  if(!heads.length) return;
  heads.forEach(function(h,i){h.id=azHeadingId(letter,i);h.tabIndex=-1;});
  azLinkSee(root,heads,letter,current,items);
  var box=document.createElement('div');
  box.innerHTML='<input class="in" id="az-find" placeholder="Find an entry ('+heads.length+')" autocomplete="off"><div id="az-list" style="max-height:220px;overflow:auto;margin:8px 0;line-height:1.9"></div>';
  var list=box.querySelector('#az-list');
  heads.forEach(function(h){
    var a=document.createElement('a'); a.href='#'+h.id; a.textContent=h.textContent; a.style.display='block';
    a.addEventListener('click',function(e){ e.preventDefault(); azJump(h); });
    list.appendChild(a);
  });
  box.querySelector('#az-find').addEventListener('input',function(){
    var t=this.value.trim().toLowerCase();
    [].forEach.call(list.children,function(a){ a.style.display = (!t || a.textContent.toLowerCase().indexOf(t)>-1) ? 'block':'none'; });
  });
  root.insertBefore(box, kids[0].nextSibling);
}
return {open:azEnhance, entries:azEntries, jumpTo:azJumpTo, back:azBack, clear:function(){AZ_RETURN.length=0;}, hasBack:function(){return AZ_RETURN.length>0;}};
}
