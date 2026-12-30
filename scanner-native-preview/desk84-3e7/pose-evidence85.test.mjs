import test from 'node:test'
import assert from 'node:assert/strict'
import {poseFixture} from './pose-fixtures85.mjs'
import {locate} from './unified80.js'
import {inspectTrace,recoverySummary,heldReport} from './diagnostic84.js'
import {diagnostics} from './fresh83.js'
function run(local){
 const {g,model,input}=poseFixture(local),before=structuredClone(model),points=structuredClone(input)
 assert.throws(()=>locate(g,model,input,{geometryTrace:true}),/student registration failed/)
 const e=inspectTrace(g.context.recovery,model.blocks)
 assert.deepEqual(model,before);assert.deepEqual(input,points)
 return {e,t:g.context.recovery}
}
test('valid affine estimate is rejected only by exact post-fit row gate; hypothesis supports withheld block',()=>{
 const {e}=run(false)
 assert.equal(e.details.verified,true);assert.equal(e.details.direct.gate,'initial row support')
 assert.equal(e.details.offset.gate,'post-fit row support')
 assert.equal(e.details.offset.inner.gate,'passed');assert.equal(e.details.offset.row,14)
 assert.equal(e.details.offset.support,2);assert.equal(e.details.offset.selected,4)
 assert.equal(e.hypothesis.status,'held rows supported');assert.equal(e.hypothesis.heldSupported,40)
 assert.equal(e.hypothesis.heldSelected,40)
 assert.equal(e.predictions.find(p=>p.id==='offset').rows[13].support,2)
 assert.equal(e.predictions.find(p=>p.id==='hypothesis').reference.length,160)
})
test('local displacement contradicts excluded block; remains held',()=>{
 const {e}=run(true)
 assert.equal(e.details.verified,true);assert.equal(e.details.offset.gate,'offset affine rejected')
 assert.equal(e.hypothesis.status,'held rows contradicted')
 assert.equal(e.hypothesis.heldSupported,0);assert.equal(e.hypothesis.heldSelected,40)
})
test('diagnostic held and fresh summaries preserve reason and counts but not matrix/coordinates',()=>{
 const {e,t}=run(false)
 const recovery=recoverySummary(t,e)
 const held=JSON.parse(JSON.stringify(heldReport([{paper:1,status:'Layout mismatch',recovery}])))
 const fresh=JSON.parse(JSON.stringify(diagnostics([{k:0,i:0,p:0,status:'blocked',stage:'registration',registered:false,count:1,pending:[],differences:[],compared:0,recovery}])))
 for(const r of [held.pages[0].recovery,fresh.pages[0].recovery]){
  assert.equal(r.attemptDetails.offset.gate,'post-fit row support')
  assert.equal(r.hypothesis.heldSupported,40)
  assert.equal(r.predictions.find(p=>p.id==='offset').rows[13].support,2)
  assert.doesNotMatch(JSON.stringify(r),/"(matrix|seed|rotationMatrix|x|y|radius|pixels|geometry|angle)"\s*:/)
 }
})
