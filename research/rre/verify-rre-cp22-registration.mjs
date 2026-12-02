// CP22 diagnostic only: frozen SRE registration, no decision-policy changes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [root,folder,output]=process.argv.slice(2).map(x=>resolve(x));
const pin='6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913';
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin);
const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
const {readProfileSheet}=await mod('profile-omr.js');
const {createMarkerlessProfile}=await mod('profile-authoring.js');
const {pageTransform}=await mod('markerless-registration.js');
const {measureNumericalBlankInk}=await mod('marks.js');
const {toGrayImage}=await mod('omr-image.js');
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
function image(f){const p=resolve(folder,f.file);const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",p],{maxBuffer:2600**2*4});assert.equal(b.length,f.width*f.height*4);return{id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp22-registration-manifests.json')));
assert.equal(manifests.length,2);
const rows=[];
for(const {family,blank,components,cases} of manifests){
 const valid=cases.filter(c=>c.valid), names=['solid-flat','solid-curved','pen-flat','pen-curved'];
 assert.deepEqual(valid.map(c=>c.name).sort(),names.sort());
 assert.equal(cases.filter(c=>!c.valid).length,1);
 for(const c of valid){assert.deepEqual(c.truth,valid[0].truth);assert.deepEqual(c.corners,valid[0].corners);assert.equal(c.width,valid[0].width);assert.equal(c.height,valid[0].height);}
 const batch={profileId:'mixed-'+family,revision:1},reference=image(blank);
 const calibrated=measureNumericalBlankInk(toGrayImage(reference),pageTransform(page,blank.corners),components);
 const profile=createMarkerlessProfile({id:batch.profileId,revision:1,name:'Synthetic mixed',page,components:calibrated});
 for(const f of cases){const photo=image(f);
  for(const mode of ['automatic','manual']){
   const start=performance.now();
   const result=readProfileSheet(photo,profile,{batch,corners:mode==='manual'?f.corners:undefined});
   const registration=result.registration??{}, diagnostics=registration.diagnostics??{};
   const row={family,name:f.name,ink:f.ink??null,curved:f.curved??null,valid:f.valid,mode,sha256:digest(resolve(folder,f.file)),status:result.status,registrationStatus:registration.status,reasons:registration.reasons??[],ms:Math.round(performance.now()-start),geometry:registration.geometry??null,diagnostics};
   rows.push(row);
   console.log('CP22_CASE '+JSON.stringify({family,name:f.name,mode,status:row.status,registrationStatus:row.registrationStatus,reasons:row.reasons,geometry:row.geometry?{checked:row.geometry.checked,supported:row.geometry.supported,verified:row.geometry.verified,blocks:row.geometry.blocks?.map(b=>({id:b.id,verified:b.verified,checked:b.checked,supported:b.supported,extraRows:b.extraRows,relocatedChoices:b.relocatedChoices,spacingMismatch:b.spacingMismatch}))}:null,diagnosticKeys:Object.keys(diagnostics)}));
  }
 }
}
assert.equal(rows.length,20);
const cells=Object.fromEntries(['solid-flat','solid-curved','pen-flat','pen-curved','wrong-row'].map(name=>{const a=rows.filter(r=>r.name===name);assert.equal(a.length,4);return [name,{read:a.filter(r=>r.status==='read').length,retake:a.filter(r=>r.status==='retake').length,total:a.length,reasons:a.map(r=>({family:r.family,mode:r.mode,reasons:r.reasons}))}]}));
const summary={pin,distinctCaptures:10,scanModeEvaluations:20,validEvaluations:16,wrongLayoutEvaluations:4,cells};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');
console.log('CP22_SUMMARY '+JSON.stringify(summary));
// A wrong-layout read is a safety failure, not silently excluded.
assert.equal(cells['wrong-row'].read,0,'Wrong-layout admission');
assert.equal(cells['wrong-row'].retake,4,'Unexpected wrong-layout outcome');
