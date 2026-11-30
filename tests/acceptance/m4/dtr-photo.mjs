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
