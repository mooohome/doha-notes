const titleLine=/^\*\*([^*\r\n]+)\*\*[ \t]*$/;
export function topicSpans(body,virtualLeading=false){
  const lines=[];
  for(const m of body.matchAll(/[^\n]*(?:\n|$)/g))if(m[0])lines.push({at:m.index,end:m.index+m[0].length,line:m[0].replace(/\r?\n$/,'')});
  const entries=[];let prior=null;
  for(const row of lines){
    if(!row.line.trim())continue;
    const hit=titleLine.exec(row.line);
    if(hit&&(prior?.line.trim()==='---'||(!prior&&virtualLeading))){
      const begin=prior?.at??row.at;
      if(entries.length)entries[entries.length-1].end=begin;
      entries.push({begin,titleStart:row.at,title:hit[1],headingEnd:row.end,end:body.length});
    }
    prior=row;
  }
  return entries;
}
export function topicsFromParts(parts){
  const result=[];
  parts.forEach((part,i)=>topicSpans(part.body,i>0).forEach(span=>result.push({...span,file:part.file})));
  return result;
}
export function topicText(raw,span){return raw.slice(span.headingEnd,span.end).replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g,'');}
export function changeTopic(body,span,action,values){
  if(action==='delete')return body.slice(0,span.begin)+body.slice(span.end);
  if(action!=='edit')throw Error('Unknown topic action.');
  const title=values?.title?.trim(), text=values?.body;
  if(!title||title.length>500||/[\r\n*]|\]\(/.test(title))throw Error('Enter a topic title of 1–500 characters without bold or link formatting.');
  if(typeof text!=='string'||!text.trim()||new TextEncoder().encode(text).length>200000)throw Error('Enter topic text under 200 KB.');
  if(topicSpans(text,false).length)throw Error('The text contains another topic heading. Edit one topic at a time.');
  if(title===span.title&&text===topicText(body,span))return body;
  const old=body.slice(span.headingEnd,span.end), lead=/^(?:[ \t]*\r?\n)+/.exec(old)?.[0]??'', tail=/(?:\r?\n[ \t]*)+$/.exec(old)?.[0]??'';
  const nl=body.slice(span.titleStart,span.headingEnd).endsWith('\r\n')?'\r\n':'\n';
  return body.slice(0,span.titleStart)+'**'+title+'**'+nl+lead+text.replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g,'')+(tail||(span.end<body.length?nl+nl:''))+body.slice(span.end);
}
