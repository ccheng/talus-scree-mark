// Independent shadow acquisition: never changes registration, grading, or witness bank.
import {toGrayImage} from './omr-image.js';
import {refineKeyNrRing} from './marks-d9jk2.js';
import {boundedAperture,integrateApertures} from './scanner-aperture-shadow-v20.js';
const I=[1,0,0,0,1,0,0,0,1],finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]);
export function qualifyLocalRing(site,fit){
 if(!fit?.region||![fit.region.x,fit.region.y,fit.outerRadius,fit.shift,fit.edgeRms].every(finite))return false;
 return fit.shift<=.18*site.nominal&&Math.abs(fit.outerRadius/site.radius-1)<=.12&&fit.edgeRms<=.09;
}
export function recoverV22Acquisition(image,observation,geometry,original,page,{fitRing=refineKeyNrRing}={}){
 const gray=toGrayImage(image),sites=[],summary={items:0,qualifiedItems:0,expected:0,recovered:0,missingSource:0,missingReference:0,missingObservability:0,ringRejected:0,anchorRejected:0,overlapRejected:0,integrationRejected:0};
 for(const item of observation.items)for(const [j,g] of (item.kind==='mc'?[item]:item.slots??[]).entries())for(const c of g.choices??[]){
  const k=key(item.id,j,c.symbol),b=geometry.byKey.get(k),p=c.evidence?.source,n=c.evidence?.sourceRadius;
  if(!p||![p.x,p.y,n].every(finite)||n<2.5)continue;
  sites.push({key:k,itemId:item.id,slot:j,kind:item.kind,symbol:c.symbol,page,x:p.x,y:p.y,nominal:n,radius:n*(b?.ratio??1),ref:b,observable:c.evidence.observable});
 }
 const out=new Map(original.map(s=>[s.key,s]));
 for(const item of observation.items.filter(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable===true)){
  summary.items++;
  const slots=item.slots??[],expected=slots.flatMap((g,j)=>(g.choices??[]).map(c=>key(item.id,j,c.symbol))),ss=sites.filter(s=>s.itemId===item.id&&s.kind==='nr');
  summary.expected+=expected.length;
  if(slots.length!==4||ss.length!==expected.length||new Set(expected).size!==expected.length){summary.missingSource+=expected.length;continue;}
  if(ss.some(s=>!finite(s.ref?.ratio)||!finite(s.ref?.cap))){summary.missingReference+=expected.length;continue;}
  if(ss.some(s=>typeof s.observable!=='boolean')||!ss.some(s=>s.observable===false)){summary.missingObservability+=expected.length;continue;}
  // Require at least two independently fitted ring anchors per slot, plus
  // a valid ring on every site the original geometry reader rejected.
  const verified=new Map();
  for(const s of ss){
   const f=fitRing(gray,I,{x:s.x,y:s.y,radius:s.nominal,symbol:s.symbol});
   if(qualifyLocalRing(s,f))verified.set(s.key,f);
  }
  if(ss.some(s=>!s.observable&&!verified.has(s.key))){summary.ringRejected+=expected.length;continue;}
  if(slots.some((_,j)=>ss.filter(s=>s.slot===j&&verified.has(s.key)).length<2)){summary.anchorRejected+=expected.length;continue;}
  // Keep the registered pose and reference radius fixed. Independent rings
  // corroborate that pose rather than selecting a darker nearby sample.
  const recovered=[];
  for(const s of ss){
   const cap=boundedAperture(s,sites),used=s.ref.cap;
   if(!finite(cap)||cap+1e-8<used-.035||sites.some(n=>n!==s&&Math.hypot(n.x-s.x,n.y-s.y)<Math.max(2*used*s.radius,used*s.radius+1.08*n.radius))){summary.overlapRejected++;continue;}
   const measure=integrateApertures(gray,s,sites,used);
   if(!measure){summary.integrationRejected++;continue;}
   const prior=out.get(s.key);
   recovered.push({key:s.key,itemId:s.itemId,slot:s.slot,kind:s.kind,symbol:s.symbol,page,low:prior?.low??null,ocrMatch:prior?.ocrMatch??false,measure});
  }
  if(recovered.length!==expected.length)continue;
  summary.qualifiedItems++;summary.recovered+=recovered.length;
  for(const s of recovered)if(!out.get(s.key)?.measure)out.set(s.key,s);
 }
 return {measurements:[...out.values()],summary};
}
