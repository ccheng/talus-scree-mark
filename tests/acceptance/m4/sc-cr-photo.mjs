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
import {proposeContentPoses} from '../../../app/src/content-registration.js';
const folder=resolve('tests/acceptance/m4/fixtures'),oracle=JSON.parse(readFileSync(resolve(folder,'cer-oracle.json')));
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
function image(f){return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:30_000_000}))};}
const blank=toGrayImage(image(oracle.blank)),pose=pageTransform(page,oracle.blank.corners);
const components=measureNumericalBlankInk(blank,pose,oracle.components);
const profile=createMarkerlessProfile({id:'sc-cr',revision:1,name:'Synthetic print change',page,components,printedLandmarks:enrollPrintedLandmarks(blank,pose,page,components),semanticReferences:enrollSemanticReferences(blank,pose,components)});
assert.equal(inspectEnrollmentGeometry(blank,profile,pose,oracle.blank.corners).verified,true);
for(const name of ['key','shiftedKey','shiftedStudent','shiftedWrong']){
 const f=oracle[name],im=image(f),gray=toGrayImage(im);
 for(const manual of [true,false]){
  const start=performance.now(),result=readProfileSheet(im,profile,{batch:{profileId:profile.id,revision:1},...(manual?{corners:f.corners}:{})});
  const wrong=result.items.filter(i=>!i.review&&i.rawText!==oracle.answers[i.id]);
  const exact=result.items.filter(i=>i.rawText===oracle.answers[i.id]).length;
  console.log(JSON.stringify({name,manual,status:result.status,path:result.registration.cornerPath,reasons:result.registration.reasons,content:result.registration.diagnostics?.contentRecovery,exact,wrong:wrong.map(i=>i.id),ms:Math.round(performance.now()-start)}));
  if(name==='shiftedWrong'){assert.equal(result.status,'retake');assert.equal(result.items.length,0);}
  else {assert.equal(result.status,'read');assert.equal(wrong.length,0);assert.ok(exact>=14);if(name.startsWith('shifted'))assert.equal(result.registration.cornerPath,'content-fit');}
 }
}
