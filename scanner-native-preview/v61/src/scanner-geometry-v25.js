// v25 geometry diagnostics and two shadow-only acquisition ablations.
// No operational geometry or earlier witness bank is rewritten.
import {toGrayImage} from './omr-image.js';
import {refineKeyNrRing} from './marks-d9jk2.js';
import {boundedAperture,integrateApertures} from './scanner-aperture-shadow-v20.js';
import {qualifyLocalRing} from './scanner-acquisition-v22.js';
import {attachV24Variance} from './scanner-variance-v24.js';
const finite=Number.isFinite,I=[1,0,0,0,1,0,0,0,1],key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.slice().sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length%2?b[j]:(b[j-1]+b[j])/2;};
export const geometryFields=['items','expected','missingSource','missingReference','missingObservability','originallyUnobservable','fitAttempted','fitQualified','unobservableQualified','fitNoRegion','fitSourceRadius','fitOuterEdge','fitAmbiguousEdge','fitOther','fitShift','fitRadius','fitRms','fitNonfinite','strictSlots','strictSites','gridSlots','gridSites','gridInferredSites','gridAnchorRejected','overlapRejected','integrationRejected'];
export function fitDisposition(s,f){
 if(!f?.region)return ['source-radius','outer-edge','ambiguous-edge'].includes(f?.reason)?f.reason:'other';
 if(![f.region.x,f.region.y,f.outerRadius,f.shift,f.edgeRms].every(finite))return 'nonfinite';
 if(f.shift>.18*s.nominal)return 'shift';
 if(Math.abs(f.outerRadius/s.radius-1)>.12)return 'radius';
 if(f.edgeRms>.09)return 'rms';
 return qualifyLocalRing(s,f)?'qualified':'other';
}
// Only independently corroborated, near-centred anchors support a bounded
// grid inference. A site must be local to two distinct anchors in its slot.
// No mark strength or answer content is used to select geometry.
export function supportsGridSlot(ss,verified){
 const anchors=ss.filter(s=>verified.has(s.key));
 if(anchors.length<Math.max(3,Math.ceil(.60*ss.length)))return false;
 const offsets=anchors.map(s=>({s,dx:(verified.get(s.key).region.x-s.x)/s.nominal,dy:(verified.get(s.key).region.y-s.y)/s.nominal}));
 const dx=median(offsets.map(o=>o.dx)),dy=median(offsets.map(o=>o.dy));
 if(Math.hypot(dx,dy)>.12||offsets.some(o=>Math.hypot(o.dx-dx,o.dy-dy)>.12))return false;
 return ss.filter(s=>!s.observable&&!verified.has(s.key)).every(s=>{
  const d=anchors.map(a=>Math.hypot(a.x-s.x,a.y-s.y)/s.nominal).sort((a,b)=>a-b);
  return d[0]<=3.5&&d[1]<=7;
 });
}
export function recoverV25Geometry(image,observation,geometry,original,page,{fitRing=refineKeyNrRing}={}){
 const gray=toGrayImage(image),sites=[],summary=Object.fromEntries(geometryFields.map(k=>[k,0]));
 for(const i of observation.items)for(const [j,g] of (i.kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const k=key(i.id,j,c.symbol),b=geometry.byKey.get(k),p=c.evidence?.source,n=c.evidence?.sourceRadius;
  if(!p||![p.x,p.y,n].every(finite)||n<2.5)continue;
  sites.push({key:k,itemId:i.id,slot:j,kind:i.kind,symbol:c.symbol,page,x:p.x,y:p.y,nominal:n,radius:n*(b?.ratio??1),ref:b,observable:c.evidence?.choiceObservable});
 }
 const strict=new Map(original.map(s=>[s.key,s])),grid=new Map(strict);
 const reasons={'source-radius':'fitSourceRadius','outer-edge':'fitOuterEdge','ambiguous-edge':'fitAmbiguousEdge',other:'fitOther',shift:'fitShift',radius:'fitRadius',rms:'fitRms',nonfinite:'fitNonfinite'};
 for(const item of observation.items.filter(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
  summary.items++;const expected=(item.slots??[]).flatMap((g,j)=>g.choices.map(c=>key(item.id,j,c.symbol))),ss=sites.filter(s=>s.itemId===item.id&&s.kind==='nr');
  summary.expected+=expected.length;
  if(item.slots?.length!==4||new Set(expected).size!==expected.length||ss.length!==expected.length){summary.missingSource+=expected.length;continue;}
  if(ss.some(s=>!finite(s.ref?.ratio)||!finite(s.ref?.cap))){summary.missingReference+=expected.length;continue;}
  if(ss.some(s=>typeof s.observable!=='boolean')||!ss.some(s=>!s.observable)){summary.missingObservability+=expected.length;continue;}
  const verified=new Map();
  for(const s of ss){
   summary.fitAttempted++;summary.originallyUnobservable+=Number(!s.observable);
   const f=fitRing(gray,I,{x:s.x,y:s.y,radius:s.nominal,symbol:s.symbol}),why=fitDisposition(s,f);
   if(why==='qualified'){verified.set(s.key,f);summary.fitQualified++;summary.unobservableQualified+=Number(!s.observable);}
   else{summary[reasons[why]??'fitOther']++;summary.fitNoRegion+=Number(!f?.region);}
  }
  for(let j=0;j<4;j++){
   const group=ss.filter(s=>s.slot===j),anchors=group.filter(s=>verified.has(s.key));
   const strictOK=anchors.length>=2&&group.every(s=>s.observable||verified.has(s.key));
   const gridOK=strictOK||supportsGridSlot(group,verified);
   if(!gridOK){summary.gridAnchorRejected++;continue;}
   const records=[];
   for(const s of group){
    const cap=boundedAperture(s,sites),used=s.ref.cap;
    if(!finite(cap)||cap+1e-8<used-.035||sites.some(n=>n!==s&&Math.hypot(n.x-s.x,n.y-s.y)<Math.max(2*used*s.radius,used*s.radius+1.08*n.radius))){summary.overlapRejected++;continue;}
    const measure=integrateApertures(gray,s,sites,used);if(!measure){summary.integrationRejected++;continue;}
    const p=strict.get(s.key);
    records.push({key:s.key,itemId:s.itemId,slot:s.slot,kind:s.kind,symbol:s.symbol,page,low:p?.low??null,ocrMatch:p?.ocrMatch??false,measure});
   }
   if(records.length!==group.length)continue;
   summary.gridSlots++;summary.gridSites+=records.length;
   summary.gridInferredSites+=group.filter(s=>!s.observable&&!verified.has(s.key)).length;
   for(const r of records)if(!grid.get(r.key)?.measure)grid.set(r.key,r);
   if(strictOK){summary.strictSlots++;summary.strictSites+=records.length;for(const r of records)if(!strict.get(r.key)?.measure)strict.set(r.key,r);}
  }
 }
 return {strict:[...strict.values()],grid:[...grid.values()],summary};
}
export const v25GeometryNames=Object.freeze(['v25StrictGeometry','v25GridGeometry']);
export function attachV25Geometry(observation,measurements,bank,geometry,recovery){
 const specs=[['v25StrictGeometry','v25-strict-geometry','strict'],['v25GridGeometry','v25-grid-geometry','grid']],summary={},added=new Map();
 for(const [k,n,mode] of specs){
  const recovered=recovery?.[mode]??measurements,hasNew=recovered.filter(s=>s.measure).length>measurements.filter(s=>s.measure).length;
  const src=hasNew?attachV24Variance(observation,measurements,bank,geometry,recovered).observation:observation;
  const a=summary[k]={items:0,review:0,operationalConflict:0};
  for(const i of src.items.filter(i=>i.kind==='nr')){
   const reading=i.nrStudentAudit?.v24GeometryAdaptive18,e=[...(i.bubbleAudit??[])].reverse().find(a=>a.engine==='v24-geometry-adaptive-.18');
   if(!reading||!e)continue;
   a.items++;a.review+=Number(reading.review);a.operationalConflict+=Number(!reading.review&&!i.review&&reading.rawText!==i.rawText);
   const v=added.get(i.id)??{readings:{},audits:[]};v.readings[k]=reading;v.audits.push({...e,engine:n,selected:false,shadow:true});added.set(i.id,v);
  }
 }
 return {observation:{...observation,items:observation.items.map(i=>{const v=added.get(i.id);return v?{...i,nrStudentAudit:{...i.nrStudentAudit,...v.readings},bubbleAudit:[...(i.bubbleAudit??[]),...v.audits]}:i;})},summary};
}
