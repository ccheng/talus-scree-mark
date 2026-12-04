// R1-R4 research continuation. Production files are unchanged.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {toGrayImage,grayAt} from '../../app/src/omr-image.js';
import {project} from '../../app/src/projective.js';
import {pageTransform,proposePageCorners} from '../../app/src/markerless-registration.js';
import {discoverBlankLayout} from '../../app/src/layout-discovery.js';
import {createBrowserEngine} from '../../app/src/cp29/engine.js';
import {reconcileStructured} from '../../app/src/psa-structured.js';
import {reconcileCandidateRegions} from '../../app/src/cp29/discovery.js';
import {refineRingSet} from '../../app/src/nr-metrology.js';
import {loadBank,classifyIsolatedDigit} from '../../app/src/psa-mc/raster.js';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {fitJoint} from './joint-ring-fit.mjs';
import {proposeNrReview} from './nr-convergence.mjs';
import {searchCountDiscrepancy} from './count-recovery.mjs';
import {mergeSemanticLock} from '../../app/src/semantic-review.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const folder=resolve('tests/acceptance/m4/fixtures');
const fixtures=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'),'utf8')).filter(f=>/^fresh-[123]$/.test(f.family));
const engine=await createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve('app/assets',p)))});
const bank=loadBank(JSON.parse(readFileSync('app/assets/psa-mc/glyph-bank.json','utf8')),new Uint8Array(readFileSync('app/assets/psa-mc/glyph-bank.f32')));
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function image(f){return {width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024}))};}
const all=i=>i.choices??i.slots.flatMap((s,column)=>s.choices.map(c=>({...c,column})));
const center=i=>({x:med(all(i).map(c=>c.x)),y:med(all(i).map(c=>c.y))});
const ordinary=c=>/^[2-9]$/.test(c.symbol);
const directions=Array.from({length:36},(_,i)=>[Math.cos(2*Math.PI*i/36),Math.sin(2*Math.PI*i/36)]);
function evidence(sample,c,aspect=1){
 const q=[0,0,0,0];let sum=0;
 for(const [i,[u,v]] of directions.entries()){
  const at=t=>sample(c.x+t*c.radius*u,c.y+t*c.radius*aspect*v);
  const a=(at(.98)+at(1)+at(1.02))/3,b=(at(1.23)+at(1.35))/2;
  if(!Number.isFinite(a+b))return {score:0,quadrants:q};
  if(b-a>28)q[Math.floor(i/9)]++;
  sum+=clamp(b-a,0,130);
 }
 return {score:sum/36,quadrants:q};
}
function lattice(seed,peers){
 const stable=peers.filter(c=>c.column===seed.column&&ordinary(c));
 if(stable.length<6)return null;
 const slopes=[];for(const a of stable)for(const b of stable){const d=Number(b.symbol)-Number(a.symbol);if(d>=2)slopes.push({x:(b.x-a.x)/d,y:(b.y-a.y)/d});}
 const dx=med(slopes.map(v=>v.x)),dy=med(slopes.map(v=>v.y)),pitch=Math.hypot(dx,dy),x=med(stable.map(c=>c.x-Number(c.symbol)*dx)),y=med(stable.map(c=>c.y-Number(c.symbol)*dy)),r=med(stable.map(c=>c.radius));
 if(!Number.isFinite(x+y+dx+dy+r)||pitch<2*r||r<=0)return null;
 const support=stable.filter(c=>Math.hypot(c.x-x-Number(c.symbol)*dx,c.y-y-Number(c.symbol)*dy)<=.12*pitch&&c.radius>=.75*r&&c.radius<=1.28*r);
 if(support.length<6)return null;
 return {x:x+dx,y:y+dy,pitch,r,support:support.length};
}
// Classifier acts on actual sampled pixels, not an oracle symbol. Mask the outer
// ring, then use the existing native isolated-digit bank. Localized centroid
// is only a weak position observation; absence/uncertainty never proves identity.
function glyphObservation(sample,q){
 const side=48,im=new Uint8Array(side*side).fill(255),coords=[];
 const rx=q.radius*.84,ry=rx*(q.aspect??1);
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const u=(2*(i+.5)/side-1),v=(2*(j+.5)/side-1);
  if(u*u+v*v>1)continue;
  const x=q.x+rx*u,y=q.y+ry*v,val=sample(x,y);
  if(!Number.isFinite(val))return null;
  im[j*side+i]=Math.round(val);coords.push({x,y,val});
 }
 const ordered=coords.map(c=>c.val).sort((a,b)=>a-b),bg=ordered[Math.floor(.85*(ordered.length-1))];
 const ink=coords.filter(c=>bg-c.val>Math.max(24,.22*bg));
 if(ink.length<20)return null;
 const cls=classifyIsolatedDigit(im,side,side,bank);
 if(!cls)return null;
 const x=(Math.min(...ink.map(c=>c.x))+Math.max(...ink.map(c=>c.x)))/2,y=(Math.min(...ink.map(c=>c.y))+Math.max(...ink.map(c=>c.y)))/2;
 return {...cls,x,y,dx:0,dy:0};
}
function gated(sample,seed,peers,bounds,{glyph=false}={}){
 if(seed.provenance==='manual')return {status:'manual-preserved',choice:seed};
 const l=lattice(seed,peers);if(!l)return {status:'unstable-peers',choice:seed};
 const old=evidence(sample,seed),suspect=dist(seed,l)>.18*l.pitch||seed.radius<.72*l.r||seed.radius>1.32*l.r;
 if(!suspect)return {status:'preserved',choice:seed};
 const candidate=fitJoint(sample,seed,peers,bounds);
 if(candidate.status!=='review')return {status:candidate.status,choice:seed};
 const next=evidence(sample,candidate,candidate.aspect);
 if(Math.min(...next.quadrants)<5||next.score<old.score+8)return {status:'insufficient-gain',choice:seed};
 const observed=glyphObservation(sample,candidate);
 // A hard semantic disagreement must remain a review blocker, regardless of
 // ring alignment. No existing semantic lock is released by this function.
 if(glyph&&observed&&observed.symbol!==seed.symbol)return {status:'glyph-contradiction',choice:seed,observed};
 const fused=glyph&&observed?fitJoint(sample,seed,peers,bounds,observed):candidate;
 if(fused.status!=='review')return {status:fused.status,choice:seed,observed};
 // Store a circular candidate only if original radius convention is compatible.
 const choice={...seed,x:fused.x,y:fused.y,radius:fused.radius};
 if(peers.some(c=>c!==seed&&dist(c,choice)<=c.radius+choice.radius))return {status:'overlap',choice:seed,observed};
 return {status:'repair-proposal',choice,observed,oldScore:old.score,newScore:next.score};
}
function robustFrames(gray,components,matrix){
 const original=JSON.stringify(components),proxy=structuredClone(components),unsupported=new Set();
 for(const b of proxy.filter(b=>b.kind==='nr'))for(const i of b.items){
  for(const s of i.slots){
   const x=med(s.choices.map(c=>c.x));
   if(s.choices.filter(c=>Math.abs(c.x-x)<=1.1).length<Math.ceil(.8*s.choices.length)){unsupported.add(i.id);break;}
  }
  if(!unsupported.has(i.id))for(const s of i.slots){const x=med(s.choices.map(c=>c.x));for(const c of s.choices)c.x=x;}
 }
 const registration={status:'registered',pageToSource:matrix};
 const q=proposeHandwritingBoxes(gray,{page,components:proxy},registration,{extendedFrame:true});let boxes={};
 for(const i of q.items.filter(i=>i.status==='proposed'&&!unsupported.has(i.id))){
  const raw=Object.fromEntries(i.boxes.map(b=>[b.id,{x:b.x+.35,y:b.y+.35,width:b.width-.7,height:b.height-.7}]));
  try{boxes=validatedWritingBoxes({...boxes,...raw},page,components);}catch{/* unchanged production geometry gate */}
 }
 assert.equal(JSON.stringify(components),original);
 return boxes;
}
const rectIoU=(a,b)=>{const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)),h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return w*h/(a.width*a.height+b.width*b.height-w*h);};
function countAnalysis(alternatives,expected,truth){
 const summary=alternatives.map(({name,result})=>{
  const items=result.components.flatMap(b=>b.items),mc=items.filter(i=>i.kind==='mc').length,nr=items.filter(i=>i.kind==='nr').length;
  const unresolved=(result.conflictRegions??[]).filter(c=>c.requiresResolution).length;
  // Evaluation only: match geometric centers one-to-one, then verify printed
  // choice order. Count agreement alone is not evidence of correct discovery.
  const pairs=items.flatMap((i,a)=>truth.flatMap((t,b)=>i.kind===t.kind?[{a,b,d:dist(center(i),center(t))}]:[])).sort((a,b)=>a.d-b.d);
  const usedA=new Set(),usedB=new Set();let complete=0;
  for(const p of pairs){if(p.d>10||usedA.has(p.a)||usedB.has(p.b))continue;
   usedA.add(p.a);usedB.add(p.b);
   const actual=items[p.a],target=truth[p.b],ac=all(actual),tc=all(target);
   if(ac.length===tc.length&&ac.every((c,k)=>c.symbol===tc[k].symbol&&dist(c,tc[k])<4))complete++;
  }
  return {name,mc,nr,unresolved,matched:usedA.size,complete,extra:items.length-usedA.size,missing:truth.length-usedB.size,items:items.map(i=>({kind:i.kind,id:i.id,center:center(i)}))};
 });
 // Rank whole existing hypotheses only. No fabricated probabilities or new sites.
 // Preserve union/alternatives and all hard locks, even if counts prefer another.
 const rank=counts=>summary.map(q=>({...q,countPenalty:Math.abs(q.mc-counts.mc)+Math.abs(q.nr-counts.nr)})).sort((a,b)=>a.countPenalty-b.countPenalty||a.unresolved-b.unresolved);
 return {expected,alternatives:summary,correct:rank(expected).map(q=>q.name),over:rank({mc:expected.mc+3,nr:expected.nr+2}).map(q=>q.name),under:rank({mc:Math.max(0,expected.mc-3),nr:Math.max(0,expected.nr-2)}).map(q=>q.name),status:'review-only',note:'count ranks existing proposals; never suppress alternatives or release locks'};
}
const sites=[],frames=[],counts=[],timing=[],convergence=[];
for(const f of fixtures){
 const im=image(f.blank),gray=toGrayImage(im),truth=f.components.flatMap(b=>b.items),expected={mc:truth.filter(i=>i.kind==='mc').length,nr:truth.filter(i=>i.kind==='nr').length};
 const initial=discoverBlankLayout(im,page,undefined,{});
 const matrix=initial.poseDiagnostics?.transform??pageTransform(page,initial.corners);
 if(!matrix||initial.corners?.length!==4){counts.push({family:f.family,status:'pose-failed'});continue;}
 const start=performance.now(),native=await engine.discoverPage(im,initial.corners,{matrix});const locks=[];
 const structured=reconcileStructured(initial,native,[],page,{repairPartialMc:true});
 const merged=reconcileCandidateRegions(structured,native,page,[],q=>locks.push(q));
 counts.push({family:f.family,hardLocks:locks.length,...countAnalysis([{name:'established',result:initial},{name:'native-structured',result:structured},{name:'semantic-reconciled',result:merged}],expected,truth)});
 timing.push({family:f.family,discoveryMs:performance.now()-start});
 const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
 const exactPose=pageTransform(page,f.blank.corners);
 const actualError=(c,t)=>{const a=project(matrix,c.x,c.y),b=project(exactPose,t.x,t.y);return a&&b?dist(a,b):null;};
 // Native discovery yields the seeds, including missing/blocked proposals.
 for(const block of merged.components.filter(b=>b.kind==='nr'))for(const item of block.items){
  const ref=truth.filter(i=>i.kind==='nr').sort((a,b)=>dist(center(a),center(item))-dist(center(b),center(item)))[0];
  if(!ref||dist(center(ref),center(item))>30||item.slots.length!==4)continue;
  const original=all(item);
  for(const condition of ['natural','displaced','manual','corrupt-peers']){
   const seeds=original.map(c=>{
    if(c.symbol==='1'&&condition!=='natural')return {...c,x:c.x+4.5,radius:c.radius*.6,provenance:condition==='manual'?'manual':'observed'};
    if(condition==='corrupt-peers'&&['2','3','4','5'].includes(c.symbol))return {...c,x:c.x+4.5};
    return {...c};
   });
   const baseline=refineRingSet(sample,seeds,item.bounds,c=>c.provenance==='inferred');
   for(const [k,c] of seeds.entries())if(c.symbol==='1'){
    const t=ref.slots[c.column].choices.find(v=>v.symbol==='1');if(!t)continue;
    const time=performance.now(),a=gated(sample,c,seeds,item.bounds),b=gated(sample,c,seeds,item.bounds,{glyph:true});
    sites.push({family:f.family,item:ref.id,column:c.column,condition,seed:actualError(c,t),baseline:actualError(baseline[k],t),geometry:actualError(a.choice,t),fusion:actualError(b.choice,t),geometryStatus:a.status,fusionStatus:b.status,glyph:b.observed?.symbol??null,ms:performance.now()-time});
    if(condition==='manual')assert.deepEqual(b.choice,c);
   }
  }
 }
 const base=merged.components;
 const registration={status:'registered',pageToSource:matrix};
 // The callback returns semantic evidence, not the editor's normalized lock.
 const normalizedLocks=locks.reduce((a,l)=>mergeSemanticLock(a,l),[]);
 const options={blankDraft:true,semanticLocks:normalizedLocks,bank};
 // Counts are only search triggers. Evaluate original and proposed layouts
 // separately; never delete an MC mapping or release a semantic lock.
 const r4=[];
 for(const [label,count] of [['correct',expected],['over',{mc:expected.mc+3,nr:expected.nr+2}],['under',{mc:Math.max(0,expected.mc-3),nr:Math.max(0,expected.nr-2)}]]){
  const start=performance.now(),q=searchCountDiscrepancy({image:im,matrix,page,result:merged,locks:normalizedLocks,expected:count,engine});
  assert(q.windows<=6);assert.equal(q.automaticAcceptance,false);
  const comparisons=q.proposals.map(p=>{
   const a=p.block.items[0],near=truth.filter(i=>i.kind==='nr').sort((x,y)=>dist(center(a),center(x))-dist(center(a),center(y)))[0],matched=near&&dist(center(a),center(near))<=10;
   const actual=all(a),target=matched?all(near):[];
   return {target:matched?near.id:null,complete:matched&&actual.length===target.length&&actual.every((c,k)=>c.symbol===target[k].symbol&&dist(c,target[k])<4),fragmentIds:p.fragmentIds};
  });
  assert(q.proposals.every(p=>q.blockedRegions.every(b=>!((b.x<p.block.bounds.x+p.block.bounds.width)&&(p.block.bounds.x<b.x+b.width)&&(b.y<p.block.bounds.y+p.block.bounds.height)&&(p.block.bounds.y<b.y+b.height)))),'blocked region leaked into alternative');
  r4.push({label,count,windows:q.windows,original:q.original,alternate:q.alternate,remaining:q.remaining,proposals:comparisons,diagnostics:q.diagnostics,newLocks:q.newLocks.length,ms:performance.now()-start});
 }
 // Excluding the whole page is a controlled guard test; no image search.
 const excluded=searchCountDiscrepancy({image:im,matrix,page,result:merged,locks:normalizedLocks,expected:{mc:expected.mc+3,nr:expected.nr+2},engine,exclusions:[{x:0,y:0,width:page.width,height:page.height}]});
 assert.equal(excluded.windows,0,'exclusion must prevent count-driven search');
 const prior=r4.find(v=>v.label==='correct');
 if(f.family==='fresh-3'){
  assert(prior.proposals.some(v=>v.target==='NR1'&&v.complete),'known missing NR must be recovered');
  assert(prior.proposals.every(v=>v.complete),'no unmatched alternative in this frozen fixture');
  assert(prior.remaining.mc!==0,'must not fabricate count agreement');
 }
 assert(r4.filter(v=>v.label!=='correct').every(v=>v.proposals.every(p=>p.complete)),'wrong count produced unmatched alternative');
 console.log('R4_TARGETED '+JSON.stringify({family:f.family,r4}));

 const run=(components,opt=options,g=gray,reg=registration)=>{
  const before=JSON.stringify(components),beforeLocks=JSON.stringify(opt.semanticLocks),start=performance.now(),q=proposeNrReview(g,page,components,reg,opt);
  assert.equal(JSON.stringify(opt.semanticLocks),beforeLocks,'semantic lock mutation');
  assert.equal(JSON.stringify(components),before,'input mutation');assert.equal(q.automaticAcceptance,false);
  assert.deepEqual(q.components.filter(b=>b.kind==='mc'),components.filter(b=>b.kind==='mc'));
  const flatten=c=>c.flatMap(b=>b.items.flatMap(all));
  assert.deepEqual(flatten(q.components).map(c=>c.symbol),flatten(components).map(c=>c.symbol));
  assert.deepEqual(flatten(q.components).filter(c=>c.symbol!=='1'),flatten(components).filter(c=>c.symbol!=='1'));
  return {...q,ms:performance.now()-start};
 };
 const nrItems=c=>c.filter(b=>b.kind==='nr').flatMap(b=>b.items);
 const ones=c=>nrItems(c).flatMap(i=>i.slots.map(s=>s.choices.find(q=>q.symbol==='1')));
 assert.equal(run(base,{semanticLocks:locks}).status,'unavailable');
 assert.equal(run(base,{blankDraft:true}).status,'unavailable');
 assert.equal(run(base,{...options,semanticLocks:[{reviewed:false}]}).status,'unavailable','unlocalized lock must block');
 const clean=run(base);assert.equal(clean.status,'review-only');assert.deepEqual(clean.components,base,'good native geometry changed');
 const displaced=structuredClone(base);for(const c of ones(displaced)){c.x+=4.5;c.radius*=.6;c.provenance='observed';}
 const corrected=run(displaced);assert.equal(corrected.status,'review-only');
 const activeLocks=normalizedLocks.filter(l=>!l.reviewed);
 const isLocked=i=>activeLocks.some(l=>l.bounds.x<i.bounds.x+i.bounds.width&&i.bounds.x<l.bounds.x+l.bounds.width&&l.bounds.y<i.bounds.y+i.bounds.height&&i.bounds.y<l.bounds.y+l.bounds.height);
 for(const i of nrItems(displaced).filter(isLocked)){
  assert.deepEqual(nrItems(corrected.components).find(q=>q.id===i.id),i,'real semantic lock must preserve geometry');
  assert(i.slots.every(s=>!Object.hasOwn(corrected.frames,s.id)),'real semantic lock must withhold frames');
 }
 const manual=structuredClone(displaced);for(const c of ones(manual))c.provenance='manual';
 assert.deepEqual(run(manual).components,manual,'manual geometry changed');
 const corrupt=structuredClone(displaced);for(const i of nrItems(corrupt))for(const s of i.slots)for(const c of s.choices)if(['2','3','4','5'].includes(c.symbol))c.x+=4.5;
 assert.deepEqual(run(corrupt).components,corrupt,'corrupt peers triggered repair');
 const locked=run(displaced,{...options,semanticLocks:nrItems(displaced).map(i=>({bounds:i.bounds,reviewed:false}))});
 assert.deepEqual(locked.components,displaced);assert.equal(Object.keys(locked.frames).length,0);assert.equal(locked.repairs.length,0);
 const far=structuredClone(base);for(const c of ones(far)){c.x+=7;c.provenance='manual';}
 // Independently exercise frame fallback: keep all mispositioned manual rings.
 const fallback=run(far,{...options,bank:null});
 assert.deepEqual(fallback.components,far,'frame fallback must not move manual bubbles');
 const missingCase=f.cases.find(c=>c.name==='missing-header');let missingRejected=null;
 if(missingCase){
  const target=nrItems(f.components)[0].slots.map(s=>s.id);
  const r=run(f.components,{...options,semanticLocks:[],bank:null},toGrayImage(image(missingCase)),{status:'registered',pageToSource:pageTransform(page,missingCase.corners)});
  missingRejected=target.every(id=>!Object.hasOwn(r.frames,id));assert(missingRejected,'missing header admitted');
 }
 convergence.push({family:f.family,sites:ones(displaced).length,lockedItems:nrItems(displaced).filter(isLocked).length,normalizedLocks:normalizedLocks.length,repairs:corrected.repairs.filter(r=>r.status==='repair-proposal').length,cleanFrames:Object.keys(clean.frames).length/4,farFrames:Object.keys(fallback.frames).length/4,robustFrameGroups:fallback.frameDiagnostics.filter(d=>d.path==='robust-axis').length,missingRejected,ms:corrected.ms,repairStatuses:corrected.repairs.map(r=>r.status),frameDiagnostics:fallback.frameDiagnostics,mappingDiagnostics:corrected.mappingDiagnostics});
 for(const shift of [0,2,4,7]){
  const comps=structuredClone(base);
  for(const b of comps.filter(b=>b.kind==='nr'))for(const i of b.items)for(const s of i.slots){const c=s.choices.find(c=>c.symbol==='1');if(c)c.x+=shift;}
  const old=proposeHandwritingBoxes(gray,{page,components:comps},{status:'registered',pageToSource:matrix},{extendedFrame:true});
  const boxes=robustFrames(gray,comps,matrix);
  // Compare source-image rectangle bounds to independent frozen truth (pose differs).
  const ious=[];
  for(const [id,b] of Object.entries(boxes??{})){
   const i=comps.flatMap(b=>b.items).find(i=>i.slots?.some(s=>s.id===id));const col=i.slots.findIndex(s=>s.id===id);
   const ref=truth.filter(q=>q.kind==='nr').sort((a,b)=>dist(center(a),center(i))-dist(center(b),center(i)))[0];if(!ref||dist(center(ref),center(i))>30)continue;
   // Frozen generator stores writing boxes in physical column order on the
   // parent block, without slot IDs. Project both to the same source image
   // and compare bounding rectangles (not exact quadrilateral IoU).
   const refBlock=f.components.find(q=>q.kind==='nr'&&q.items.some(i=>i.id===ref.id));
   const expectedBox=refBlock?.writingBoxes?.[col];
   if(expectedBox){
    const srcBounds=(r,m)=>{const p=[[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]].map(([x,y])=>project(m,x,y));
     if(p.some(v=>!v))return null;const x=Math.min(...p.map(v=>v.x)),y=Math.min(...p.map(v=>v.y));return {x,y,width:Math.max(...p.map(v=>v.x))-x,height:Math.max(...p.map(v=>v.y))-y};};
    const actual=srcBounds(b,matrix),target=srcBounds(expectedBox,exactPose);
    if(actual&&target)ious.push(rectIoU(actual,target));
   }
  }
  frames.push({family:f.family,shift,baseline:old.items.filter(i=>i.status==='proposed').length,candidate:Object.keys(boxes??{}).length/4,ious});
 }
}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const summary=['natural','displaced','manual','corrupt-peers'].map(condition=>{
 const q=sites.filter(s=>s.condition===condition&&Number.isFinite(s.seed));
 const n=q.length;
 return {condition,n,seed:mean(q.map(s=>s.seed)),baseline:mean(q.map(s=>s.baseline)),geometry:mean(q.map(s=>s.geometry)),fusion:mean(q.map(s=>s.fusion)),geometryRepairs:q.filter(s=>s.geometryStatus==='repair-proposal').length,fusionRepairs:q.filter(s=>s.fusionStatus==='repair-proposal').length,glyphObserved:q.filter(s=>s.glyph!==null).length,glyphWrong:q.filter(s=>s.glyph!==null&&s.glyph!=='1').length,regressed:q.filter(s=>s.fusion>s.seed+1).length,meanMs:mean(q.map(s=>s.ms))};
});
const report={scope:'frozen synthetic photos, naturally discovered seeds and automatic pose; controlled additional perturbations; no physical or product qualification',summary,sites,frames,counts,timing,convergence};
writeFileSync(process.argv[2]??'natural-probe.json',JSON.stringify(report,null,2));
console.log('R1_R2_NATURAL '+JSON.stringify(summary));
console.log('R3_NATURAL '+JSON.stringify(frames.map(f=>({...f,meanIoU:mean(f.ious)}))));
console.log('R4_NATIVE '+JSON.stringify(counts.map(({alternatives,...q})=>({...q,alternatives:alternatives?.map(({items,...x})=>x)}))));
console.log('R123_CONVERGENCE '+JSON.stringify(convergence));
assert(convergence.reduce((s,r)=>s+r.repairs,0)>0,'native candidate did not exercise any repairs');
assert(convergence.reduce((s,r)=>s+r.robustFrameGroups,0)>0,'native candidate did not exercise frame fallback');
assert(sites.length>0,'No native NR sites evaluated');
assert(frames.every(f=>f.candidate===0||f.ious.length===4*f.candidate),'Every recovered frame requires four independent geometry comparisons');
