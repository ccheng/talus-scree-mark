// CR1: bounded recovery of already localized NR conflicts. No unconstrained page search.
import {intersects,validBounds,createMarkerlessProfile} from './profile-authoring.js';
import {orderBlocks} from './layout-discovery.js';
import {rectifiedRegion,peerNrRasters,mapPsaGrid} from './psa-nr-discovery.js';
import {inspectEnrollmentGeometry} from './markerless-registration.js';
import {toGrayImage} from './omr-image.js';
import {resolveSemanticOutput,semanticConflict} from './semantic-review.js';
import {NRWorker} from './psa-nr/worker-client.js';

const scale=3;
export const maximumRecoveryRegions=6;
const frameContains=(b,p)=>validBounds(b)&&b.x>=0&&b.y>=0&&b.x+b.width<=p.width&&b.y+b.height<=p.height;
export function semanticRecoveryRegion(bounds,page,obstacles){
 if(!frameContains(bounds,page)||bounds.width<12||bounds.height<36||bounds.width>205||bounds.height>310||obstacles.some(b=>intersects(b,bounds)))return null;
 // Include the writing-box/decimal area when the original detection began at the digits.
 const {x,y,width,height}=bounds,clearance=Math.min(30,y,310-height);
 const above={x,y:y-clearance,width,height:clearance};
 const top=clearance>0?obstacles.filter(b=>intersects(above,b)).reduce((v,b)=>Math.min(y,Math.max(v,b.y+b.height)),above.y):y;
 const left=Math.max(0,x-6),right=Math.min(page.width,x+width+6),bottom=Math.min(page.height,y+height+6);
 const padded={x:left,y:top,width:right-left,height:bottom-top};
 const tight={x,y:top,width,height:y+height-top};
 for(const r of [padded,tight,bounds])if(frameContains(r,page)&&r.width<=205&&r.height<=310&&!obstacles.some(b=>intersects(b,r)))return r;
 return null;
}
function choiceBounds(choices){
 const x=Math.min(...choices.map(c=>c.x-c.radius)),y=Math.min(...choices.map(c=>c.y-c.radius));
 const right=Math.max(...choices.map(c=>c.x+c.radius)),bottom=Math.max(...choices.map(c=>c.y+c.radius));
 return {x,y,width:right-x,height:bottom-y};
}
function coversCandidate(b,c){
 const w=Math.max(0,Math.min(b.x+b.width,c.x+c.width)-Math.max(b.x,c.x)),h=Math.max(0,Math.min(b.y+b.height,c.y+c.height)-Math.max(b.y,c.y));
 return w*h>=.6*Math.min(b.width*b.height,c.width*c.height);
}
// Pure reconciliation: only complete, header-supported proposals become provisional blocks.
// Missing/unverified structures retain a review region and an ephemeral local overlay.
export function applySemanticRecovery(result,index,mapping,region,page,exclusions){
 const candidate=result.conflictRegions?.[index];
 if(!candidate||candidate.recovery!=='nr'||!candidate.requiresResolution||candidate.unlocalized||candidate.semanticBlocked?.hard)return result;
 if(mapping?.semanticBlocked){const conflicts=[...result.conflictRegions];conflicts[index]={...candidate,...semanticConflict(mapping,candidate.bounds)};return {...result,conflictRegions:conflicts,status:'review',psa:{...result.psa,semanticBlocked:(result.psa?.semanticBlocked??0)+1}};}
 if(!mapping?.semantic)return result;
 const choices=mapping.slots?.flatMap(s=>s.choices)??[];
 if(choices.length!==42||choices.some(c=>![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0||c.observed!==false))return result;
 const bounds=choiceBounds(choices);
 const obstacles=[...exclusions,...result.components.map(b=>b.bounds),...result.conflictRegions.filter((_,i)=>i!==index).filter(c=>c.requiresResolution&&!c.unlocalized).map(c=>c.bounds)];
 if(!frameContains(bounds,page)||!coversCandidate(bounds,candidate.bounds)||obstacles.some(b=>intersects(b,bounds)))return result;
 const conflicts=[...result.conflictRegions];
 if(mapping.structural||mapping.missingDecimals||!mapping.headerVerified){
  conflicts[index]={...candidate,semanticRecovery:{mapping,region}};
  return {...result,conflictRegions:conflicts,psa:{...result.psa,semanticPartial:(result.psa?.semanticPartial??0)+1}};
 }
 const used=new Set(result.components.flatMap(b=>[b.id,...b.items.flatMap(i=>[i.id,...(i.slots??[]).map(s=>s.id)])]));
 let serial=index+1;while(used.has('semantic-nr-'+serial)||used.has('semantic-item-'+serial))serial++;
 const id='semantic-nr-'+serial,itemId='semantic-item-'+serial;
 const slots=mapping.slots.map((s,i)=>({id:itemId+'.'+(i+1),choices:s.choices.map(({x,y,radius,symbol})=>({x,y,radius,symbol,provenance:'inferred'}))}));
 const block={id,kind:'nr',bounds,items:[{id:itemId,kind:'nr',bounds,slots}]};
 const components=orderBlocks([...result.components,block]);
 try{createMarkerlessProfile({id:'semantic-check',revision:1,name:'Semantic check',page,components,exclusions:exclusions.filter(b=>!components.some(c=>intersects(b,c.bounds)))});}catch{return result;}
 conflicts.splice(index,1);
 const issues=new Set(result.issues);issues.delete('no-grid');issues.add('psa-provisional-grids');
 if(!conflicts.some(c=>c.requiresResolution))issues.delete('psa-conflicting-grids');
 return {...result,components,issues:[...issues],status:'review',conflictRegions:conflicts,
  diagnostics:[...result.diagnostics,{id,bounds,kind:'nr',mappingReview:true,psaReview:true,provisionalNr:true,semanticRecovery:true,headerVerified:true,matchedDigits:mapping.matched,primaryMatched:mapping.primaryMatched??mapping.matched,cnnAssisted:mapping.consensus===true,numberSuggestion:mapping.numberSuggestion??null}],
  psa:{...result.psa,added:(result.psa?.added??0)+1,reviewCount:(result.psa?.reviewCount??0)+1,conflicts:conflicts.length,semanticAdded:(result.psa?.semanticAdded??0)+1}};
}
// Predict only search windows, never answer locations or question identities.
// Three existing similarly sized, regularly spaced regions are required.
export function neighboringNrSearchRegions(result,page,exclusions=[]){
 const known=[...result.components.filter(b=>b.kind==='nr').map(b=>b.bounds),...result.conflictRegions.filter(c=>c.recovery==='nr'&&!c.unlocalized).map(c=>c.bounds)];
 const obstacles=[...exclusions,...result.components.map(b=>b.bounds),...result.conflictRegions.filter(c=>!c.unlocalized).map(c=>c.bounds)];
 const out=[];
 const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
 const compatible=(a,b)=>Math.abs(a.width-b.width)<=.2*a.width&&Math.abs(a.height-b.height)<=.15*a.height&&Math.abs(center(a).y-center(b).y)<=.10*a.height;
 for(const anchor of known){
  const row=known.filter(b=>compatible(anchor,b)).sort((a,b)=>a.x-b.x);
  if(row.length<3)continue;
  for(const direction of [-1,1]){
   const three=direction===1?row.slice(-3):row.slice(0,3).reverse();
   const [a,b,c]=three,ab=b.x-a.x,bc=c.x-b.x;
   if(Math.abs(ab)<1.05*c.width||Math.abs(ab)>2*c.width||Math.abs(ab-bc)>.12*Math.abs(ab))continue;
   const r={x:c.x+(ab+bc)/2,y:c.y+(c.y-a.y)/2,width:c.width,height:c.height};
   if(!frameContains(r,page)||obstacles.some(b=>intersects(b,r))||out.some(b=>intersects(b,r)))continue;
   out.push(r);
  }
 }
 return out.slice(0,2);
}
export function startSemanticPageRecovery(image,matrix,page,initial,exclusions=[],{onBlocked=()=>{},onProgress=()=>{}}={}){
 let worker=null,canceled=false;
 const terminate=()=>{canceled=true;worker?.close();};
 const result=(async()=>{
  let next=initial,attempted=0,failed=0;
  const candidates=(initial.conflictRegions??[]).filter(c=>c.requiresResolution&&c.recovery==='nr'&&!c.unlocalized&&!c.semanticBlocked?.hard);
  if(!candidates.length&&!neighboringNrSearchRegions(initial,page,exclusions).length)return initial;
  try{
   for(const candidate of candidates){
    if(canceled)throw Error('Search canceled');
    if(attempted>=maximumRecoveryRegions)break;
    const index=next.conflictRegions.indexOf(candidate);if(index<0)continue;
    const obstacles=[...exclusions,...next.components.map(b=>b.bounds),...next.conflictRegions.filter(c=>c!==candidate&&c.requiresResolution&&!c.unlocalized).map(c=>c.bounds)];
    const region=semanticRecoveryRegion(candidate.bounds,page,obstacles);if(!region)continue;
    attempted++;
    onProgress({attempted,total:Math.min(candidates.length,maximumRecoveryRegions)});
    try{
     if(!worker){worker=new NRWorker({semantic:true});await worker.init();}
     if(canceled)throw Error('Search canceled');
     const {pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
     const grid=await worker.discover(pixels.buffer,width,height,{timeout:12000,peers:peerNrRasters(image,matrix,region,next.components)});
     if(canceled)throw Error('Search canceled');
     const mapping=resolveSemanticOutput(grid,region,scale);
     if(mapping?.hard)onBlocked(mapping);
     const prior=next;next=applySemanticRecovery(next,index,mapping,region,page,exclusions);
     if(next===prior)failed++;
    }catch(error){
     if(canceled)throw error;
     failed++;worker?.close();worker=null;
    }
   }
   // An entirely missed neighbor cannot enter the original conflict-only loop.
   // Search its predicted window with the real pixel worker; require guarded
   // semantic digit evidence before even creating a teacher-review proposal.
   let neighborAttempted=0,neighborRecovered=0;const neighborEvidence=[];
   for(const bounds of neighboringNrSearchRegions(next,page,exclusions)){
    if(canceled)throw Error('Search canceled');
    const region=semanticRecoveryRegion(bounds,page,[...exclusions,...next.components.map(b=>b.bounds),...next.conflictRegions.filter(c=>!c.unlocalized).map(c=>c.bounds)]);
    if(!region)continue;
    neighborAttempted++;
    try{
     if(!worker){worker=new NRWorker({semantic:true});await worker.init();}
     if(canceled)throw Error('Search canceled');
     const {pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
     const output=await worker.discover(pixels.buffer,width,height,{timeout:12000,peers:peerNrRasters(image,matrix,region,next.components)});
     if(canceled)throw Error('Search canceled');
     let mapping=resolveSemanticOutput(output,region,scale);
     const entry={status:output.status,geometry:output.geometry?.status,matched:mapping?.matched??null,
       structural:Boolean(mapping?.structural||mapping?.structuralDraft),hard:Boolean(mapping?.hard),
       direct:output.directCount??null,ring:output.ringCount??null,uncertain:output.semantic?.uncertain?.length??null,
       contradictions:output.semantic?.contradictions?.length??null,admitted:false};
     neighborEvidence.push(entry);
     // The established structure-first path has its own 30-ring, row/column,
     // decimal-pair and competing-lattice guards. Its output remains review-only.
     // Never drop a hard printed-digit lock merely because the lattice is good.
     if(mapping?.hard&&!mapping.structuralDraft)continue;
     if(!mapping?.hard&&(!mapping?.semantic||!mapping.structural&&!(mapping.matched>=24&&!mapping.missingDecimals))){
       if(output.status==='blocked-symbols'||output.status==='blocked-uncertain')continue;
       // Same independently guarded legacy bounded engine used by manual NR
       // recovery. It requires complete outlines and SVM digit-order evidence.
       const legacy=new NRWorker();
       try{
         await legacy.init();if(canceled)throw Error('Search canceled');
         const r=rectifiedRegion(image,matrix,region,scale);
         const legacyOutput=await legacy.discover(r.pixels.buffer,r.width,r.height,{timeout:12000,referenceWidth:Math.min(page.width,page.height)*scale});
         if(canceled)throw Error('Search canceled');
         const slots=mapPsaGrid(legacyOutput,region);
         entry.legacy=Boolean(slots);
         if(!slots)continue;
         mapping={semantic:true,structural:true,headerVerified:false,missingDecimals:0,numberSuggestion:null,slots:slots.map(s=>({...s,choices:s.choices.map(c=>({...c,observed:false,provenance:'inferred'}))}))};
       }finally{legacy.close();}
     }
     const draft=mapping.hard?mapping.structuralDraft?.mapping:mapping;
     const choices=draft?.slots?.flatMap(s=>s.choices)??[];
     if(choices.length!==42||choices.some(c=>![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0||c.observed!==false))continue;
     const measured=choiceBounds(choices);
     const obstacles=[...exclusions,...next.components.map(b=>b.bounds),...next.conflictRegions.filter(c=>!c.unlocalized).map(c=>c.bounds)];
     if(!frameContains(measured,page)||!coversCandidate(measured,bounds)||obstacles.some(b=>intersects(b,measured)))continue;
     const id='neighbor-raster-witness',item={id,kind:'nr',bounds:measured,slots:draft.slots};
     const block={id,kind:'nr',bounds:measured,items:[item]};
     // A search prior is never evidence. Inspect the actual source raster
     // independently before even exposing this review-only proposal.
     const geometry=inspectEnrollmentGeometry(toGrayImage(image),{page,components:[...next.components,block]},matrix).blocks.find(b=>b.id===id);
     entry.outlines=geometry?.supported??0;entry.extraRows=geometry?.extraRows??null;
     if(!geometry||geometry.inFrame===false||geometry.supported<30||geometry.extraRows||geometry.relocatedChoices||geometry.missingSlots)continue;
     const proposal={bounds,requiresResolution:true,recovery:'nr',reason:'Additional NR question found by bounded neighbor search; review the printed identity.'};
     const temporary={...next,conflictRegions:[...next.conflictRegions,proposal]};
     const recovered=applySemanticRecovery(temporary,temporary.conflictRegions.length-1,mapping,region,page,exclusions);
     if(recovered!==temporary){next=recovered;neighborRecovered++;entry.admitted=true;if(mapping.hard)onBlocked(mapping);}
    }catch(error){if(canceled)throw error;worker?.close();worker=null;}
   }
   return {...next,psa:{...next.psa,semanticAttempted:attempted,semanticFailed:failed,neighborAttempted,neighborRecovered,neighborEvidence,semanticRemaining:next.conflictRegions.filter(c=>c.recovery==='nr'&&!c.semanticRecovery&&!c.semanticBlocked).length}};
  }finally{worker?.close();}
 })();
 return {result,terminate};
}
