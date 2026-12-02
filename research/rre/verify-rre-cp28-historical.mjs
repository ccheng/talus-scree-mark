// CP28 retrospective regression: original CP26b/CP27a fixtures only.
// No fixture truth enters enrollment or recognition; no new tuning or acceptance changes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createReferenceEngine,pin,enginePin} from './cp28-reference-engine.mjs';
const [root,folder,output]=process.argv.slice(2).map(x=>resolve(x)),engine=await createReferenceEngine(root);
function image(f){const bytes=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:2600**2*4});assert.equal(bytes.length,f.width*f.height*4);return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(bytes)};}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp26b-registration-manifests.json'))),rows=[];
assert.equal(manifests.length,3);
for(const {family,blank,alternate,components,cases} of manifests){
 const enrollment=engine.enroll({reference:image(blank),corners:blank.corners,components,alternate:image(alternate),alternateCorners:alternate.corners});
 for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
  const t=performance.now(),q=engine.recognize(enrollment,photo,{corners:mode==='manual'?f.corners:null,handwriting:false});
  const ms=Math.round(performance.now()-t),admitted=q.status==='research-read',byId=new Map(q.items.map(i=>[i.id,i]));
  const items=components.flatMap(b=>b.items.map(i=>{const v=byId.get(i.id);return {id:i.id,kind:i.kind,truth:f.truth?.[i.id]??null,unsafe:f.review?.[i.id]??null,answer:v?.answer??null,review:v?.review??true,p:v?.p??null};}));
  const row={family,condition:f.name,mode,valid:f.valid,admitted,reason:q.reason??null,ms,items};rows.push(row);console.log('CP28H_CASE '+JSON.stringify(row));
 }}
}
assert.equal(rows.length,150);
function score(data){
 const z={validScans:0,validAdmitted:0,invalidScans:0,invalidAdmitted:0,wholeEligible:0,wholeExact:0,mc:{correct:0,wrong:0,review:0,notAdmitted:0,unsafeWithheld:0,unsafeAccepted:0},nr:{correct:0,wrong:0,review:0,notAdmitted:0,unsafeWithheld:0,unsafeAccepted:0}};
 for(const r of data){
  if(!r.valid){z.invalidScans++;z.invalidAdmitted+=Number(r.admitted);continue;}
  z.validScans++;z.validAdmitted+=Number(r.admitted);let exact=true,eligible=!r.items.some(i=>i.unsafe);
  if(eligible)z.wholeEligible++;
  for(const i of r.items){const key=i.unsafe?(i.review||!r.admitted?'unsafeWithheld':'unsafeAccepted'):!r.admitted?'notAdmitted':i.review?'review':i.answer===i.truth?'correct':'wrong';z[i.kind][key]++;if(key!=='correct')exact=false;}
  if(eligible&&exact)z.wholeExact++;
 }
 return z;
}
const summary={pin,enginePin,all:score(rows),families:Object.fromEntries(manifests.map(m=>[m.family,score(rows.filter(r=>r.family===m.family))])),conditions:Object.fromEntries([...new Set(rows.map(r=>r.condition))].map(name=>[name,score(rows.filter(r=>r.condition===name))])),unsafeAccepted:rows.filter(r=>r.valid&&r.admitted).flatMap(r=>r.items.filter(i=>i.unsafe&&!i.review).map(i=>({family:r.family,condition:r.condition,mode:r.mode,id:i.id,kind:i.kind,category:i.unsafe,answer:i.answer,p:i.p})))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP28H_SUMMARY '+JSON.stringify(summary));
