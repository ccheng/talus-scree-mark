import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const folder=resolve('tests/acceptance/m4/fixtures'),oracle=JSON.parse(readFileSync(resolve(folder,'cer-oracle.json')));
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
function image(f){return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:30_000_000}))};}
async function engine(root){
 const load=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
 const [{createMarkerlessProfile},{toGrayImage},{pageTransform,inspectEnrollmentGeometry},{measureNumericalBlankInk},{enrollPrintedLandmarks},{enrollSemanticReferences},{readProfileSheet}]=await Promise.all(['profile-authoring.js','omr-image.js','markerless-registration.js','marks.js','printed-landmarks.js','semantic-registration.js','profile-omr.js'].map(load));
 const blank=toGrayImage(image(oracle.blank)),pose=pageTransform(page,oracle.blank.corners),components=measureNumericalBlankInk(blank,pose,oracle.components);
 // Split the MC columns into single-question components to approximate the
 // actual structured discovery topology reported in the PO diagnostics.
 const individual=components.flatMap(b=>b.kind==='mc'?b.items.map(i=>({...b,id:b.id+'-'+i.id,bounds:i.bounds,items:[i]})):[b]);
 const profile=createMarkerlessProfile({id:'dtr',revision:1,name:'Synthetic DTR',page,components:individual,printedLandmarks:enrollPrintedLandmarks(blank,pose,page,individual),semanticReferences:enrollSemanticReferences(blank,pose,individual)});
 assert.equal(inspectEnrollmentGeometry(blank,profile,pose,oracle.blank.corners).verified,true);
 return {profile,read:readProfileSheet};
}
const candidate=await engine(process.cwd()),baseline=process.env.DTR_BASELINE_ROOT?await engine(process.env.DTR_BASELINE_ROOT):null;
function run(e,f,manual){
 const result=e.read(image(f),e.profile,{batch:{profileId:'dtr',revision:1},...(manual?{corners:f.corners}:{})});
 const exact=result.items.filter(i=>i.rawText===oracle.answers[i.id]&&!i.review).length;
 const wrong=result.items.filter(i=>!i.review&&i.status==='single'&&i.rawText!==oracle.answers[i.id]).map(i=>i.id);
 return {status:result.status,geometry:result.registration.geometry?.supported??0,exact,wrong,path:result.registration.cornerPath,reasons:result.registration.reasons,identity:result.registration.diagnostics?.guidedRecovery?.filter(r=>r.stage==='identity'),semantic:result.registration.diagnostics?.semanticIdentity?.status,landmarks:result.registration.diagnostics?.printedLandmarks?.status,stages:result.registration.diagnostics?.guidedRecovery?.filter(r=>r.stage.startsWith('dtr')).map(r=>({stage:r.stage,supported:r.supported,verified:r.verified}))??[]};
}
let totals={candidateRegistered:0,baselineRegistered:0,candidateExact:0,baselineExact:0};
for(const name of ['dtrKey075','dtrStudent075','dtrWrong075','dtrKey10','dtrStudent10','dtrWrong10']){
 const f=oracle[name];assert.ok(f,name);
 // Manual corners are the controlled comparison, automatic is additionally
 // exercised for the moderate key and the wrong-layout control.
 for(const manual of name==='dtrKey075'||name==='dtrWrong075'?[true,false]:[true]){
  const c=run(candidate,f,manual),b=baseline?run(baseline,f,manual):null;
  console.log('DTR photo',JSON.stringify({name,manual,candidate:c,baseline:b}));
  if(name.includes('Wrong')){assert.equal(c.status,'retake',name);continue;}
  assert.equal(c.wrong.length,0,name+' confident wrong answers');
  if(c.status==='read'){totals.candidateRegistered++;assert.ok(c.exact>=14,name+' exact response floor');}
  if(b?.status==='read')totals.baselineRegistered++;
  totals.candidateExact+=c.exact;totals.baselineExact+=b?.exact??0;
 }
}
console.log('DTR comparative totals',JSON.stringify(totals));
assert.equal(totals.candidateRegistered,5,'All valid deformed photographic paths must register');
assert.ok(totals.candidateExact>=70,'At least 14/18 exact automatic responses per path on average');
if(baseline){
 assert.ok(totals.candidateRegistered>=totals.baselineRegistered,'DTR worsened registration on controlled fixture');
 assert.ok(totals.candidateExact>=totals.baselineExact,'DTR worsened exact automatic recognition');
}

