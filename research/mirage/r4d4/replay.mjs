import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createBrowserEngine} from '../../../app/src/cp29/engine.js';
import {pageTransform,proposePageCorners} from '../../../app/src/markerless-registration.js';
import {enrollLandmarks,proposeLandmarkPose} from '../r4b/landmarks.mjs';
import {proposeDeformation} from './deformation.mjs';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},dir=resolve('tests/acceptance/m4/fixtures/r4d4'),read=p=>JSON.parse(readFileSync(p,'utf8')),layouts=read(resolve(dir,'layouts.json')),completed=read(resolve(dir,'completed.json'));
assert.equal(completed.length,12);
const engine=await createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve('app/assets',p)))});
const photo=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(dir,f.file)],{maxBuffer:32*1024*1024}))});
const rows=[];
function score(q,truth,wrong){
 if(wrong)return {retake:Number(q.status!=='research-read'),falseAccept:Number(q.status==='research-read')};
 if(q.status!=='research-read')return {retake:1,correct:0,review:0,wrong:0,withheld:truth.length};
 let correct=0,review=0,incorrect=0;
 for(const t of truth){const a=q.items.find(i=>i.id===t.id);assert(a);if(a.review)review++;else if((a.answer??'')===(t.rawText??''))correct++;else incorrect++;}
 return {retake:0,correct,review,wrong:incorrect,withheld:0};
}
for(const [idx,f] of completed.entries()){
 const a=layouts.find(a=>a.family===f.family),components=a.components.map(b=>b.kind==='nr'?{...b,writingBoxes:b.writingBoxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}))}:b);
 const blank=photo(a.blank),m=pageTransform(page,a.blank.corners),binding=JSON.stringify([f.family,1,components]),model=engine.enroll({reference:blank,corners:a.blank.corners,components});
 const landmarks=enrollLandmarks(blank,m,a.confirmedLabels,components,binding);
 assert.equal(proposeDeformation(blank,m,model,landmarks,'wrong').reason,'revision-mismatch');
 const other=completed[(idx+1)%completed.length].scans.find(s=>s.role==='ordinary');
 for(const s of [...f.scans,{...other,role:'wrong-form',truth:[]}]){
  const im=photo(s.capture),wrong=s.role.startsWith('wrong-'),t=performance.now(),corners=proposePageCorners(im),baseline=engine.recognize(model,im,{corners}),baseMs=performance.now()-t;
  let global=baseline,smooth=baseline,globalMs=baseMs,smoothMs=baseMs,globalHint={status:'not-needed'},smoothHint={status:'not-needed'};
  if(baseline.status!=='research-read'&&corners){
   const m=pageTransform(page,corners);
   let start=performance.now();globalHint=proposeLandmarkPose(im,m,landmarks,binding);
   if(globalHint.status==='proposed')global=engine.recognize(model,im,{corners:globalHint.corners});
   globalMs+=performance.now()-start;
   start=performance.now();const proposed=proposeDeformation(im,m,model,landmarks,binding);
   if(proposed.status==='proposed')smooth=engine.recognize(model,proposed.image,{corners:proposed.corners});
   const {image,corners:virtualCorners,...meta}=proposed;smoothHint=meta;smoothMs+=performance.now()-start;
  }
  const row={family:f.family,role:s.role,mirageCalls:0,globalHint,smoothHint,baseline:{...score(baseline,s.truth,wrong),reason:baseline.reason,ms:baseMs},global:{...score(global,s.truth,wrong),reason:global.reason,ms:globalMs},smooth:{...score(smooth,s.truth,wrong),reason:smooth.reason,ms:smoothMs},baselineGeometry:baseline.provenance?.geometry?.map(g=>({id:g.id,available:g.available,unobserved:g.unobserved,displaced:g.displaced,strong:g.strong,sites:g.sites}))};
  rows.push(row);writeFileSync('mirage-r4d4-results.json',JSON.stringify({rows}));
  console.log('MIRAGE_R4D4_PAGE '+JSON.stringify({family:row.family,role:row.role,baseline:row.baseline,global:row.global,smooth:row.smooth,globalStatus:globalHint.status,smoothStatus:smoothHint.status,smoothReason:smoothHint.reason}));
 }
}
assert.equal(rows.length,72);
const summary={};for(const role of ['ordinary','mild','strong','wrong-row','wrong-block','wrong-form']){
 const a=rows.filter(r=>r.role===role);summary[role]={captures:a.length,globalProposals:a.filter(r=>r.globalHint.status==='proposed').length,smoothProposals:a.filter(r=>r.smoothHint.status==='proposed').length,reasons:{},arms:{}};
 for(const r of a){const k=r.smoothHint.reason??r.smoothHint.status;summary[role].reasons[k]=(summary[role].reasons[k]??0)+1;}
 for(const arm of ['baseline','global','smooth']){const sum={};for(const r of a)for(const [k,v] of Object.entries(r[arm]))if(typeof v==='number'&&k!=='ms')sum[k]=(sum[k]??0)+v;const times=a.map(r=>r[arm].ms).sort((a,b)=>a-b);summary[role].arms[arm]={...sum,medianMs:times[Math.floor(times.length/2)]};}
}
const gate={};for(const arm of ['global','smooth']){
 const recovered=rows.filter(r=>!r.role.startsWith('wrong-')&&r.baseline.retake&&!r[arm].retake),newWrong=recovered.reduce((n,r)=>n+r[arm].wrong,0),falseAccept=rows.filter(r=>r.role.startsWith('wrong-')).reduce((n,r)=>n+r[arm].falseAccept,0);
 gate[arm]={recovered:recovered.length,newWrong,falseAccept,passes:recovered.length>0&&newWrong===0&&falseAccept===0};
}
writeFileSync('mirage-r4d4-results.json',JSON.stringify({completed:true,summary,gate,rows},null,2));console.log('MIRAGE_R4D4_SUMMARY '+JSON.stringify(summary));console.log('MIRAGE_R4D4_GATE '+JSON.stringify(gate));
