// Replay actual frozen source photographs through the integrated R8 product
// pipeline. Reference labels are constructed only after the engine decisions.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {toGrayImage} from '../../app/src/omr-image.js';
import {project,invertProjective} from '../../app/src/projective.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {discoverBlankLayout} from '../../app/src/layout-discovery.js';
import {createBrowserEngine} from '../../app/src/cp29/engine.js';
import {reconcileStructured} from '../../app/src/psa-structured.js';
import {reconcileCandidateRegions} from '../../app/src/cp29/discovery.js';
import {mergeSemanticLock} from '../../app/src/semantic-review.js';
import {proposeNrReview} from '../../app/src/cp29/nr-convergence.js';
import {discoverR8,loadR8Models,flattenGroups} from '../../app/src/r8/discovery.js';
import {planR8Review} from '../../app/src/r8/review.js';
import {inspectEnrollmentGeometry} from '../../app/src/markerless-registration.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {candidateConflict} from '../../app/src/r8/arbitration.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const folder=resolve('tests/acceptance/m4/fixtures'),read=name=>JSON.parse(readFileSync(resolve(folder,name),'utf8'));
const familiar=read('cp27b-registration-manifests.json').filter(f=>/^fresh-[123]$/.test(f.family)).map(f=>({...f,split:'regression'}));
const fixtures=[...read('r8-layouts.json'),...familiar,...['r8b','r8c','r8d','r8e','r8j'].flatMap(k=>read(k+'-layouts.json'))].filter(f=>!['train','train2','cal','cal2'].includes(f.split));
assert.equal(fixtures.length,41);
const load=async path=>new Uint8Array(readFileSync(resolve('app/assets',path))),engine=await createBrowserEngine({load}),models=await loadR8Models(load);
const image=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024}))});
const pages=[],rows=[];
for(const f of fixtures){
 const im=image(f.blank),gray=toGrayImage(im),initial=discoverBlankLayout(im,page,undefined,{}),matrix=initial.poseDiagnostics?.transform??pageTransform(page,initial.corners);
 assert(matrix&&initial.corners?.length===4,f.family+' pose failed');
 // Count metadata models teacher-declared assessment scope, not a physical
 // truth filter. The candidate algorithm never sees oracle sites or labels.
 const expected={mc:f.components.filter(b=>b.kind==='mc').flatMap(b=>b.items).length,nr:f.components.filter(b=>b.kind==='nr').flatMap(b=>b.items).length};
 const native=await engine.discoverPage(im,initial.corners,{matrix}),rawLocks=[],structured=reconcileStructured(initial,native,[],page,{repairPartialMc:true}),merged=reconcileCandidateRegions(structured,native,page,[],q=>rawLocks.push(q)),locks=rawLocks.reduce((a,l)=>mergeSemanticLock(a,l),[]);
 const repair=proposeNrReview(gray,page,merged.components,{status:'registered',pageToSource:matrix},{blankDraft:true,semanticLocks:locks,bank:models.bank}),components=repair.components??merged.components;
 let evidence;
 const started=performance.now(),result=await discoverR8({image:im,matrix,page,result:{...merged,components},semanticLocks:locks,exclusions:[],expected,engine,models,onEvidence:v=>evidence=v});
 assert.equal(result.status,'review',f.family+': '+result.reason);assert.equal(result.automaticAcceptance,false);assert(result.originalPreserved);assert(evidence);
 assert(evidence.alternatives.every(a=>a.teacherSelectionRequired&&!a.automaticAcceptance));
 assert(!evidence.reviewGroups.some((g,i)=>evidence.reviewGroups.some((h,j)=>i!==j&&candidateConflict(g,h))),f.family+' overlapping final review groups');
 // Actual review transaction (no state mutation) is separately checked for
 // each visible alternative. The synthetic probe uses a free identifier to
 // avoid consulting fixture labels during feasibility decisions.
 const activeLocks=(result.newLocks??[]).reduce((a,l)=>mergeSemanticLock(a,l),locks),accessible=[];
 for(const [i,a] of evidence.alternatives.entries()){
  try{
   const prefix=a.kind==='nr'?'NR':'MC',ids=new Set(components.flatMap(b=>b.items.map(i=>i.id)));let number=1;while(ids.has(prefix+number))number++;
   // A uniquely overlapping item of the same type retains its proposed
   // number; actual teacher choice remains an explicit UI step.
   const hit=flattenGroups(components).filter(g=>g.kind===a.mapping.kind&&candidateConflict(g,a.mapping));
   const id=hit.length===1&&new RegExp('^'+prefix+'[1-9][0-9]*$').test(hit[0].id)?hit[0].id:prefix+number;
   const plan=planR8Review({alternative:a,blocks:components,kept:new Set(),locks:activeLocks,exclusions:[],page,itemId:id,newBlockId:'r8-probe-'+i});
   if(a.kind==='nr'){
    const witness=inspectEnrollmentGeometry(gray,{page,components:plan.next},matrix,initial.corners).blocks.find(b=>b.id===plan.targetBlock.id);
    if(!witness?.verified||witness.inFrame===false)throw Error('enrollment geometry');
    if(a.mapping.frames?.length!==4||a.mapping.frames.some(f=>!f))throw Error('four writing frames not yet available');
    const frames=validatedWritingBoxes(Object.fromEntries(plan.item.slots.map((s,j)=>[s.id,a.mapping.frames[j]])),page,plan.next);
    if(!frames||plan.item.slots.some(s=>!frames[s.id]))throw Error('writing frame validation');
   }
   accessible.push({index:i,accessible:true,manualPrintedReview:plan.requiresExplicitPrintedReview});
  }catch(error){accessible.push({index:i,accessible:false,reason:String(error.message??error)});}
 }
 // Scoring-only reconstruction of fixture ground truth in the estimated
 // page frame, copied from the pinned R8j export convention.
 const exact=pageTransform(page,f.blank.corners),inverse=invertProjective(matrix),truth=[],truthFrames=[];
 for(const b of f.components)for(const i of b.items)for(const c of (i.choices??i.slots.flatMap(s=>s.choices))){
  const p=project(exact,c.x,c.y),q=p&&project(inverse,p.x,p.y);
  if(q)truth.push({x:q.x,y:q.y,radius:c.radius,kind:i.kind==='mc'?1:2,item:i.id,symbol:c.symbol,slot:i.slots?.findIndex(s=>s.choices.includes(c))??-1});
 }
 if(['qualification','r8j_fresh'].includes(f.split))for(const b of f.components.filter(b=>b.kind==='nr'))for(const i of b.items){
  const boxes=(b.writingBoxes??[]).map(box=>{
   const corners=[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>{const p=project(exact,x,y);return project(inverse,p.x,p.y);});
   const xs=corners.map(q=>q.x),ys=corners.map(q=>q.y);return {x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
  });truthFrames.push({id:i.id,boxes});
 }
 pages.push({family:f.family,split:f.split,matrix,truth,truthFrames,invalidPrint:f.invalidPrint??[]});
 rows.push({family:f.family,split:f.split,native:flattenGroups(components,repair.frames),...evidence,accessible,ms:performance.now()-started,automaticAcceptance:false});
 // Preserve the baseline frame map for paired scoring (the runtime's own
 // candidate plan starts from the actual draft without teacher-confirmed frames).
 rows.at(-1).native=flattenGroups(components,repair.frames);
 console.log('R8_PRODUCT_CORPUS_PAGE '+JSON.stringify({family:f.family,counts:result.counts,accessible:accessible.filter(a=>a.accessible).length,ms:rows.at(-1).ms}),{});
}
writeFileSync(process.argv[2],JSON.stringify(pages));writeFileSync(process.argv[3],JSON.stringify(rows));
console.log('R8_PRODUCT_CORPUS_COMPLETE '+JSON.stringify({pages:rows.length,automaticAcceptance:false}));