/* R4 opt-in partial review characterization. The exact same raster is used
 * with and without review authorization. Hard wrong layouts must never yield
 * any suggested answers, even when review is requested. */
const {confirmPartialStudentReview}=await import('../../../app/src/profile-omr.js');
const {gradeScan,templateSnapshot,addDecision}=await import('../../../app/src/grading.js');
const f=oracle.r4Partial;
const opt={batch:{profileId:'dtr',revision:1},corners:f.corners};
const denied=candidate.read(image(f),candidate.profile,opt);
const partial=candidate.read(image(f),candidate.profile,{...opt,allowPartialStudent:true});
console.log('R4 damaged-row comparison',JSON.stringify({ordinary:denied.status,review:partial.status,geometry:partial.registration.geometry?.supported,identity:partial.registration.diagnostics?.documentIdentity,semantic:partial.registration.diagnostics?.semanticIdentity?.status,reasons:partial.registration.reasons,verified:partial.registration.verifiedRegionIds,items:partial.items.map(i=>({id:i.id,raw:i.rawText,review:i.review}))}));
assert.equal(denied.status,'retake');
assert.equal(partial.status,'partial','valid incomplete sheet must have a usable progressive review pathway');
assert.equal(partial.registration.authorization,'student-review-only');
assert.ok(partial.items.length>0);
assert.ok(partial.items.every(i=>i.id!=='MC5'&&(i.review||i.status!=='single'||i.rawText===oracle.answers[i.id])));
const review=confirmPartialStudentReview(partial,candidate.profile),template=templateSnapshot(candidate.profile),key={template,answers:oracle.answers};
let scan={template,observation:review,history:[]};
assert.equal(gradeScan(scan,key).status,'provisional');assert.ok(gradeScan(scan,key).pending>=1);
for(const item of gradeScan(scan,key).items.filter(i=>i.pending))scan=addDecision(scan,item.id,'correct',oracle.answers[item.id]);
assert.equal(gradeScan(scan,key).status,'final');assert.equal(gradeScan(scan,key).score,18);
for(const name of ['dtrWrong075','dtrWrong10']){
 const f=oracle[name],r=candidate.read(image(f),candidate.profile,{batch:opt.batch,corners:f.corners,allowPartialStudent:true});
 assert.equal(r.status,'retake',name+' cannot authorize partial grading');assert.equal(r.items.length,0);
}
console.log('PASS R4 progressive real-raster review and incorrect-layout controls');

