// Controlled paired reader replay. No Mirage import, executable or inference.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createBrowserEngine} from '../../../app/src/cp29/engine.js';
import {pageTransform,proposePageCorners} from '../../../app/src/markerless-registration.js';
import {project,invertProjective} from '../../../app/src/projective.js';
import {enrollLandmarks,proposeLandmarkPose} from './landmarks.mjs';
const folder=resolve('tests/acceptance/m4/fixtures'),read=p=>JSON.parse(readFileSync(p,'utf8')),page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const layouts=read(resolve(folder,'mirage-r4-layouts.json')),completed=read(resolve(folder,'mirage-r4-completed.json')),evidence=read('evidence/product-pages.json'),ocr=read(process.argv[2]);
assert.equal(completed.length,10);assert(ocr.completed&&ocr.browser==='chromium');
const engine=await createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve('app/assets',p)))});
const photo=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024}))});
const layout=new Map(layouts.map(f=>[f.family,f])),rows=[],models=new Map();
for(const f of completed){
 const a=layout.get(f.family),im=photo(a.blank),exact=pageTransform(page,a.blank.corners),inv=invertProjective(exact),estimate=evidence.find(p=>p.family===f.family).matrix;
 // Simulated teacher confirmation: retain only correct recognized text at
 // expected physical locations. Oracle geometry used ONLY for this controlled
 // reference enrollment, not as a student pose or an answer prior.
 const refs=[],p=ocr.rows.find(p=>p.family===f.family);
 for(const arm of p.arms)for(const t of arm.text){
  const m=/^\s*(?:(NR|Response|Numeric)\s*)?([1-9][0-9]{0,2})[.)]?\s*$/i.exec(t.string);if(!m)continue;
  const kind=m[1]?'nr':'mc';if(kind==='nr'?arm.arm!=='rectified-whole':arm.kind!==1)continue;
  const id=(kind==='nr'?'NR':'MC')+m[2],b=a.components.find(b=>b.kind===kind&&b.items.some(i=>i.id===id)),item=b?.items.find(i=>i.id===id);if(!item)continue;
  const [x,y,X,Y]=arm.bounds,[u,v,U,V]=t.bbox;
  const map=(u,v)=>{const s=project(estimate,x+u/1000*(X-x),y+v/1000*(Y-y));return s&&project(inv,s.x,s.y)};
  const qs=[map(u,v),map(U,v),map(u,V),map(U,V)];if(qs.some(q=>!q))continue;
  const xs=qs.map(q=>q.x),ys=qs.map(q=>q.y),bb={x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)},cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;
  if(kind==='mc'){const c=item.choices[0];if(!(cx<c.x-9&&cx>c.x-34&&Math.abs(cy-c.y)<6))continue;}
  else {const w=b.writingBoxes[0];if(!(Math.abs(cx-w.x-w.width*2)<35&&Math.abs(cy-w.y+12)<10))continue;}
  refs.push({id,bounds:bb});
 }
 const components=a.components.map(b=>b.kind==='nr'?{...b,writingBoxes:b.writingBoxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}))}:b);
 const binding=JSON.stringify([f.family,1,components]),ref=enrollLandmarks(im,exact,refs,components,binding);
 assert.equal(proposeLandmarkPose(im,exact,ref,'wrong-revision').reason,'revision-mismatch');
 const model=engine.enroll({reference:im,corners:a.blank.corners,components,referenceMatrix:exact});
 const self=engine.recognize(model,im,{corners:a.blank.corners});models.set(f.family,{model,ref,binding,self:self.status,selfReason:self.reason,refs:refs.length});
 console.log('MIRAGE_R4B_ENROLL '+JSON.stringify({family:f.family,landmarks:ref.landmarks.length,bytes:JSON.stringify(ref).length,self:self.status,reason:self.reason}));
}
function evaluate(q,truth,wrong){
 if(wrong)return {falseAccept:q.status==='research-read'?1:0,retake:q.status!=='research-read'?1:0};
 if(q.status!=='research-read')return {retake:1,correct:0,review:0,wrong:0,withheld:truth.length};
 let correct=0,review=0,incorrect=0;for(const t of truth){const i=q.items.find(i=>i.id===t.id);if(!i||i.review){review++;continue}if((i.answer??'')===(t.rawText??''))correct++;else incorrect++}
 return {retake:0,correct,review,wrong:incorrect,withheld:0};
}
for(const [i,f] of completed.entries()){
 const {model,ref,binding,self,selfReason}=models.get(f.family);
 const wrong=completed[(i+1)%completed.length].scans.find(s=>s.role==='student');
 const scans=[...f.scans,{role:'wrong-form',capture:wrong.capture,truth:[]}];
 for(const s of scans){
  const im=photo(s.capture),isWrong=s.role==='wrong-form';
  // Automatic photo corner estimates only; the oracle corners are not read.
  const t=performance.now(),corners=proposePageCorners(im);
  const baseline=engine.recognize(model,im,{corners}),baseMs=performance.now()-t;
  const start=performance.now(),hint=corners?proposeLandmarkPose(im,pageTransform(page,corners),ref,binding):{status:'unavailable',reason:'page-corners'};
  const landmarkMs=performance.now()-start;
  // Do not override a successful baseline. Attempt a bounded alternate pose
  // only on a retake; every original content, ring, symbol and confidence gate
  // still applies. No relaxation of wrong-layout checks.
  let enriched=baseline,extraMs=0;
  if(baseline.status!=='research-read'&&hint.status==='proposed'){const t=performance.now();enriched=engine.recognize(model,im,{corners:hint.corners});extraMs=performance.now()-t;}
  const row={family:f.family,role:s.role,file:s.capture.file,landmarks:ref.landmarks.length,blankEnrollment:self,blankReason:selfReason,hint,baseline:{...evaluate(baseline,s.truth,isWrong),reason:baseline.reason,ms:baseMs},enriched:{...evaluate(enriched,s.truth,isWrong),reason:enriched.reason,ms:baseMs+landmarkMs+extraMs},landmarkMs,extraMs,mirageCalls:0};rows.push(row);
  writeFileSync('mirage-r4b-results.json',JSON.stringify({rows}));console.log('MIRAGE_R4B_PAGE '+JSON.stringify(row));
 }
}
assert.equal(rows.length,40);
const summary={};for(const role of ['key','student','wrong-form']){
 const a=rows.filter(r=>r.role===role);summary[role]={captures:a.length,proposed:a.filter(r=>r.hint.status==='proposed').length,extraReads:a.filter(r=>r.extraMs>0).length,medianLandmarkMs:[...a.map(r=>r.landmarkMs)].sort((a,b)=>a-b)[Math.floor(a.length/2)],arms:{}};
 for(const arm of ['baseline','enriched']){const sum={};for(const r of a)for(const [k,v] of Object.entries(r[arm]))if(typeof v==='number'&&k!=='ms')sum[k]=(sum[k]??0)+v;summary[role].arms[arm]=sum}
}
writeFileSync('mirage-r4b-results.json',JSON.stringify({completed:true,summary,rows},null,2));console.log('MIRAGE_R4B_SUMMARY '+JSON.stringify(summary));
