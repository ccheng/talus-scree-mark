// RRE-23f: bounded support expansion with cached actual SRE witness and ring features.
// Research only. A support warning is not a document identity test.
function cachedTranslationEvidence(f,api){
 const eye=[1,0,0,0,1,0,0,0,1],ref=api.gray.toGrayImage(f.blank),photo=api.gray.toGrayImage(f.photo),sites=api.enrollPrintedLandmarks(ref,eye,f.profile.page,f.profile.components);
 const witnesses=sites.map(s=>api.shadowMatch(photo,eye,s)),patches=witnesses.map(w=>w?.continuous).filter(Boolean),cs=f.groups.flatMap(g=>g.choices),cache=new Map();
 const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,median=a=>{const z=[...a].sort((x,y)=>x-y);return z.length?z[Math.floor(z.length/2)]:0};
 const candidate=(ix,iy)=>{const key=ix+"/"+iy;if(cache.has(key))return cache.get(key);
 const dx=ix/2,dy=iy/2,m=[1,0,dx,0,1,dy,0,0,1],rings=cs.map(c=>{const q=api.sectorEvidence(photo,m,c),a=q.contrasts.filter(Number.isFinite);return a.length?mean(a)/255:0}),q=patches.map(p=>p.scores[(iy+20)*41+ix+20]),weighted=patches.map((p,i)=>Math.max(.01,p.peakMargin)*q[i]),den=patches.reduce((s,p)=>s+Math.max(.01,p.peakMargin),0);
 const c={dx,dy,ring:[mean(rings),median(rings)],print:[mean(q),median(q),den?weighted.reduce((s,x)=>s+x,0)/den:0]};cache.set(key,c);return c;};
 return {evaluated:()=>cache.size,read:(extent,wrapped)=>{if(!Number.isInteger(extent)||extent<1||extent>19)throw Error("Invalid extent");for(const w of witnesses)wrapped.shadowMatch(w);const candidates=[];for(let iy=-extent;iy<=extent;iy++)for(let ix=-extent;ix<=extent;ix++)candidates.push(candidate(ix,iy));return {family:f.family,condition:f.condition,truth:null,siteCount:sites.length,observedSites:patches.length,candidates};},witnesses};
}
function expandPose(f,api,models,qualityPose,edgeThreshold=.30){
 const cache=cachedTranslationEvidence(f,api),stages=[];
 for(const extent of [6,12,18]){
  const wrapped={...api,shadowMatch:w=>w,translationEvidence:(a)=>cache.read(extent,a)};
  const q=qualityPose(f,wrapped,models),p=q.distributions.geometric,edgeMass=p.reduce((s,v,i)=>{const c=q.s.candidates[i];return s+(Math.abs(c.dx)===extent/2||Math.abs(c.dy)===extent/2?v:0);},0);
  const mean=[0,0];for(let i=0;i<p.length;i++){mean[0]+=p[i]*q.s.candidates[i].dx;mean[1]+=p[i]*q.s.candidates[i].dy;}
  const k=p.indexOf(Math.max(...p)),map=q.s.candidates[k],mapOnBoundary=Math.abs(map.dx)===extent/2||Math.abs(map.dy)===extent/2;
  stages.push({extent:extent/2,alpha:q.alpha,edgeMass,mean,map:[map.dx,map.dy],mapOnBoundary,uniqueCandidates:cache.evaluated(),n:p.length});
  if(edgeMass<edgeThreshold&&!mapOnBoundary)return {stages,status:"bounded-support",distribution:p,candidates:q.s.candidates};
 }
 return {stages,status:"support-unresolved",distribution:null,candidates:null};
}
export {cachedTranslationEvidence,expandPose};
