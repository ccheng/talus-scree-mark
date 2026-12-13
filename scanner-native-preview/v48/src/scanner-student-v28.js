// v28 shadow-only last-site and weak-mark ablations. Never affects grading.
import {toGrayImage} from './omr-image.js';
import {refineKeyNrRing} from './marks-d9jk2.js';
import {boundedAperture,integrateApertures,apertureEngines} from './scanner-aperture-shadow-v20.js';
import {hierarchicalDelta} from './scanner-aperture-hierarchy-v21.js';
import {attachV24Variance} from './scanner-variance-v24.js';
import {thresholdCorroboration} from './scanner-integration-v27.js';
import {captureReading} from './scanner-bubble-audit.js';
import {normalizeAnswer} from './grading.js';
const finite=Number.isFinite,I=[1,0,0,0,1,0,0,0,1],key=(id,j,s)=>JSON.stringify([id,j,s]),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:null;};
const engine=apertureEngines.find(e=>e.key==='aperture115Whole');
export const v28StudentNames=['v28LastRing','v28LastEnvelope','v28WeakCorroboration'];
export const v28SiteFields=['items','targets','gridQualified','gridRejected','ringQualified','ringRejected','ringMeasured','envelopeSampled','envelopeRejected','overlapRejected','measurementRejected'];
function shape(s,f){return !!f?.region&&[f.region.x,f.region.y,f.outerRadius,f.edgeRms].every(finite)&&Math.abs(f.outerRadius/s.radius-1)<=.12&&f.edgeRms<=.09;}
// Fit translation from nearby independently measured rings. Each anchor
// must predict the others; require same-slot support and another slot.
export function localPrediction(target,sites,fits){
 const a=sites.filter(s=>s.key!==target.key&&s.observable===true&&shape(s,fits.get(s.key))&&dist(s,target)<=6*target.nominal).sort((a,b)=>dist(a,target)-dist(b,target)).slice(0,12);
 if(a.length<4||a.filter(s=>s.slot===target.slot).length<2||new Set(a.map(s=>s.slot)).size<2)return null;
 const offsets=a.map(s=>({s,x:fits.get(s.key).region.x-s.x,y:fits.get(s.key).region.y-s.y}));
 const dx=median(offsets.map(o=>o.x)),dy=median(offsets.map(o=>o.y)),inliers=offsets.filter(o=>Math.hypot(o.x-dx,o.y-dy)<=.12*target.nominal);
 if(inliers.length<4||inliers.length<.75*a.length||inliers.filter(o=>o.s.slot===target.slot).length<2||new Set(inliers.map(o=>o.s.slot)).size<2||Math.hypot(dx,dy)>.4*target.nominal)return null;
 for(const h of inliers){
  const p=inliers.filter(o=>o!==h),x=median(p.map(o=>o.x)),y=median(p.map(o=>o.y));
  if(Math.hypot(h.x-x,h.y-y)>.12*target.nominal)return null;
 }
 const uncertainty=Math.max(.10*target.nominal,...inliers.map(o=>Math.hypot(o.x-dx,o.y-dy)));
 return {x:target.x+dx,y:target.y+dy,uncertainty};
}

