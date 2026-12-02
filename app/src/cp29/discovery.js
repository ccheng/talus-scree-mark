// CP29 discovery uses the confirmed pose and native CP28 proposals. No automatic template acceptance.
import {requestCandidate,serializeImage} from './local.js';
import {intersects,validBounds} from '../profile-authoring.js';
import {resolveSemanticOutput,semanticConflict} from '../semantic-review.js';
import {applySemanticRecovery} from '../semantic-page-recovery.js';

export function startCandidateDiscovery(image,matrix,page,corners,mcOnly){
 if(page.width!==612||page.height!==792||page.orientation!=='portrait')throw Error('CP29 discovery currently requires Letter portrait.');
 const controller=new AbortController();
 const result=requestCandidate('discover',{image:serializeImage(image),corners,options:{matrix}},controller.signal).then(q=>{
  if(q.status!=='review'||!q.mc||q.nr?.status!=='ok'||q.automaticAcceptance!==false)throw Error('CP29 discovery incomplete');
  return {...q,nr:mcOnly?{proposals:[]}:q.nr,regions:mcOnly?[]:q.regions};
 });
 return {result,terminate:()=>controller.abort()};
}

export function reconcileCandidateRegions(initial,proposals,page,exclusions,onBlocked){
 let result=initial;
 const scale=proposals.pixelScale;
 if(!(scale>0))throw Error('Invalid CP29 discovery scale');
 for(const candidate of proposals.regions??[]){
  const region=Object.fromEntries(Object.entries(candidate.bounds).map(([k,v])=>[k,v/scale]));
  if(!validBounds(region)||exclusions.some(b=>intersects(b,region)))continue;
  const q=candidate.semantic,paths=[q.initial,q.recovered,q.structuralFirst].filter(Boolean);
  if(q.status==='blocked'){
   let recorded=false;
   for(const path of paths){
    const blocked=resolveSemanticOutput(path,region,scale);
    if(blocked?.hard&&blocked.sites?.length){onBlocked(blocked);recorded=true;}
   }
   if(!recorded){
    // A hard decision without localized sites cannot be dismissed by another search.
    const conflict={bounds:region,requiresResolution:true,reason:'CP29 printed-symbol contradiction. Inspect this region before mapping or explicitly exclude it.'};
    result={...result,status:'review',conflictRegions:[...(result.conflictRegions??[]),conflict]};
   }
   continue;
  }
  if(q.status!=='review')continue;
  // Preserve any already mapped direct geometry. Structural recovery is a review-only fallback.
  if(result.components.some(b=>intersects(b.bounds,region)))continue;
  const mapping=paths.map(p=>resolveSemanticOutput(p,region,scale)).find(p=>p?.semantic&&!p.semanticBlocked);
  if(!mapping)continue;
  const cells=mapping.slots?.flatMap(s=>s.choices)??[];
  if(cells.length!==42)continue;
  const x=Math.min(...cells.map(c=>c.x-c.radius)),y=Math.min(...cells.map(c=>c.y-c.radius));
  const right=Math.max(...cells.map(c=>c.x+c.radius)),bottom=Math.max(...cells.map(c=>c.y+c.radius));
  const bounds={x,y,width:right-x,height:bottom-y};
  if(!validBounds(bounds)||exclusions.some(b=>intersects(b,bounds)))continue;
  let i=result.conflictRegions.findIndex(c=>c.recovery==='nr'&&c.requiresResolution&&!c.semanticBlocked?.hard&&intersects(c.bounds,bounds));
  if(i<0){
   if(result.conflictRegions.some(c=>c.requiresResolution&&intersects(c.bounds,bounds)))continue;
   i=result.conflictRegions.length;
   result={...result,status:'review',conflictRegions:[...result.conflictRegions,{bounds,recovery:'nr',requiresResolution:true,reason:'Confirm the CP29 recovered numerical grid.'}]};
  }
  result=applySemanticRecovery(result,i,mapping,region,page,exclusions);
 }
 return result;
}
