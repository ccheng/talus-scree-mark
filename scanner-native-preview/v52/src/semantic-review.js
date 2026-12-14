// A semantic proposal is never ordinary mapping until admitted by the evidence guard.
// The compact blocked record deliberately keeps printed alternatives and page-space sites.
import {guardedMapping} from './psa-nr/semantic-corrective.js';
import {mapSemanticGrid} from './semantic-nr-mapping.js';
import {mapStructuralOutput,mapStructuralDraft} from './psa-nr/structural-recovery.js';
import {validateAlbertaMapping} from './alberta-nr-grid.js';
import {intersects,validBounds} from './profile-authoring.js';
export function resolveSemanticOutput(output,region,scale=3){
 if(output?.status==='structural-review')return mapStructuralOutput(output,region,scale,validateAlbertaMapping);
 const mapped=guardedMapping(output,region,(g,r)=>mapSemanticGrid(g,r,scale));
 if(mapped)return {...mapped,numberSuggestion:output.numberSuggestion?.status==='suggested'?output.numberSuggestion.number:null};
 if(!['blocked-symbols','blocked-uncertain','blocked-geometry'].includes(output?.status))return null;
 const sites=(output.semantic?.sites??[]).filter(s=>['contradictory','uncertain'].includes(s.state)).map(s=>({index:s.index,row:s.row,column:s.column,expected:s.expected,state:s.state,x:region.x+s.center[0]/scale,y:region.y+s.center[1]/scale,observations:s.observations.map(o=>({hog:o.hog,cnn:o.cnn,hogMargin:o.hogMargin,ringContamination:o.ringContamination}))}));
 const centers=output.grid?.centers;
 const finite=Array.isArray(centers)&&centers.length===40&&centers.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
 let bounds={...region};if(finite){const p=Math.min(...output.grid.pitch)/scale,xx=centers.map(q=>region.x+q[0]/scale),yy=centers.map(q=>region.y+q[1]/scale);const x=Math.max(region.x,Math.min(...xx)-p*.5),y=Math.max(region.y,Math.min(...yy)-p*1.5),right=Math.min(region.x+region.width,Math.max(...xx)+p*.5),bottom=Math.min(region.y+region.height,Math.max(...yy)+p*.5);if(validBounds({x,y,width:right-x,height:bottom-y}))bounds={x,y,width:right-x,height:bottom-y};}
 const draft=mapStructuralDraft(output,region,scale,validateAlbertaMapping);
 return {semanticBlocked:true,hard:output.status==='blocked-symbols'||output.status==='blocked-uncertain',reason:output.status,sites,region:bounds,geometry:output.geometry?.status??null,...(draft?{structuralDraft:{mapping:draft,region:{...region}}}:{})};
}
export function semanticConflict(blocked,bounds=blocked.region){
 return {bounds:{...bounds},requiresResolution:true,recovery:'nr',semanticBlocked:blocked,reason:blocked.hard?'Printed NR digits disagree or are uncertain. Review the indicated digits before confirming this region.':'The NR grid does not align reliably. Refit the printed positions.'};
}
const contains=(outer,inner)=>validBounds(outer)&&validBounds(inner)&&outer.x<=inner.x&&outer.y<=inner.y&&outer.x+outer.width>=inner.x+inner.width&&outer.y+outer.height>=inner.y+inner.height;
// Compare measured sites, not the padded search windows, which can overlap
// neighbouring questions. A different symbol assignment remains independent.
export function sameAlbertaRecovery(a, b) {
 const first=a?.mapping?.slots,second=b?.mapping?.slots;
 if(first?.length!==4||second?.length!==4)return false;
 return first.every((slot,i)=>{
  const other=second[i].choices;
  const required=i===1||i===2?11:10;
  if(slot.choices.length!==required||other.length!==required)return false;
  const zero=slot.choices.find(c=>c.symbol==='0'),nine=slot.choices.find(c=>c.symbol==='9');
  const tolerance=Math.min(3,Math.hypot(zero?.x-nine?.x,zero?.y-nine?.y)/36);
  return slot.choices.every(cell=>{
   const match=other.find(c=>c.symbol===cell.symbol);
   return match&&Math.hypot(cell.x-match.x,cell.y-match.y)<=tolerance;
  });
 });
}
export function mergeSemanticLock(locks,blocked){
 if(!blocked?.hard||!validBounds(blocked.region)||!Array.isArray(blocked.sites)||!blocked.sites.length)return locks;
 // Retain every new contradiction. Repeated identical sites are deduplicated only
 // when the new observation corresponds to the same physical location and label.
 const existing=locks.find(l=>contains(l.bounds,blocked.region)&&blocked.sites.every(s=>l.semanticBlocked.sites.some(t=>t.expected===s.expected&&Math.hypot(t.x-s.x,t.y-s.y)<1)));
 if(existing&&!existing.omitted)return locks;
 const matching=locks.filter(l=>!l.reviewed&&!l.omitted&&sameAlbertaRecovery(l.semanticBlocked.structuralDraft,blocked.structuralDraft));
 if(matching.length===1){
  const [prior]=matching;
  const sites=[...prior.semanticBlocked.sites];
  for(const site of blocked.sites){
   const same=sites.findIndex(t=>t.column===site.column&&t.row===site.row&&t.expected===site.expected&&Math.hypot(t.x-site.x,t.y-site.y)<1);
   if(same<0)sites.push(site);
   else if(site.state==='contradictory'&&sites[same].state!=='contradictory')sites[same]=site;
  }
  const x=Math.min(prior.bounds.x,blocked.region.x),y=Math.min(prior.bounds.y,blocked.region.y);
  const width=Math.max(prior.bounds.x+prior.bounds.width,blocked.region.x+blocked.region.width)-x;
  const height=Math.max(prior.bounds.y+prior.bounds.height,blocked.region.y+blocked.region.height)-y;
  const bounds={x,y,width,height};
  const combined={...prior,bounds,semanticBlocked:{...prior.semanticBlocked,region:bounds,sites}};
  return locks.map(l=>l===prior?combined:l);
 }
 return [...locks,{...semanticConflict(blocked),semanticLock:true}];
}
export function semanticLockAt(locks,bounds){return locks.some(l=>!l.reviewed&&intersects(l.bounds,bounds));}
export function semanticSaveBlocker(locks,blocks){
 if(locks.some(l=>!l.reviewed&&(!l.omitted||blocks.some(b=>intersects(b.bounds,l.bounds)))))return 'Resolve the indicated printed NR digits or explicitly omit the unsupported question before saving.';
 return '';
}
export function verifyPrintedSites(lock,answers){
 if(!lock?.semanticLock||lock.omitted||!lock.semanticBlocked.sites.length||!Array.isArray(answers)||answers.length!==lock.semanticBlocked.sites.length)return null;
 if(!lock.semanticBlocked.sites.every((s,i)=>String(s.expected)===String(answers[i]).trim()))return null;
 return {...lock,reviewed:true,requiresResolution:false,manualPrintedVerification:true};
}
// Only a reviewed lock can release its retained geometry into ordinary *provisional*
// teacher review. Check current exclusions/blocks, other locks and page coordinates.
export function verifiedStructuralRecovery(lock,locks,obstacles,page){
 const draft=lock?.semanticBlocked?.structuralDraft;
 if(!lock?.semanticLock||!lock.reviewed||!lock.manualPrintedVerification||lock.omitted||!draft?.mapping?.structural||!validBounds(draft.region))return null;
 const r=draft.region;
 if(r.x<0||r.y<0||r.x+r.width>page.width||r.y+r.height>page.height||semanticLockAt(locks,r)||obstacles.some(b=>intersects(b,r)))return null;
 try{validateAlbertaMapping(draft.mapping.slots,r);}catch{return null;}
 return {bounds:{...lock.bounds},requiresResolution:true,recovery:'nr',reason:'Printed warnings checked; confirm recovered NR grid.',semanticRecovery:draft};
}
export function omitSemanticLock(lock,blocks){
 if(!lock?.semanticLock||blocks.some(b=>intersects(b.bounds,lock.bounds)))return null;
 return {...lock,omitted:true,requiresResolution:false};
}