// v43 shadow: widen support, not tolerance. Require nearby bracketing
// rings in the target column plus at least two other columns, with
// leave-one-out agreement. No answer content participates.
export function v43WidePrediction(target,sites,fits,trace={}){
 const reject=k=>{trace[k]=(trace[k]??0)+1;return null;};
 const a=sites.filter(s=>s.key!==target.key&&s.observable===true&&shape(s,fits.get(s.key))&&dist(s,target)<=12*target.nominal).sort((a,b)=>dist(a,target)-dist(b,target));
 const same=a.filter(s=>s.slot===target.slot).slice(0,6),other=a.filter(s=>s.slot!==target.slot).slice(0,12),selected=[...same,...other];
 trace.anchorTotal=(trace.anchorTotal??0)+a.length;trace.sameColumn=(trace.sameColumn??0)+same.length;trace.otherColumn=(trace.otherColumn??0)+other.length;
 if(same.length<3)return reject('sameColumnInsufficient');if(other.length<4||new Set(other.map(s=>s.slot)).size<2)return reject('otherColumnInsufficient');
 if(!same.some(s=>s.y<target.y)||!same.some(s=>s.y>target.y))return reject('notBracketed');
 const offsets=selected.map(s=>({s,x:fits.get(s.key).region.x-s.x,y:fits.get(s.key).region.y-s.y}));
 const dx=median(offsets.map(o=>o.x)),dy=median(offsets.map(o=>o.y)),tol=.12*target.nominal;
 if(Math.hypot(dx,dy)>.4*target.nominal)return reject('shift');
 const inliers=offsets.filter(o=>Math.hypot(o.x-dx,o.y-dy)<=tol),held=inliers.filter(o=>o.s.slot===target.slot);
 trace.inliers=(trace.inliers??0)+inliers.length;
 if(inliers.length<.8*offsets.length)return reject('inlierFraction');if(held.length<3||!held.some(o=>o.s.y<target.y)||!held.some(o=>o.s.y>target.y))return reject('inlierBracket');if(new Set(inliers.filter(o=>o.s.slot!==target.slot).map(o=>o.s.slot)).size<2)return reject('inlierColumns');
 for(const h of inliers){const train=inliers.filter(o=>o!==h);if(Math.hypot(h.x-median(train.map(o=>o.x)),h.y-median(train.map(o=>o.y)))>tol)return reject('heldOut');}
 trace.qualified=(trace.qualified??0)+1;
 return {x:target.x+dx,y:target.y+dy,uncertainty:Math.max(.10*target.nominal,...inliers.map(o=>Math.hypot(o.x-dx,o.y-dy)))};
}


export function v45GridPrediction(target,sites,fits,trace={},edgeLimit=0){
 const reject=k=>{trace[k]=(trace[k]??0)+1;return null;};
 const n=target.nominal;if(!finite(n)||n<=0)return reject('invalid');
 const a=sites.filter(s=>s.key!==target.key&&s.observable===true&&shape(s,fits.get(s.key))&&dist(s,target)<=12*n).sort((x,y)=>dist(x,target)-dist(y,target));
 const same=a.filter(s=>s.slot===target.slot).slice(0,6),other=a.filter(s=>s.slot!==target.slot).slice(0,12);
 trace.anchors=(trace.anchors??0)+same.length+other.length;
 if(same.length<2||other.length<4||new Set(other.map(s=>s.slot)).size<2)return reject('support');
 const p=[...same,...other].map(s=>({x:(s.x-target.x)/n,y:(s.y-target.y)/n,u:(fits.get(s.key).region.x-s.x)/n,v:(fits.get(s.key).region.y-s.y)/n}));
 // A target must lie within the anchor hull (including a same-column
 // segment). Check triangles explicitly instead of allowing extrapolation.
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),origin={x:0,y:0};
 let inside=false;
 for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(let k=j+1;k<p.length;k++){
  const [a,b,c]=[p[i],p[j],p[k]],z=cross(a,b,c);if(Math.abs(z)<.1)continue;
  if([cross(a,b,origin),cross(b,c,origin),cross(c,a,origin)].every(v=>v/z>=-1e-8))inside=true;
 }
 let edgeDistance=0;
 if(!inside){
  if(!(edgeLimit>0))return reject('outsideHull');
  // Nearest point on the anchor hull: for an exterior query the minimum
  // over all anchor-pair segments equals the hull-boundary distance.
  edgeDistance=Infinity;
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
   const a=p[i],b=p[j],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(len<1e-8)continue;
   const z=Math.max(0,Math.min(1,-(a.x*dx+a.y*dy)/len));
   edgeDistance=Math.min(edgeDistance,Math.hypot(a.x+z*dx,a.y+z*dy));
  }
  if(!finite(edgeDistance)||edgeDistance>edgeLimit)return reject('edgeDistance');
  trace.edgeDistanceRatio=edgeDistance;
 }
 function fit(rows){
  const m=Array.from({length:3},()=>Array(5).fill(0));
  for(const q of rows){const f=[1,q.x,q.y];for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[i][j]+=f[i]*f[j];m[i][3]+=f[i]*q.u;m[i][4]+=f[i]*q.v;}}
  for(let k=0;k<3;k++){let best=k;for(let j=k+1;j<3;j++)if(Math.abs(m[j][k])>Math.abs(m[best][k]))best=j;[m[k],m[best]]=[m[best],m[k]];const d=m[k][k];if(Math.abs(d)<1e-6)return null;for(let j=k;j<5;j++)m[k][j]/=d;for(let i=0;i<3;i++)if(i!==k){const f=m[i][k];for(let j=k;j<5;j++)m[i][j]-=f*m[k][j];}}
  const u=m.map(r=>r[3]),v=m.map(r=>r[4]);if(![...u,...v].every(finite)||Math.hypot(u[1],u[2])>.06||Math.hypot(v[1],v[2])>.06||Math.hypot(u[0],v[0])>.4)return null;
  return {u,v,at:q=>[u[0]+u[1]*q.x+u[2]*q.y,v[0]+v[1]*q.x+v[2]*q.y]};
 }
 const f=fit(p);if(!f)return reject('model');
 let error=0,spread=0;
 for(const q of p){
  const h=fit(p.filter(v=>v!==q));if(!h)return reject('heldModel');
  const [u,v]=h.at(q),err=Math.hypot(u-q.u,v-q.v);if(err>.12)return reject('heldResidual');
  error=Math.max(error,err);spread=Math.max(spread,Math.hypot(h.u[0]-f.u[0],h.v[0]-f.v[0]));
 }
 if(spread>.10)return reject('unstable');
 // Keep same-column anchors as independent witnesses: if they bracket
 // target, compare their interpolated offset against the full 2D model.
 const sc=p.slice(0,same.length),lo=sc.filter(q=>q.y<0).sort((a,b)=>b.y-a.y)[0],hi=sc.filter(q=>q.y>0).sort((a,b)=>a.y-b.y)[0];
 if(lo&&hi){const z=-lo.y/(hi.y-lo.y);if(Math.hypot(lo.u+z*(hi.u-lo.u)-f.u[0],lo.v+z*(hi.v-lo.v)-f.v[0])>.12)return reject('columnConflict');}
 const uncertainty=Math.max(.10,error+spread);if(uncertainty>.18)return reject('uncertainty');
 trace.qualified=(trace.qualified??0)+1;
 return {x:target.x+n*f.u[0],y:target.y+n*f.v[0],uncertainty:n*uncertainty,...(edgeLimit>0?{edgeDistance}: {})};
}


 // One-pitch-scale bounded extension, not an unrestricted affine fit.
 // Require actual held-out edge controls from the same question at
 // comparable extrapolation distances. No target label or target pixels.
