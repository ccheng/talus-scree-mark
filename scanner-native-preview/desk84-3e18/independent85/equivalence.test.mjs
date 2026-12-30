import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFixture,cases} from './fixtures.mjs'
import {locate as oldLocate} from '../../desk83/unified80.js';
import {locate as currentLocate} from '../../desk84-3e3/unified80.js';
import {locate as newLocate} from '../unified80.js';
import {analyse as oldAnalyze} from '../../desk83/held83.js';
import {analyse as currentAnalyze} from '../../desk84-3e3/held83.js';
import {analyse as newAnalyze} from '../held83.js';

const expected={
 direct:'template',offset:'template offset',rotation:'template rotation',
 'rotation with offset':'template rotation','failure far translation':'Layout mismatch. student registration failed',
 'failure missing landmarks':'Layout mismatch. student registration failed',
 'failure sparse landmarks':'Layout mismatch. student registration failed',
 '306 reference positions':'template','306 positions, weak rows':'Layout mismatch. student registration failed',
 'partial single-row loss':'template'
}
const result=(loc,opts,geometryTrace)=>{
 const {g,model,input}=makeFixture(opts);
 let decision; const original=structuredClone(model)
 try {let blocks=loc(g,model,input,{geometryTrace});decision={method:blocks.registration.method,blocks}}
 catch(e){decision={method:e.message}}
 assert.deepEqual(model,original,'registration must not mutate profile')
 return {decision,trace:g.context.recovery};
}
function image(opts) {
 const {g,model}=makeFixture(opts); const pixels=new Uint8ClampedArray(g.width*g.height*4);
 for(let i=0;i<g.values.length;i++){pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=g.values[i];pixels[i*4+3]=255}
 return {im:{width:g.width,height:g.height,pixels},model};
}
const coreTrace=t=>Object.fromEntries(['source','referenceSites','fitSites','landmarks','compatible','nearbySites','weakRows','stop','anchors','method','projected'].map(k=>[k,t[k]]))
const coreReport=r=>Object.fromEntries(['savedReason','status','method','detected','inspectionRequired','recoveredSites','geometryCheck','expected','width','height','candidates','textRejected'].map(k=>[k,r[k]]))
const prohibited=new Set(['x','y','radius','matrix','seed','geometry','reference','landmarks','points','origin','nearest','pitch','nearbyRuns','pixels','identity','answer','marks','name','coords','coordinates','ocr'])
function privacy(v,path='report'){
 if(!v||typeof v!=='object')return;
 for(const [k,val] of Object.entries(v)){
  if(prohibited.has(k)) {
   // names and landmarks may be simple counts in legacy diagnostics, not coordinate arrays.
   assert.ok(typeof val==='number'|| typeof val==='boolean', 'disallowed private object: '+path+'.'+k)
  }
  privacy(val,path+'.'+k)
 }
}
for(const [label,opts] of cases){
 test('full registration outcome / exact recognized geometry: '+label,()=>{
  const old=result(oldLocate,opts,true),current=result(currentLocate,opts,true),candidate=result(newLocate,opts,true),normal=result(newLocate,opts,false);
  assert.equal(old.decision.method,expected[label]??'Layout mismatch. student registration failed');
  assert.deepEqual(current.decision,old.decision);
  assert.deepEqual(candidate.decision,old.decision);
  assert.deepEqual(normal.decision,old.decision);
  assert.deepEqual(coreTrace(candidate.trace),coreTrace(old.trace));
  assert.deepEqual(coreTrace(normal.trace),coreTrace(old.trace));
  if(label.startsWith('306')){assert.equal(candidate.trace.referenceSites,306);assert.equal(candidate.trace.fitSites,256)}
  assert.deepEqual(candidate.trace.geometry.attempts,old.trace.geometry.attempts);
  assert.deepEqual(candidate.trace.geometry.pose,old.trace.geometry.pose);
  assert.equal(candidate.trace.geometry.detailed?.verified,true,'shadow stages must match authoritative returns');
  const detailed=candidate.trace.geometry.detailed;
  assert.equal(detailed.direct.gate==='passed',old.trace.geometry.attempts.direct);
  assert.equal(detailed.offset.gate==='passed',old.trace.geometry.attempts.offset);
  assert.equal(detailed.rotation.gate==='passed',old.trace.geometry.attempts.rotation);
  if(!old.trace.geometry.attempts.offsetAttempted)assert.equal(detailed.offset.gate,'not attempted');
  if(!old.trace.geometry.attempts.rotationAttempted)assert.equal(detailed.rotation.gate,'not attempted');
  if(label==='compact global shear affine gate')assert.equal(detailed.direct.gate,'affine bounds');
  if(label==='compact local row affine residual')assert.notEqual(detailed.direct.gate,'affine bounds','local distortion should not be falsely labelled coherent affine bound failure');
 });
 test('real synthetic raster replay: '+label,()=>{
  const {im,model}=image(opts);const modelBefore=structuredClone(model);
  const o=oldAnalyze(im,model,'Layout mismatch'),c=currentAnalyze(im,model,'Layout mismatch'),n=newAnalyze(im,model,'Layout mismatch');
  assert.deepEqual(coreReport(c.report),coreReport(o.report));
  assert.deepEqual(coreReport(n.report),coreReport(o.report));
  assert.deepEqual(model,modelBefore,'read-only replay preserves saved profile');
  assert.equal(n.report.status,(expected[label]??'failure').startsWith('template')?'Layout registered during replay':'Layout mismatch')
  privacy(n.report)
 });
}
