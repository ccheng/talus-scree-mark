// A semantic proposal is never ordinary mapping until admitted by the evidence guard.
// The compact blocked record deliberately keeps printed alternatives and page-space sites.
import {guardedMapping} from './psa-nr/semantic-corrective.js';
import {mapSemanticGrid} from './semantic-nr-mapping.js';
import {intersects,validBounds} from './profile-authoring.js';
export function resolveSemanticOutput(output,region,scale=3){
 const mapped=guardedMapping(output,region,(g,r)=>mapSemanticGrid(g,r,scale));
 if(mapped)return {...mapped,numberSuggestion:output.numberSuggestion?.status==='suggested'?output.numberSuggestion.number:null};
 if(!['blocked-symbols','blocked-uncertain','blocked-geometry'].includes(output?.status))return null;
 const sites=(output.semantic?.sites??[]).filter(s=>['contradictory','uncertain'].includes(s.state)).map(s=>({index:s.index,row:s.row,column:s.column,expected:s.expected,state:s.state,x:region.x+s.center[0]/scale,y:region.y+s.center[1]/scale,observations:s.observations.map(o=>({hog:o.hog,cnn:o.cnn,hogMargin:o.hogMargin,ringContamination:o.ringContamination}))}));
 return {semanticBlocked:true,hard:output.status==='blocked-symbols'||output.status==='blocked-uncertain',reason:output.status,sites,region:{...region},geometry:output.geometry?.status??null};
}
export function semanticConflict(blocked,bounds=blocked.region){
 return {bounds:{...bounds},requiresResolution:true,recovery:'nr',semanticBlocked:blocked,reason:blocked.hard?'Printed NR digits disagree or are uncertain. Review the indicated digits before confirming this region.':'The NR grid does not align reliably. Refit the printed positions.'};
}
const contains=(outer,inner)=>validBounds(outer)&&validBounds(inner)&&outer.x<=inner.x&&outer.y<=inner.y&&outer.x+outer.width>=inner.x+inner.width&&outer.y+outer.height>=inner.y+inner.height;
export function mergeSemanticLock(locks,blocked){
 if(!blocked?.hard||!validBounds(blocked.region))return locks;
 // Retain every new contradiction. Repeated identical sites are deduplicated only
 // when the new observation corresponds to the same physical location and label.
 const existing=locks.find(l=>contains(l.bounds,blocked.region)&&blocked.sites.every(s=>l.semanticBlocked.sites.some(t=>t.expected===s.expected&&Math.hypot(t.x-s.x,t.y-s.y)<1)));
 if(existing&&!existing.omitted)return locks;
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
export function omitSemanticLock(lock,blocks){
 if(!lock?.semanticLock||blocks.some(b=>intersects(b.bounds,lock.bounds)))return null;
 return {...lock,omitted:true,requiresResolution:false};
}
