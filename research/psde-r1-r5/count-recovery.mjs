// R4: bounded, count-triggered search of real pixels. Review proposals only.
import {rectifiedRegion} from '../../app/src/psa-nr-discovery.js';
import {resolveSemanticOutput} from '../../app/src/semantic-review.js';
import {validateAlbertaMapping} from '../../app/src/alberta-nr-grid.js';
import {inspectEnrollmentGeometry} from '../../app/src/markerless-registration.js';
import {intersects} from '../../app/src/profile-authoring.js';
import {toGrayImage} from '../../app/src/omr-image.js';
const median=a=>{const x=[...a].sort((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2;};
const cx=b=>b.x+b.width/2,cy=b=>b.y+b.height/2;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const contains=(a,b)=>a.x<=b.x&&a.y<=b.y&&a.x+a.width>=b.x+b.width&&a.y+a.height>=b.y+b.height;
const cells=i=>i.choices??i.slots.flatMap(s=>s.choices);
const boundsOf=q=>{const x=Math.min(...q.map(c=>c.x-c.radius)),y=Math.min(...q.map(c=>c.y-c.radius));return {x,y,width:Math.max(...q.map(c=>c.x+c.radius))-x,height:Math.max(...q.map(c=>c.y+c.radius))-y};};
export function countRecoveryWindows(components,conflicts,locks,page,expected,exclusions=[]){
 const nr=components.filter(b=>b.kind==='nr').flatMap(b=>b.items),mc=components.filter(b=>b.kind==='mc').flatMap(b=>b.items);
 if(!expected||!['mc','nr'].every(k=>Number.isInteger(expected[k])&&expected[k]>=0))throw Error('Expected counts must be nonnegative integers');
 if(expected.nr<=nr.length||nr.length<2)return [];
 const width=median(nr.map(i=>i.bounds.width)),height=median(nr.map(i=>i.bounds.height)),w=[];
 const hard=[...exclusions,...locks.filter(l=>!l.reviewed).map(l=>l.bounds),...conflicts.filter(c=>c.semanticBlocked?.hard).map(c=>c.bounds)];
 if(hard.some(b=>!b||!Number.isFinite(b.x+b.y+b.width+b.height)))return [];
 function add(x,y,source){
  const box={x:x-width/2,y:y-height/2,width,height};
  const crop={x:Math.max(0,box.x-9),y:Math.max(0,box.y-34),width:0,height:0};
  crop.width=Math.min(page.width,box.x+width+9)-crop.x;crop.height=Math.min(page.height,box.y+height+9)-crop.y;
  if(!contains({x:0,y:0,width:page.width,height:page.height},box)||crop.width<12||crop.height<36||crop.width>205||crop.height>310)return;
  if(nr.some(i=>intersects(i.bounds,box))||hard.some(b=>intersects(b,crop)))return;
  if(w.some(v=>Math.hypot(cx(v.box)-x,cy(v.box)-y)<.35*width))return;
  w.push({box,crop,source,mcOverlap:mc.filter(i=>intersects(i.bounds,box)).map(i=>i.id)});
 }
 // 1. Localized, unresolved conflicts are prioritized.
 for(const c of conflicts.filter(c=>c.recovery==='nr'&&!c.unlocalized&&!c.semanticBlocked?.hard))add(cx(c.bounds),cy(c.bounds),'localized-conflict');
 // 2. Repeated NR layout geometry predicts gaps and neighboring search windows.
 const horizontal=[...nr].sort((a,b)=>cx(a.bounds)-cx(b.bounds));
 for(let j=1;j<horizontal.length;j++){
  const a=horizontal[j-1].bounds,b=horizontal[j].bounds,dx=cx(b)-cx(a);
  if(Math.abs(cy(b)-cy(a))>.15*height||dx<1.05*width||dx>4*width)continue;
  if(dx>2.1*width)add((cx(a)+cx(b))/2,(cy(a)+cy(b))/2,'interior-gap');
  if(dx<=2.1*width){add(cx(a)-dx,cy(a),'neighbor');add(cx(b)+dx,cy(b),'neighbor');}
 }
 // 3. An excess of MC can be fragments of a missed NR. Align likely
 // windows to peer NR row heights, never classify a row by count alone.
 if(mc.length>expected.mc)for(const i of mc){
  const row=nr.find(n=>cy(i.bounds)>n.bounds.y-15&&cy(i.bounds)<n.bounds.y+n.bounds.height+15);
  if(row&&i.bounds.width>=.5*width&&i.bounds.width<=1.6*width)add(cx(i.bounds),cy(row.bounds),'competing-mc');
 }
 return w.sort((a,b)=>Number(b.source==='localized-conflict')-Number(a.source==='localized-conflict')||b.mcOverlap.length-a.mcOverlap.length).slice(0,6);
}
export function searchCountDiscrepancy({image,matrix,page,result,locks,expected,engine,exclusions=[]}){
 const snapshot=JSON.stringify([result,locks,exclusions]),windows=countRecoveryWindows(result.components,result.conflictRegions??[],locks,page,expected,exclusions),gray=toGrayImage(image),proposals=[],diagnostics=[],newLocks=[],blockedRegions=[];
 const nr=result.components.filter(b=>b.kind==='nr').flatMap(b=>b.items),mc=result.components.filter(b=>b.kind==='mc').flatMap(b=>b.items);
 const protectedBounds=[...exclusions,...locks.filter(l=>!l.reviewed).map(l=>l.bounds),...(result.conflictRegions??[]).filter(c=>c.semanticBlocked?.hard).map(c=>c.bounds)];
 for(const [index,window] of windows.entries()){
  const {crop}=window,r=rectifiedRegion(image,matrix,crop,3),q=engine.discoverNRRegion(r.pixels,r.width,r.height);
  const paths=[q.initial,q.recovered,q.structuralFirst].filter(Boolean),d={source:window.source,crop,semantic:q.status,mcOverlap:window.mcOverlap};
  diagnostics.push(d);
  if(q.status==='blocked'){
   for(const p of paths){const v=resolveSemanticOutput(p,crop,3);if(v?.hard)newLocks.push(v);}
   // Preserve the entire blocked crop when localization is incomplete. A
   // later contradictory crop must also invalidate an earlier proposal.
   blockedRegions.push(crop);d.status='blocked';continue;
  }
  const mapping=paths.map(p=>resolveSemanticOutput(p,crop,3)).find(v=>v?.semantic&&!v.semanticBlocked);
  if(q.status!=='review'||!mapping){d.status='unresolved';continue;}
  const all=mapping.slots?.flatMap(s=>s.choices)??[];
  if(all.length!==42||all.some(c=>![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0)){d.status='invalid-mapping';continue;}
  const b=boundsOf(all);
  try{validateAlbertaMapping(mapping.slots,b);}catch(e){d.status='invalid-geometry';continue;}
  if(!contains(crop,b)||nr.some(i=>intersects(i.bounds,b))||protectedBounds.some(v=>intersects(v,b))||proposals.some(p=>intersects(p.block.bounds,b))){d.status='overlap';continue;}
  // A competing MC row is a possible fragment only if each printed ring
  // matches a measured NR ring. Retain MC in the original hypothesis.
  const competing=mc.filter(i=>intersects(i.bounds,b)),fragmentIds=competing.filter(i=>cells(i).length>=2&&cells(i).every(c=>all.some(v=>distance(c,v)<=Math.max(1.25,.55*v.radius)))).map(i=>i.id);
  if(fragmentIds.length!==competing.length){d.status='unresolved-competing-mc';continue;}
  const id='r4-review-'+index,slots=mapping.slots.map((s,k)=>({...s,id:id+'.'+(k+1)})),item={id,kind:'nr',bounds:b,slots},block={id,kind:'nr',bounds:b,items:[item]};
  const evidence=inspectEnrollmentGeometry(gray,{page,components:[block]},matrix).blocks[0];
  d.outlines=evidence?.supported??0;
  if(!evidence||evidence.inFrame===false||evidence.supported<30||evidence.extraRows||evidence.relocatedChoices||evidence.missingSlots){d.status='outline-evidence-failed';continue;}
  d.status='review-proposal';proposals.push({block,fragmentIds,headerVerified:!!mapping.headerVerified,structural:!!mapping.structural,teacherReviewRequired:true});
 }
 const retained=proposals.filter(p=>!blockedRegions.some(b=>intersects(b,p.block.bounds)));
 for(const p of proposals.filter(p=>!retained.includes(p)))diagnostics.push({status:'withdrawn-after-contradiction',id:p.block.id});
 const fragmentIds=new Set(retained.flatMap(p=>p.fragmentIds));
 const alternate={mc:mc.length-fragmentIds.size,nr:nr.length+retained.length};
 const original={mc:mc.length,nr:nr.length};
 if(JSON.stringify([result,locks,exclusions])!==snapshot)throw Error('R4 mutated original hypothesis, exclusions or locks');
 return {status:'review-only',automaticAcceptance:false,originalPreserved:true,windows:windows.length,proposals:retained,diagnostics,newLocks,blockedRegions,expected,original,alternate,remaining:{mc:expected.mc-alternate.mc,nr:expected.nr-alternate.nr}};
}