export function v46EdgePrediction(target,sites,fits,trace={}){
 const reject=k=>{trace[k]=(trace[k]??0)+1;return null;};
 const direct=v45GridPrediction(target,sites,fits,{});
 if(direct){trace.interpolated=(trace.interpolated??0)+1;return direct;}
 const n=target.nominal,limit=2.5,trial={};
 const p=v45GridPrediction(target,sites,fits,trial,limit);
 if(!p){for(const [k,v] of Object.entries(trial))if(k!=='qualified'&&k!=='edgeDistanceRatio')trace[k]=(trace[k]??0)+v;return reject('candidateRejected');}
 if(!(p.edgeDistance>0))return reject('notEdge');
 trace.edgeCandidates=(trace.edgeCandidates??0)+1;
 const pool=sites.filter(s=>s.key!==target.key&&s.observable===true&&shape(s,fits.get(s.key)));
 // Withhold the control itself and the actual target. Include all tested
 // comparable edge controls, not merely those that happen to pass.
 let tested=0,maxError=0,failed=0;const columns=new Set();
 for(const held of pool){
  const train=pool.filter(s=>s.key!==held.key),heldTrace={},h=v45GridPrediction(held,train,fits,heldTrace,limit);
  if(!(heldTrace.edgeDistanceRatio>=Math.max(.15,p.edgeDistance*.80)))continue;
  tested++;columns.add(held.slot);
  if(!h){failed++;continue;} // geometry-eligible failed model is a failed control
  const measured=fits.get(held.key).region,err=Math.hypot(h.x-measured.x,h.y-measured.y)/held.nominal;
  maxError=Math.max(maxError,err);if(!finite(err)||err>.12)failed++;
 }
 trace.edgeControls=(trace.edgeControls??0)+tested;trace.edgeControlColumns=(trace.edgeControlColumns??0)+columns.size;trace.edgeControlFailures=(trace.edgeControlFailures??0)+failed;
 if(tested<3||columns.size<2)return reject('edgeControlSupport');
 if(failed)return reject('edgeControlResidual');
 const uncertainty=Math.max(p.uncertainty,n*(.10+maxError));
 if(uncertainty>.18*n)return reject('edgeUncertainty');
 trace.edgeQualified=(trace.edgeQualified??0)+1;
 return {...p,uncertainty};
}


 // v47: peer coordinates are independently fitted printed rings, not
 // inferred from marks. Keep no raster in the bank.
