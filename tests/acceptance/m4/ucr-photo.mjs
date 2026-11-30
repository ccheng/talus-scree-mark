import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createMarkerlessProfile} from '../../../app/src/profile-authoring.js';
import {toGrayImage} from '../../../app/src/omr-image.js';
import {pageTransform,inspectEnrollmentGeometry} from '../../../app/src/markerless-registration.js';
import {measureNumericalBlankInk} from '../../../app/src/marks.js';
import {enrollPrintedLandmarks} from '../../../app/src/printed-landmarks.js';
import {enrollSemanticReferences} from '../../../app/src/semantic-registration.js';
import {readProfileSheet} from '../../../app/src/profile-omr.js';
import {corroborateWriting,proposedWritingBoxes,observePrintedWriting,combineWritingObservations} from '../../../app/src/completed-handwriting.js';
import {loadBank} from '../../../app/src/psa-mc/raster.js';
import {observeHandwriting} from '../../../app/src/cpas-recognition/handwriting.js';
import {guidedObservations,guidedBlockFits} from '../../../app/src/completed-structure.js';
const folder=resolve('tests/acceptance/m4/fixtures'),oracle=JSON.parse(readFileSync(resolve(folder,'cer-oracle.json')));
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
function image(f){return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:30_000_000}))};}
const blank=toGrayImage(image(oracle.blank)),pose=pageTransform(page,oracle.blank.corners);
const components=measureNumericalBlankInk(blank,pose,oracle.components);
const writingBoxes=proposedWritingBoxes(blank,{page,components},{status:'registered',pageToSource:pose});
const profile=createMarkerlessProfile({id:'ucr',revision:1,name:'Synthetic UCR',page,components,writingBoxes,printedLandmarks:enrollPrintedLandmarks(blank,pose,page,components),semanticReferences:enrollSemanticReferences(blank,pose,components)});
assert.equal(inspectEnrollmentGeometry(blank,profile,pose,oracle.blank.corners).verified,true);
console.log('UCR enrolled writing boxes',Object.keys(writingBoxes??{}).length);
for(const [name,manual] of [['localKey',true],['localKey',false],['solidKey',true],['localWrong',true],['localWrong',false],['writingKey',true]]){
 const f=oracle[name],im=image(f),result=readProfileSheet(im,profile,{batch:{profileId:profile.id,revision:1},...(manual?{corners:f.corners}:{})});
 const wrong=result.items.filter(i=>!i.review&&i.rawText!==oracle.answers[i.id]),exact=result.items.filter(i=>i.rawText===oracle.answers[i.id]).length;
 console.log('UCR photo',JSON.stringify({name,manual,status:result.status,path:result.registration.cornerPath,geometry:result.registration.geometry?.supported,best:result.registration.diagnostics?.bestAttempt?.geometry?.supported,guided:result.registration.diagnostics?.guidedRecovery,exact,wrong:wrong.map(i=>i.id)}));
 if(name==='localWrong'){assert.equal(result.status,'retake');assert.equal(result.items.length,0);continue;}
 assert.equal(result.status,'read',name);assert.equal(wrong.length,0,name);assert.ok(exact>=14,name);
 if(name==='localKey'){
   assert.equal(result.registration.cornerPath,'guided-content-fit');assert.equal(result.registration.geometry.supported,224);assert.equal(exact,18);
   const obs=guidedObservations(toGrayImage(im),profile,result.registration.pageToSource);
   assert.ok(obs.length>=120,'actual PSA and marked-ring observations');console.log('UCR observed rings',obs.length);
 }
 if(name==='writingKey'){
   const gate=JSON.parse(readFileSync('app/assets/cpas/handwriting-gate.json')),buf=readFileSync('app/assets/cpas/adapted.f32'),dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
   const weights=Float32Array.from({length:buf.byteLength/4},(_,i)=>dv.getFloat32(i*4,true));
   const meta=JSON.parse(readFileSync('app/assets/psa-mc/glyph-bank.json')),bank=loadBank(meta,new Uint8Array(readFileSync('app/assets/psa-mc/glyph-bank.f32')));
   const gray=toGrayImage(im),matrix=result.registration.pageToSource;
   const perSlot=profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.flatMap(i=>i.slots.map(s=>{
     const box=writingBoxes?.[s.id];if(!box)return {id:s.id,missing:true};
     const h=observeHandwriting(gray,matrix,box,gate,weights),p=observePrintedWriting(gray,matrix,box,bank),joint=combineWritingObservations(h,p);
     return {id:s.id,hwr:h&&{symbol:h.symbol,confidence:h.confidence,gate:h.gate},printed:p,joint:joint&&{symbol:joint.symbol,confident:joint.confident}};
   })));
   console.log('UCR actual symbol evidence',JSON.stringify(perSlot));
   const withWriting=await corroborateWriting(im,profile,result,{writingModel:{gate,weights},printedBank:bank});
   console.log('UCR actual CPAS writing evidence',JSON.stringify(withWriting.items.filter(i=>i.kind==='nr').map(i=>({id:i.id,evidence:i.writingEvidence??null,review:i.review}))));
   assert.deepEqual(withWriting.items.map(i=>i.rawText),result.items.map(i=>i.rawText));
   assert.ok(withWriting.items.every(i=>!i.writingEvidence||['agreement','partial-agreement','partial-advisory','advisory'].includes(i.writingEvidence.status)||i.review));
   assert.equal(withWriting.items.find(i=>i.id==='NR3').writingEvidence?.text,'3142');
   assert.equal(withWriting.items.find(i=>i.id==='NR3').writingEvidence?.status,'agreement');
   assert.ok(withWriting.items.filter(i=>i.writingEvidence?.status==='partial-agreement').length>=2);
 }
}
