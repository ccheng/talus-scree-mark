// Independent, non-operational acquisition ablations. All decisions retain
// the unchanged registration gate, reference aperture and witness bank.
import {toGrayImage} from './omr-image.js';
import {refineKeyNrRing} from './marks-d9jk2.js';
import {boundedAperture,integrateApertures} from './scanner-aperture-shadow-v20.js';
import {attachV24Variance} from './scanner-variance-v24.js';
const finite=Number.isFinite,I=[1,0,0,0,1,0,0,0,1],key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
export const v27GeometryFields=['items','sites','missingGeometry','observableSites','unobservableSites','shapeFits','shapeRejected','offsetCandidates','heldSlots','heldRejected','translationQualified','observableRecovered','translatedRecovered','unobservableRecovered','overlapRejected','integrationRejected'];
function shape(s,f){
 return !!f?.region&&[f.region.x,f.region.y,f.outerRadius,f.edgeRms,s.radius,s.nominal].every(finite)&&Math.abs(f.outerRadius/s.radius-1)<=.12&&f.edgeRms<=.09;
}
export function heldSlotTranslation(sites,fits,slot){
 const eligible=sites.filter(s=>s.observable===true&&shape(s,fits.get(s.key)));
 const training=eligible.filter(s=>s.slot!==slot),held=eligible.filter(s=>s.slot===slot);
 if(training.length<8||new Set(training.map(s=>s.slot)).size<2||held.length<3)return null;
 const offsets=training.map(s=>({x:fits.get(s.key).region.x-s.x,y:fits.get(s.key).region.y-s.y,s}));
 const dx=median(offsets.map(o=>o.x)),dy=median(offsets.map(o=>o.y)),r=median(training.map(s=>s.nominal));
 if(![dx,dy,r].every(finite)||Math.hypot(dx,dy)<.12*r||Math.hypot(dx,dy)>.36*r)return null;
 const matches=s=>Math.hypot(fits.get(s.key).region.x-s.x-dx,fits.get(s.key).region.y-s.y-dy)<=.12*s.nominal;
 const inliers=training.filter(matches),heldInliers=held.filter(matches);
 if(inliers.length<.75*training.length||new Set(inliers.map(s=>s.slot)).size<2||heldInliers.length<.75*held.length||heldInliers.length<Math.ceil(.5*sites.filter(s=>s.slot===slot&&s.observable).length))return null;
 return {dx,dy,training:training.length,inliers:inliers.length,held:held.length,heldInliers:heldInliers.length};
}
export function recoverV27Geometry(image,observation,geometry,original,page,{fitRing=refineKeyNrRing}={}){
 const gray=toGrayImage(image),sites=[],summary=Object.fromEntries(v27GeometryFields.map(k=>[k,0]));
 const old=new Map(original.map(s=>[s.key,s])),observable=new Map(old),translated=new Map(old);
 for(const i of observation.items)for(const [j,g] of (i.kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const k=key(i.id,j,c.symbol),b=geometry.byKey.get(k),p=c.evidence?.source,n=c.evidence?.sourceRadius;
  if(!p||![p.x,p.y,n].every(finite)||n<2.5)continue;
  sites.push({key:k,itemId:i.id,slot:j,kind:i.kind,symbol:c.symbol,page,x:p.x,y:p.y,nominal:n,radius:n*(b?.ratio??1),ref:b,observable:c.evidence?.choiceObservable});
 }
 function sample(s,neighbors){
  const cap=boundedAperture(s,neighbors),used=s.ref.cap;
  if(!finite(cap)||cap+1e-8<used-.035||neighbors.some(n=>n.key!==s.key&&Math.hypot(n.x-s.x,n.y-s.y)<Math.max(2*used*s.radius,used*s.radius+1.08*n.radius))){summary.overlapRejected++;return null;}
  const measure=integrateApertures(gray,s,neighbors,used);
  if(!measure){summary.integrationRejected++;return null;}
  return {key:s.key,itemId:s.itemId,slot:s.slot,kind:s.kind,symbol:s.symbol,page,low:old.get(s.key)?.low??null,ocrMatch:old.get(s.key)?.ocrMatch??false,measure};
 }
 for(const item of observation.items.filter(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
  summary.items++;const expected=(item.slots??[]).flatMap((g,j)=>g.choices.map(c=>key(item.id,j,c.symbol))),ss=sites.filter(s=>s.kind==='nr'&&s.itemId===item.id);
  summary.sites+=expected.length;
  if(item.slots?.length!==4||new Set(expected).size!==expected.length||ss.length!==expected.length||ss.some(s=>!finite(s.ref?.ratio)||!finite(s.ref?.cap)||typeof s.observable!=='boolean')){summary.missingGeometry+=expected.length;continue;}
  const fits=new Map();
  for(const s of ss){
   summary[s.observable?'observableSites':'unobservableSites']++;
   const f=fitRing(gray,I,{x:s.x,y:s.y,radius:s.nominal,symbol:s.symbol});fits.set(s.key,f);
   if(shape(s,f)){summary.shapeFits++;if(s.observable)summary.offsetCandidates++;}else summary.shapeRejected++;
   // Per-site observation already verified by BOTH original poses. Do not
   // use the failed item as a calibration witness or accept its unknown site.
   if(s.observable&&!old.get(s.key)?.measure){const r=sample(s,sites);if(r){observable.set(s.key,r);translated.set(s.key,r);summary.observableRecovered++;}}
  }
  for(let j=0;j<4;j++){
   summary.heldSlots++;
   const fit=heldSlotTranslation(ss,fits,j);if(!fit){summary.heldRejected++;continue;}summary.translationQualified++;
   const group=ss.filter(s=>s.slot===j),shifted=group.map(s=>({...s,x:s.x+fit.dx,y:s.y+fit.dy}));
   const neighbors=[...sites.filter(s=>!group.some(g=>g.key===s.key)),...shifted];
   for(const s of shifted){
    if(old.get(s.key)?.measure)continue;
    if(!s.observable){
     // A previously unobservable choice must pass its own independent
     // near-centred outline test at the predicted position.
     const f=fitRing(gray,I,{x:s.x,y:s.y,radius:s.nominal,symbol:s.symbol});
     if(!shape(s,f)||!finite(f.shift)||f.shift>.18*s.nominal)continue;
    }
    const r=sample(s,neighbors);if(!r)continue;
    translated.set(s.key,r);summary.translatedRecovered++;summary.unobservableRecovered+=Number(!s.observable);
   }
  }
 }
 return {observable:[...observable.values()],translated:[...translated.values()],summary};
}
export const v27GeometryNames=['v27ObservableGeometry','v27TranslatedGeometry'];
export function attachV27Geometry(observation,measurements,bank,geometry,recovery){
 const added=new Map(),summary={};
 for(const [name,engine,mode] of [['v27ObservableGeometry','v27-observable-geometry','observable'],['v27TranslatedGeometry','v27-translated-geometry','translated']]){
  const recovered=recovery?.[mode]??measurements,hasNew=recovered.some(s=>s.measure&&!measurements.find(m=>m.key===s.key)?.measure);
  const src=hasNew?attachV24Variance(observation,measurements,bank,geometry,recovered).observation:observation;
  const a=summary[name]={items:0,review:0};
  for(const i of src.items.filter(i=>i.kind==='nr')){
   const r=i.nrStudentAudit?.v24GeometryAdaptive18,e=[...(i.bubbleAudit??[])].reverse().find(a=>a.engine==='v24-geometry-adaptive-.18');
   if(!r||!e)continue;a.items++;a.review+=Number(r.review);
   const v=added.get(i.id)??{readings:{},audits:[]};v.readings[name]=r;v.audits.push({...e,engine,selected:false,shadow:true});added.set(i.id,v);
  }
 }
 return {observation:{...observation,items:observation.items.map(i=>{const v=added.get(i.id);return v?{...i,nrStudentAudit:{...i.nrStudentAudit,...v.readings},bubbleAudit:[...(i.bubbleAudit??[]),...v.audits]}:i;})},summary};
}