export function collectV47Geometry(image,observation,geometry,page,{fitRing=refineKeyNrRing}={}){
 const gray=toGrayImage(image),records=[],summary={attempted:0,qualified:0,duplicate:0},seen=new Set();
 for(const i of observation.items??[])if(i.kind==='nr')for(const [j,g] of (i.slots??[]).entries())for(const c of g.choices??[]){
  const k=key(i.id,j,c.symbol),ref=geometry.byKey.get(k),p=c.evidence?.source,n=c.evidence?.sourceRadius;
  if(seen.has(k)){summary.duplicate++;continue;}seen.add(k);
  if(c.evidence?.choiceObservable!==true||!p||![p.x,p.y,n,ref?.ratio].every(finite)||n<2.5||ref.ratio<=0)continue;
  summary.attempted++;
  const s={key:k,itemId:i.id,slot:j,kind:'nr',symbol:c.symbol,page,x:p.x,y:p.y,nominal:n,radius:n*ref.ratio};
  const f=fitRing(gray,I,{x:p.x,y:p.y,radius:n,symbol:c.symbol});
  if(!shape(s,f)||!finite(f.shift)||f.shift>.30*n||dist(f.region,s)>.30*n)continue;
  records.push({...s,sourceX:s.x,sourceY:s.y,x:f.region.x,y:f.region.y});summary.qualified++;
 }
 return {page,width:image.width,height:image.height,records,summary,valid:summary.duplicate===0};
}
export function fitV47Transfer(pairs){
 if(pairs.length<6)return null;
 const mx=median(pairs.map(p=>p.from.x)),my=median(pairs.map(p=>p.from.y)),tx=median(pairs.map(p=>p.to.x)),ty=median(pairs.map(p=>p.to.y));
 const scale=Math.max(...pairs.map(p=>Math.hypot(p.from.x-mx,p.from.y-my)));
 if(!finite(scale)||scale<=0)return null;
 const m=Array.from({length:3},()=>Array(5).fill(0));
 for(const p of pairs){
  const f=[1,(p.from.x-mx)/scale,(p.from.y-my)/scale],u=(p.to.x-tx)/scale,v=(p.to.y-ty)/scale;
  for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[i][j]+=f[i]*f[j];m[i][3]+=f[i]*u;m[i][4]+=f[i]*v;}
 }
 for(let k=0;k<3;k++){
  let b=k;for(let j=k+1;j<3;j++)if(Math.abs(m[j][k])>Math.abs(m[b][k]))b=j;[m[k],m[b]]=[m[b],m[k]];
  const d=m[k][k];if(!finite(d)||Math.abs(d)<1e-6)return null;
  for(let j=k;j<5;j++)m[k][j]/=d;
  for(let i=0;i<3;i++)if(i!==k){const z=m[i][k];for(let j=k;j<5;j++)m[i][j]-=z*m[k][j];}
 }
 const u=m.map(r=>r[3]),v=m.map(r=>r[4]),sx=Math.hypot(u[1],v[1]),sy=Math.hypot(u[2],v[2]),det=u[1]*v[2]-u[2]*v[1];
 if(![...u,...v].every(finite)||sx<.90||sx>1.10||sy<.90||sy>1.10||det<=0||Math.abs(u[2])>.10||Math.abs(v[1])>.10)return null;
 return p=>({x:tx+scale*u[0]+u[1]*(p.x-mx)+u[2]*(p.y-my),y:ty+scale*v[0]+v[1]*(p.x-mx)+v[2]*(p.y-my)});
}
export function predictV47Peer(target,targetPage,donorPages,trace={}){
 const inc=(k,n=1)=>{trace[k]=(trace[k]??0)+n;};
 if(!targetPage?.valid||targetPage.page!==target.page||!finite(target.nominal)||target.nominal<=0){inc('invalidTarget');return null;}
 const known=targetPage.records.filter(s=>s.key!==target.key),qualified=[],seen=new Set();
 for(const donor of donorPages){
  if(!donor?.valid||donor.page===target.page||seen.has(donor.page)){inc('excludedDonor');continue;}seen.add(donor.page);
  const byKey=new Map(donor.records.map(s=>[s.key,s])),witness=byKey.get(target.key);
  if(!witness||witness.itemId!==target.itemId||witness.slot!==target.slot||witness.symbol!==target.symbol){inc('missingWitness');continue;}
  inc('donors');
  const pairs=known.map(to=>({to,from:byKey.get(to.key)})).filter(p=>p.from&&p.from.itemId===p.to.itemId&&p.from.slot===p.to.slot&&p.from.symbol===p.to.symbol);
  const same=pairs.filter(p=>p.to.itemId===target.itemId),column=same.filter(p=>p.to.slot===target.slot);
  if(pairs.length<12||same.length<6||column.length<2||new Set(same.map(p=>p.to.slot)).size<3||new Set(pairs.map(p=>p.to.itemId)).size<2){inc('supportRejected');continue;}
  const f=fitV47Transfer(pairs);if(!f||pairs.some(p=>dist(f(p.from),p.to)>.12*p.to.nominal)){inc('fitRejected');continue;}
  const edge=new Set();for(const slot of new Set(same.map(p=>p.to.slot))){
   const a=same.filter(p=>p.to.slot===slot).sort((a,b)=>a.from.y-b.from.y);edge.add(a[0]);edge.add(a.at(-1));
  }
  const checks=[...edge,...pairs.filter(p=>!edge.has(p)).filter((p,i)=>i%4===0)];
  let worst=0,spread=0,failed=0;const pred=f(witness);
  for(const held of checks){
   inc('heldTested');if(edge.has(held))inc('edgeHeldTested');
   const h=fitV47Transfer(pairs.filter(p=>p!==held));if(!h){failed++;continue;}
   const error=dist(h(held.from),held.to)/held.to.nominal,drift=dist(h(witness),pred)/target.nominal;
   if(!finite(error)||!finite(drift)||error>.12||drift>.08)failed++;
   worst=Math.max(worst,error);spread=Math.max(spread,drift);
  }
  inc('heldFailed',failed);
  if(failed||checks.length<8||edge.size<4){inc('heldRejected');continue;}
  if(dist(pred,target)>.45*target.nominal){inc('registrationRejected');continue;}
  qualified.push({...pred,error:worst,spread});inc('donorQualified');
 }
 if(qualified.length<3){inc('donorSupport');return null;}
 const x=median(qualified.map(p=>p.x)),y=median(qualified.map(p=>p.y)),disp=Math.max(...qualified.map(p=>dist(p,{x,y})/target.nominal));
 if(disp>.08){inc('donorDisagreement');return null;}
 const uncertainty=Math.max(.10,disp+Math.max(...qualified.map(p=>p.error+p.spread)));
 if(!finite(uncertainty)||uncertainty>.18){inc('uncertaintyRejected');return null;}
 inc('qualified');return {x,y,uncertainty:target.nominal*uncertainty};
}
export function validateV47Transfer(targetPage,donors,{predict=predictV47Peer}={}){
 const groups=new Map();for(const s of targetPage.records){const k=JSON.stringify([s.itemId,s.slot]),a=groups.get(k)??[];a.push(s);groups.set(k,a);}
 const held=[];for(const a of groups.values()){a.sort((x,y)=>x.y-y.y);if(a.length>=3)held.push(a[0],a.at(-1));}
 const out={trace:{},attempted:held.length,predicted:0,passed:0,failed:0,items:0,columns:0,maxError:null,qualified:false,qualifiedGroups:new Set()},items=new Set(),columns=new Set();
 for(const s of held){
  if(![s.sourceX,s.sourceY].every(finite)){out.trace.noSource=(out.trace.noSource??0)+1;continue;}
  const hidden={...targetPage,records:targetPage.records.filter(v=>v.key!==s.key)};
  const p=predict({...s,x:s.sourceX,y:s.sourceY},hidden,donors,out.trace);if(!p)continue;
  out.predicted++;const e=dist(p,s)/s.nominal;out.maxError=Math.max(out.maxError??0,e);
  if(e<=.12&&dist(p,s)<=p.uncertainty){out.passed++;items.add(s.itemId);columns.add(s.slot);out.qualifiedGroups.add(JSON.stringify([s.itemId,s.slot]));}else out.failed++;
 }
 out.items=items.size;out.columns=columns.size;
 out.qualified=out.attempted>=8&&out.predicted>=6&&out.predicted>=.5*out.attempted&&out.failed===0&&out.items>=2&&out.columns>=3;
 return out;
}