// R5 local correction: genuine independent photograph, labelled anchors,
// previous global pose displaced within the safe sub-pitch search radius.
const {pageTransform,retryKeyNrRegion}=await import('../../../app/src/markerless-registration.js');
const {project}=await import('../../../app/src/projective.js');
const {readRetriedKeyNr}=await import('../../../app/src/profile-omr.js');
const keyPhoto=oracle.key, keyImage=image(keyPhoto), trueMatrix=pageTransform(page,keyPhoto.corners);
const b=candidate.profile.components.find(b=>b.items[0].id==='NR3');
const slots=b.items[0].slots,sites=[[0,'0'],[3,'0'],[3,'9'],[0,'9']].map(([i,s])=>slots[i].choices.find(c=>c.symbol===s));
const anchors=sites.map(c=>project(trueMatrix,c.x,c.y));
const wrongMatrix=trueMatrix.map((v,i)=>i%3===2?v+trueMatrix[i-2]*2.2:v);
const registration={reasons:['response-geometry'],diagnostics:{pagePose:{corners:keyPhoto.corners},bestAttempt:{transform:wrongMatrix,refinedBlocks:[]}}};
const options={registration,blockId:b.id,anchors};
const fit=retryKeyNrRegion(keyImage,candidate.profile,options);
console.log('R5 real raster local NR fit',JSON.stringify({status:fit?.status,geometry:fit?.geometry}));
assert.equal(fit?.status,'review','correct four labelled centers must verify local NR grid');
const read=readRetriedKeyNr(keyImage,candidate.profile,options);
assert.equal(read.items.length,1);assert.equal(read.items[0].id,'NR3');
assert.ok(read.items[0].review||read.items[0].rawText===oracle.answers.NR3,'never confidently read wrong NR after local alignment');
const shifted=sites.map(c=>project(trueMatrix,c.x,c.y+11.4));
assert.equal(retryKeyNrRegion(keyImage,candidate.profile,{...options,anchors:shifted}),null,'one-row alias must not be accepted');
assert.equal(retryKeyNrRegion(keyImage,candidate.profile,{...options,anchors:[anchors[1],anchors[0],anchors[3],anchors[2]]}),null,'mirrored tap sequence rejected');
console.log('PASS R5 local NR retry, one-row alias and mirrored anchor controls');

// R5 P7-like mixed key: real raster, no specialist digit enrollment,
// synthetic oracle text-center observations (the separate browser test
// exercises actual OCR). This isolates the registration/admission logic.
const refs=candidate.profile.components.flatMap(b=>b.items.map(i=>{
 const q=i.kind==='mc'?{x:i.choices[0].x-21,y:i.choices[0].y}:{x:i.slots[0].choices[0].x+21.15,y:111};
 return {key:i.kind==='mc'?'number:'+i.id.slice(2):'nr:'+i.id.slice(2),bounds:{x:q.x-4,y:q.y-4,width:8,height:8}};
}));
const r5Profile={...candidate.profile,semanticReferences:[],documentReferences:refs};
function r5Options(f){
 const pose=pageTransform(page,f.corners);
 return {batch:opt.batch,corners:f.corners,allowPartialKey:true,documentEvidence:refs.map(r=>({key:r.key,...project(pose,(r.bounds.x+4)*.98+7,(r.bounds.y+4)*1.06-37)}))};
}
const r5=candidate.read(image(oracle.r5PartialKey),r5Profile,r5Options(oracle.r5PartialKey));
console.log('R5 progressive key real raster',JSON.stringify({status:r5.status,authorization:r5.registration.authorization,geometry:r5.registration.geometry?.supported,progressive:r5.registration.diagnostics?.progressiveKey,identity:r5.registration.diagnostics?.documentIdentity,items:r5.items.map(i=>({id:i.id,raw:i.rawText,review:i.review}))}));
assert.equal(r5.status,'partial','R5 valid incomplete key should offer partial suggestions');
assert.ok(r5.items.length>=14,'most independently witnessed questions should be available');
assert.ok(r5.items.every(i=>i.id!=='NR3'&&(i.review||i.status!=='single'||i.rawText===oracle.answers[i.id])),'no wrong automatic key suggestions');
const r5Wrong=candidate.read(image(oracle.dtrWrong075),r5Profile,r5Options(oracle.dtrWrong075));
console.log('R5 wrong layout with matching labels',JSON.stringify({status:r5Wrong.status,reasons:r5Wrong.registration.reasons,geometry:r5Wrong.registration.geometry,progressive:r5Wrong.registration.diagnostics?.progressiveKey}));
assert.equal(r5Wrong.status,'retake','wrong layout must not be accepted even when printed labels match');
assert.equal(r5Wrong.items.length,0);
console.log('PASS R5 progressive key on actual synthetic photographic raster and matching-text wrong layout');
