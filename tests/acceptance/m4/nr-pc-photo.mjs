// Geometry qualification on existing synthetic photographic fixtures; no user images.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pageTransform,inspectEnrollmentGeometry} from '../../../app/src/markerless-registration.js';
import {readProfileSheet} from '../../../app/src/profile-omr.js';
import {createMarkerlessProfile} from '../../../app/src/profile-authoring.js';
import {toGrayImage} from '../../../app/src/omr-image.js';
import {measureNumericalBlankInk} from '../../../app/src/marks.js';
import {enrollPrintedLandmarks} from '../../../app/src/printed-landmarks.js';
import {enrollSemanticReferences} from '../../../app/src/semantic-registration.js';
import {rectifiedRegion} from '../../../app/src/psa-nr-discovery.js';
import {structuralProposal} from '../../../app/src/psa-nr/structural-recovery.js';
import {auditSites} from '../../../app/src/psa-nr/semantic-corrective.js';
import {resolveSemanticOutput} from '../../../app/src/semantic-review.js';
import {refineReviewSlots,refineEnrollment} from '../../../app/src/nr-metrology.js';
const folder=resolve('tests/acceptance/m4/fixtures');
const {blank,components,cases}=JSON.parse(readFileSync(resolve(folder,'numerical-oracle.json')));
const page={width:612,height:792,orientation:'portrait',units:'pt',origin:'top-left'};
function image(f){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:30000000});return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
const im=image(blank),matrix=pageTransform(page,blank.corners),gray=toGrayImage(im);
const deps={auditSites,extractInterior:()=>null,classify:()=>null};
const result=[];let failures=0;
for(const block of components){
 if(block.kind!=='nr'){result.push(block);continue;}
 const item=block.items[0],cell=(c,s)=>item.slots[c].choices.find(p=>p.symbol===s);
 const exact=[cell(0,'0'),cell(3,'0'),cell(0,'9'),cell(1,'.')];
 let chosen;
 for(const mode of ['box','loose-box','noisy-taps','biased-taps']){
  const b=block.bounds,px=mode==='loose-box'?12:6,py=mode==='loose-box'?22:10;
  const region={x:b.x-px,y:b.y-py,width:b.width+2*px,height:b.height+2*py};
  const {pixels,width,height}=rectifiedRegion(im,matrix,region,3);
  const shifts=mode==='biased-taps'?[[5,-4],[4,3],[-3,4],[4,-3]]:[[3,-3],[-4,2],[3,4],[-3,2]];
  const anchors=mode.endsWith('taps')?exact.map((p,i)=>[(p.x+shifts[i][0]-region.x)*3,(p.y+shifts[i][1]-region.y)*3]):undefined;
  const q=structuralProposal(pixels,width,height,{status:'unresolved'},[],[],{...deps,anchors});
  const m=resolveSemanticOutput(q,region,3);
  if(!m?.slots){console.log(JSON.stringify({id:item.id,mode,status:q.status,reason:q.reason}));failures++;continue;}
  const slots=refineReviewSlots(im,matrix,m.slots,region).map((s,c)=>({...s,id:item.slots[c].id}));
  const pairs=slots.flatMap((s,c)=>s.choices.map(v=>[v,cell(c,v.symbol)]));
  const center=Math.max(...pairs.map(([v,p])=>Math.hypot(v.x-p.x,v.y-p.y))),radius=Math.max(...pairs.map(([v,p])=>Math.abs(v.radius-p.radius)));
  console.log(JSON.stringify({id:item.id,mode,status:q.status,center,radius,pass:center<1.6&&radius<1.5}));
  if(center>=1.6||radius>=1.5)failures++;
  if(mode==='biased-taps')chosen={...block,bounds:region,items:[{...item,bounds:region,slots}]};
 }
 if(chosen)result.push(chosen);
 // High teacher prior cannot establish a grid in a white image.
 const b=block.bounds,region={...b},w=Math.ceil(b.width*3),h=Math.ceil(b.height*3);
 const q=structuralProposal(new Uint8Array(w*h).fill(245),w,h,{status:'unresolved'},[],[],{...deps,anchors:exact.map(p=>[(p.x-b.x)*3,(p.y-b.y)*3])});
 assert.equal(q.status,'unresolved');
}
assert.equal(failures,0,'prior-constrained geometric recovery');
const refined=refineEnrollment(im,matrix,result),calibrated=measureNumericalBlankInk(gray,matrix,refined);
const profile=createMarkerlessProfile({id:'nr-pc',revision:1,name:'NR-PC',page,components:calibrated,printedLandmarks:enrollPrintedLandmarks(gray,matrix,page,calibrated),semanticReferences:enrollSemanticReferences(gray,matrix,calibrated)});
assert.equal(inspectEnrollmentGeometry(gray,profile,matrix,blank.corners).verified,true);
for(const f of cases.filter(f=>['pencil','shifted-nr-row'].includes(f.name))){
 const q=readProfileSheet(image(f),profile,{batch:{profileId:profile.id,revision:1}});
 const exact=f.valid?q.items.filter(i=>i.rawText===f.truth[i.id]).length:null;
 console.log(JSON.stringify({endToEnd:f.name,status:q.status,exact,reasons:q.registration.reasons}));
 if(f.valid){assert.equal(q.status,'read');assert.equal(exact,8);}else{assert.equal(q.status,'retake');assert.equal(q.items.length,0);}
}