export function recoverV28Sites(image,observation,geometry,original,v27,page,{fitRing=refineKeyNrRing,predict=localPrediction,gridSteps=3,requireLocalFits=true}={}){
 const gray=toGrayImage(image),summary=Object.fromEntries(v28SiteFields.map(k=>[k,0])),sites=[];
 const base=new Map((v27?.observable??original).map(s=>[s.key,s])),rings=new Map(base),envelopes=[],predictionTrace={};
 for(const i of observation.items)for(const [j,g] of (i.kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const k=key(i.id,j,c.symbol),ref=geometry.byKey.get(k),p=c.evidence?.source,n=c.evidence?.sourceRadius;
  if(!p||![p.x,p.y,n].every(finite)||n<2.5)continue;
  sites.push({key:k,itemId:i.id,slot:j,kind:i.kind,symbol:c.symbol,page,x:p.x,y:p.y,nominal:n,radius:n*(ref?.ratio??1),ref,observable:c.evidence?.choiceObservable});
 }
 function measure(s,q){
  const c={...s,x:q.x,y:q.y},cap=boundedAperture(c,sites),used=s.ref?.cap;
  if(!finite(used)||!finite(cap)||cap+1e-8<used-.035||sites.some(n=>n.key!==s.key&&dist(n,c)<Math.max(2*used*c.radius,used*c.radius+1.08*n.radius))){summary.overlapRejected++;return null;}
  const m=integrateApertures(gray,c,sites,used);if(!m){summary.measurementRejected++;return null;}
  return {key:s.key,itemId:s.itemId,slot:s.slot,kind:s.kind,symbol:s.symbol,page,low:null,ocrMatch:false,measure:m};
 }
 for(const i of observation.items.filter(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
  summary.items++;
  const ss=sites.filter(s=>s.itemId===i.id&&s.kind==='nr'),expected=i.slots?.flatMap(g=>g.choices)??[];
  if(ss.length!==expected.length||ss.some(s=>typeof s.observable!=='boolean'||!finite(s.ref?.ratio)||!finite(s.ref?.cap)))continue;
  const missing=ss.filter(s=>!s.observable&&!base.get(s.key)?.measure);
  // Only single missing competitor; no simultaneous extrapolation.
  if(missing.length!==1||ss.some(s=>s.observable&&!base.get(s.key)?.measure))continue;
  const s=missing[0];summary.targets++;
  const fits=requireLocalFits?new Map(ss.filter(s=>s.observable).map(s=>[s.key,fitRing(gray,I,{x:s.x,y:s.y,radius:s.nominal,symbol:s.symbol})])):new Map();
  const pred=predict(s,ss,fits,predictionTrace);if(!pred){summary.gridRejected++;continue;}summary.gridQualified++;
  const f=fitRing(gray,I,{x:pred.x,y:pred.y,radius:s.nominal,symbol:s.symbol});
  if(shape(s,f)&&finite(f.shift)&&f.shift<=.18*s.nominal&&dist(f.region,s)<=.45*s.nominal){
   summary.ringQualified++;const m=measure(s,f.region);if(m){rings.set(s.key,m);summary.ringMeasured++;}
  }else summary.ringRejected++;
  // Sample a bounded neighbourhood, not a mathematical continuous bound.
  // Keep individual measurements for later independent same-position
  // witness checks. No image or coordinate is retained.
  const steps=gridSteps===5?[-1,-.5,0,.5,1]:[-1,0,1],samples=[];for(const x of steps)for(const y of steps){
   const m=measure(s,{x:pred.x+x*pred.uncertainty,y:pred.y+y*pred.uncertainty});if(m)samples.push(m);
  }
  if(samples.length===steps.length**2){envelopes.push({key:s.key,samples});summary.envelopeSampled++;}else summary.envelopeRejected++;
 }
 return {rings:[...rings.values()],base:[...base.values()],envelopes,summary,predictionTrace};
}
export function negativeEnvelope(samples,bank,geometry){
 if(samples.length!==9||new Set(samples.map(s=>s.key)).size!==1)return null;
 const rows=samples.map(s=>({s,d:hierarchicalDelta(s,bank.filter(w=>w.kind===s.kind&&w.symbol===s.symbol),engine,geometry)}));
 if(rows.some(({d})=>d?.source!=='same-position'||d.witnesses<3||!finite(d.signal)||!finite(d.spread)||d.spread<0||d.signal+d.spread/2>.105))return null;
 return rows.sort((a,b)=>(b.d.signal+b.d.spread/2)-(a.d.signal+a.d.spread/2))[0].s;
}

 // The 25-point envelope is a discrete robustness test, not a continuous
 // guarantee. All sampled centres must support the same ink state using
 // independent, same-position, other-page witnesses. No OCR participates.
export function qualifyV46Envelope(samples,bank,geometry,delta=hierarchicalDelta){
 if(samples.length!==25||new Set(samples.map(s=>s.key)).size!==1||new Set(samples.map(s=>s.page)).size!==1)return null;
 const rows=samples.map(s=>({s,d:delta(s,bank.filter(w=>w.page!==s.page&&w.kind===s.kind&&w.symbol===s.symbol),engine,geometry)}));
 if(rows.some(({d})=>d?.source!=='same-position'||d.witnesses<3||!finite(d.signal)||!finite(d.spread)||d.spread<0))return null;
 const low=rows.every(({d})=>d.signal+d.spread/2<=.105),high=rows.every(({d})=>d.signal-d.spread/2>=.265);
 if(!low&&!high)return null;
 rows.sort((a,b)=>low?(b.d.signal+b.d.spread/2)-(a.d.signal+a.d.spread/2):(a.d.signal-a.d.spread/2)-(b.d.signal-b.d.spread/2));
 return {measurement:rows[0].s,state:low?'unfilled':'filled'};
}

export function weakV28(i,t){
 const prior=i.nrStudentAudit?.v27Integrated,legacy=i.nrStudentAudit?.operational??i,fixed=i.nrStudentAudit?.v25FixedCandidate;
 const valid=r=>r?.review===false&&r.status==='single'&&typeof r.rawText==='string'&&r.rawText.length===4&&normalizeAnswer(t,r.rawText).status==='valid';
 if(prior?.review!==true||i.v27Integration?.reason!=='insufficient-corroboration'||!valid(legacy)||!valid(fixed)||legacy.rawText!==fixed.rawText||i.recognitionTrace?.unobservable===true||i.slots?.length!==4||!i.slots.every((g,j)=>g.choices?.length===t.slots[j].length&&t.slots[j].every(sym=>g.choices.some(c=>c.symbol===sym&&c.evidence?.choiceObservable===true))))return null;
 const a=i.bubbleAudit?.find(e=>e.engine==='v24-adaptive-.18'),answer=legacy.rawText;if(a?.status!=='ambiguous'||a.groups?.length!==4)return null;
 let weak=0;
 for(let j=0;j<4;j++){
  const g=a.groups[j],want=answer[j],cs=g.choices;
  if(cs?.length!==t.slots[j].length||new Set(cs.map(c=>c.symbol)).size!==cs.length||!t.slots[j].every(sym=>cs.some(c=>c.symbol===sym&&finite(c.signal)&&finite(c.aperture?.spread)&&c.aperture.spread>=0)))return null;
  const ranked=cs.slice().sort((a,b)=>b.signal-a.signal),h=ranked[0];
  if(want===' '){if(g.status!=='blank')return null;continue;}
  if(h.symbol!==want)return null;if(g.status==='single')continue;
  if(g.status!=='ambiguous'||h.signal<.13||h.signal>=.18)return null;
  const lo=h.signal-h.aperture.spread/2,hi=Math.max(0,...ranked.slice(1).map(c=>c.signal+c.aperture.spread/2));
  if(lo<.105||hi>.05||lo-hi<.08)return null;weak++;
 }
 if(weak!==1)return null;
 for(const [reader,candidate] of [['fixed-key','fixed'],['local-key','local'],['local-peer','peer']]){
  const q=thresholdCorroboration(i.bubbleAudit.find(e=>e.engine==='v24-python-'+reader),i.bubbleAudit.find(e=>e.engine==='v25-'+candidate+'-candidate'),t,answer);
  if(!q)return null;
 }
 return {status:'single',rawText:answer,review:false};
}
export function attachV28Students(observation,template,measurements,bank,geometry,recovery,{envelopeQualifier=negativeEnvelope}={}){
 const byId=new Map(template.items.map(t=>[t.id,t])),added=new Map(),summary={envelopes:0,envelopeQualified:0,weakRecovered:0};
 const envelope=new Map((recovery?.base??measurements).map(s=>[s.key,s]));
 for(const e of recovery?.envelopes??[]){summary.envelopes++;const s=envelopeQualifier(e.samples,bank,geometry);if(s){envelope.set(s.key,s);summary.envelopeQualified++;}}
 for(const [name,reader,src] of [['v28LastRing','v28-last-ring',recovery?.rings],['v28LastEnvelope','v28-last-envelope',[...envelope.values()]]]){
  const has=src?.some(s=>s.measure&&!measurements.find(m=>m.key===s.key)?.measure);
  const o=has?attachV24Variance(observation,measurements,bank,geometry,src).observation:observation;
  for(const i of o.items.filter(i=>i.kind==='nr')){
   const r=i.nrStudentAudit?.v24GeometryAdaptive18,e=[...(i.bubbleAudit??[])].reverse().find(a=>a.engine==='v24-geometry-adaptive-.18');if(!r||!e)continue;
   const v=added.get(i.id)??{readings:{},audits:[]};v.readings[name]=r;v.audits.push({...e,engine:reader,selected:false,shadow:true});added.set(i.id,v);
  }
 }
 const items=observation.items.map(i=>{
  if(i.kind!=='nr')return i;
  const v=added.get(i.id)??{readings:{},audits:[]},t=byId.get(i.id),w=t?weakV28(i,t):null,prior=i.nrStudentAudit?.v27Integrated;
  if(prior){const r=w??prior;summary.weakRecovered+=Number(!!w);v.readings.v28WeakCorroboration=r;
   const e=i.bubbleAudit?.find(e=>e.engine===(w?'v25-fixed-candidate':'v27-integrated'));
   v.audits.push(e?{...e,engine:'v28-weak-corroboration',selected:false,shadow:true}:{...captureReading('v28-weak-corroboration',r,i.slots??[],false),shadow:true});}
  return {...i,nrStudentAudit:{...i.nrStudentAudit,...v.readings},bubbleAudit:[...(i.bubbleAudit??[]),...v.audits]};
 });
 return {observation:{...observation,items},summary};
}

export function attachV43Geometry(observation,template,measurements,bank,geometry,recovery,version=43){
 const qualifier=[46,47].includes(version)?(s,b,g)=>qualifyV46Envelope(s,b,g)?.measurement??null:negativeEnvelope;
 const shadow=recovery?attachV28Students(observation,template,measurements,bank,geometry,recovery,{envelopeQualifier:qualifier}):null,byId=new Map((shadow?.observation?.items??[]).map(i=>[i.id,i]));
 const items=observation.items.map(i=>{
  if(i.kind!=='nr')return i;const q=byId.get(i.id);
  const names={['v'+version+'GeometryRing']:'v28LastRing',['v'+version+'GeometryEnvelope']:'v28LastEnvelope'},added={},audits=[];
  const newMeasurement=s=>s?.itemId===i.id&&s.measure&&!recovery?.base?.some(b=>b.key===s.key&&b.measure);
  const ringRecovered=(recovery?.rings??[]).some(newMeasurement),envelopeRecovered=(recovery?.envelopes??[]).some(e=>e.samples?.some(newMeasurement)&&!!qualifier(e.samples,bank,geometry));
  const state=[46,47].includes(version)?(recovery?.envelopes??[]).filter(e=>e.samples?.some(newMeasurement)).map(e=>({sample:e.samples[0],state:qualifyV46Envelope(e.samples,bank,geometry)?.state??null})).find(e=>e.state):null;
  for(const [a,b] of Object.entries(names)){
   const candidate=q?.nrStudentAudit?.[b]??i.nrStudentAudit?.[b]??i.nrStudentAudit?.v27Integrated;
   if(candidate)added[a]=candidate;
   const label=b==='v28LastRing'?'v28-last-ring':'v28-last-envelope',e=(q??i).bubbleAudit?.findLast(v=>v.engine===label);
   if(e)audits.push({...e,engine:'v'+version+(b==='v28LastRing'?'-geometry-ring':'-geometry-envelope'),selected:false,shadow:true,...([45,46,47].includes(version)?{newGeometryMeasurement:b==='v28LastRing'?ringRecovered:envelopeRecovered}:{}),...([46,47].includes(version)&&b==='v28LastEnvelope'&&state?{envelopeState:state.state,envelopeSlot:state.sample.slot,envelopeSymbol:state.sample.symbol}:{})});
  }
  return {...i,nrStudentAudit:{...i.nrStudentAudit,...added},bubbleAudit:[...(i.bubbleAudit??[]),...audits]};
 });
 return {...observation,items};
}
