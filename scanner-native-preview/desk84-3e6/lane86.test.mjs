import test from 'node:test'
import assert from 'node:assert/strict'
import {laneFixture} from './pose-fixtures85.mjs'
import {locate} from './unified80.js'
import {inspectTrace,recoverySummary,heldReport} from './diagnostic84.js'
import {diagnostics} from './fresh83.js'
import {register} from '../v73/src/scanner-collective.js'
import {tracedRegister} from './registration-trace85.js'
import {poseEvidence} from './pose-evidence85.js'
import {applyAffine} from '../v73/src/scanner-grid-fit.js'
function run(kind,dx=0,dy=0){
 const {g,model,input}=laneFixture(kind,dx,dy)
 if(kind==='none')locate(g,model,input,{geometryTrace:true})
 else assert.throws(()=>locate(g,model,input,{geometryTrace:true}),/student registration failed/)
 const e=inspectTrace(g.context.recovery,model.blocks)
 assert.equal(e.details.verified,true)
 return {e,t:g.context.recovery}
}
test('two legitimate name rows with different pitches and large separation trigger original veto',()=>{
 const {e}=run('name'),p=e.predictions.find(p=>p.id==='direct'),l=p.lane
 assert.equal(e.details.direct.gate,'extra response lane')
 assert.equal(l.candidateRows,2);assert.equal(l.rows[1].y-l.rows[0].y,250)
 assert.deepEqual(l.rows.map(r=>[r.name,r.response,r.outside,r.blocks]),[[4,0,0,[4]],[4,0,0,[4]]])
 assert.notEqual(l.rows[0].points[1].x-l.rows[0].points[0].x,l.rows[1].points[1].x-l.rows[1].points[0].x)
 assert.ok(l.rows.flatMap(r=>r.points).every(p=>p.selectedDistance>=l.tolerance))
})
test('outside-reference pair still vetoes and no-extra control passes unchanged',()=>{
 const {e}=run('outside')
 assert.deepEqual(e.predictions.find(p=>p.id==='direct').lane.rows.map(r=>[r.outside,r.blocks]),[[4,[]],[4,[]]])
 const control=run('none').e
 assert.equal(control.details.direct.gate,'passed')
 assert.ok(control.predictions.every(p=>!p.lane))
})
test('offset and rotated probe compositions map original coordinates back to measured witness',()=>{
 const {e}=run('name',18,12)
 assert.equal(e.details.direct.gate,'initial row support')
 const witnesses=e.predictions.filter(p=>p.lane)
 assert.ok(witnesses.some(p=>p.id==='offset'));assert.ok(witnesses.some(p=>p.id.startsWith('rotation')))
 for(const p of witnesses)for(const row of p.lane.rows)for(const t of row.points){
  const back=applyAffine(p.matrix,t.original)
  assert.ok(Math.hypot(back.x-t.x,back.y-t.y)<1e-7)
  assert.equal(t.match,'name');assert.ok(t.nearest.distance<1e-6)
  assert.ok(t.selectedDistance>=p.lane.tolerance)
 }
})
test('selected-only fitter can classify known omitted response rows as extra; same authoritative result',()=>{
 const {model,input}=laneFixture('name')
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]}
 const trace={}
 assert.equal(register(layout,input.usable),null)
 assert.equal(tracedRegister(layout,input.usable,trace),null)
 assert.equal(trace.gate,'extra response lane')
 assert.equal(trace.extraLane.rows.flatMap(r=>r.points).length,8)
 const referenceBlocks=model.blocks.map((b,i)=>({...b,block:i+1,kind:'mc'}))
 const e=poseEvidence({rows:layout.mc,reference:referenceBlocks.flatMap(b=>b.rows),referenceBlocks,landmarks:input.usable,pose:{},detailed:{verified:true,direct:trace,offset:{},rotation:{}}},[])
 assert.deepEqual(e.predictions[0].lane.rows.map(r=>[r.response,r.blocks]),[[4,[4]],[4,[4]]])
})
test('both exports contain only categorical/count witness summaries; no coordinates',()=>{
 const {e,t}=run('name'),recovery=recoverySummary(t,e)
 const held=JSON.parse(JSON.stringify(heldReport([{paper:1,status:'Layout mismatch',recovery}])))
 const fresh=JSON.parse(JSON.stringify(diagnostics([{k:0,i:0,p:0,status:'blocked',stage:'registration',registered:false,count:1,pending:[],differences:[],compared:0,recovery}])))
 for(const r of [held.pages[0].recovery,fresh.pages[0].recovery]){
  const lane=r.predictions.find(p=>p.id==='direct').lane
  assert.deepEqual(lane.rows,[{circles:4,name:4,response:0,outside:0,blocks:[4]},{circles:4,name:4,response:0,outside:0,blocks:[4]}])
  assert.doesNotMatch(JSON.stringify(r),/"(matrix|seed|rotationMatrix|x|y|radius|points|inverse|original|nearest|selectedDistance|geometry|tolerance|angle)"\s*:/)
 }
})
