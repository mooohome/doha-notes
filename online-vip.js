// No exam question or scoring data is written to browser storage.
export function makeVipExamClient({endpoint,user,appProof}){
  return async function api(action,data={}){
    const u=user();if(!u)throw Error('Sign in again.');
    const [proof,token]=await Promise.all([appProof(),u.getIdToken()]);
    if(!proof||user()?.uid!==u.uid)throw Error('Could not verify your site session.');
    const res=await fetch(`${endpoint}/vip/${action}`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,'X-Firebase-AppCheck':proof},body:JSON.stringify(data),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
    const out=await res.json();
    if(user()?.uid!==u.uid||!res.ok||out.ok!==true)throw Error(action==='admin'?'Could not check or save the timed VIP setup.':'This VIP exam round is no longer available.');
    return out;
  };
}
export function randomSubset(list,n,rng=Math.random){
  const copy=list.slice(); n=Math.min(n,copy.length);
  for(let i=0;i<n;i++){const j=i+Math.floor(rng()*(copy.length-i));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy.slice(0,n);
}
export function vipCandidate(candidate,setup,keys){
  const pool=JSON.parse(candidate.payload[keys.pool]), rotation=JSON.parse(candidate.payload[keys.rotation]);
  const index=new Map(pool.map((q,i)=>[q.k,i]));
  return {action:'stage',start:rotation.firstSession,hours:rotation.hours,count:rotation.size,once:rotation.once,questions:pool.map(({stem,options,answer})=>({stem,options,answer})),manual:rotation.manual.map(k=>index.get(k)),groups:rotation.groups.map(({count,order})=>({count,order:order.map(k=>index.get(k))})),setup};
}
