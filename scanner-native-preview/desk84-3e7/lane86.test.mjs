import test from 'node:test'
import assert from 'node:assert/strict'
import {laneFixture} from './pose-fixtures85.mjs'
import {makeFixture} from './registration-fixtures84.mjs'
import {locate} from './unified80.js'
import {inspectTrace,recoverySummary,heldReport} from './diagnostic84.js'
import {diagnostics} from './fresh83.js'
import {register,rowCandidates} from '../v73/src/scanner-collective.js'
import {recover} from '../v73/src/scanner-probes-v71.js'
import {recoverRotated} from './rotation-recovery.js'
import {tracedRegister,tracedRecover,tracedRotation} from './registration-trace85.js'
import {applyAffine} from '../v73/src/scanner-grid-fit.js'
function run(kind,dx=0,dy=0){
 const {g,model,input}=laneFixture(kind,dx,dy)
 let out
 if(kind==='outside')assert.throws(()=>locate(g,model,input,{geometryTrace:true}),/student registration failed/)
 else out=locate(g,model,input,{geometryTrace:true})
 const e=inspectTrace(g.context.recovery,model.blocks)
 assert.equal(e.details.verified,true)
 return {e,t:g.context.recovery,out}
}
test('legitimate name rows with unequal pitch: historical direct veto, corrected direct pass',()=>{
 const {model,input}=laneFixture('name')
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]}
 assert.equal(register(layout,input.usable),null)
 const {e,out}=run('name')
 assert.equal(out.registration.method,'template');assert.equal(e.details.direct.gate,'passed')
 assert.ok(e.predictions.every(p=>!p.lane))
})
test('outside-reference pair still vetoes and no-extra control passes unchanged',()=>{
 const {e}=run('outside')
 assert.deepEqual(e.predictions.find(p=>p.id==='direct').lane.rows.map(r=>[r.outside,r.blocks]),[[4,[]],[4,[]]])
 const control=run('none').e
 assert.equal(control.details.direct.gate,'passed')
 assert.ok(control.predictions.every(p=>!p.lane))
})
test('translation: historical offset rejects known name geometry, corrected offset passes',()=>{
 const {model,input}=laneFixture('name',18,12)
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]}
 assert.equal(recover(layout,input.usable),null)
 const {e,out}=run('name',18,12)
 assert.equal(e.details.direct.gate,'initial row support')
 assert.equal(e.details.offset.gate,'passed')
 assert.equal(out.registration.method,'template offset')
})
test('all semantic block types can explain omitted reference rows; no change to fit',()=>{
 const {model,input}=laneFixture('name')
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]}
 const trace={}
 assert.equal(register(layout,input.usable),null)
 assert.equal(tracedRegister(layout,input.usable,trace),null)
 assert.equal(trace.gate,'extra response lane')
 const original=layout.mc.flat()
 const control=tracedRegister(layout,original,{})
 for(const kind of ['mc','nr','wr','name']){
  const blocks=model.blocks.map((b,i)=>({...b,kind:i===3?kind:b.kind}))
  const fit=tracedRegister(layout,input.usable,{},blocks.flatMap(b=>b.rows.flat()))
  assert.deepEqual(fit,control)
 }
})
test('held and fresh exports preserve true outside-reference witness without coordinates',()=>{
 const {e,t}=run('outside'),recovery=recoverySummary(t,e)
 const held=JSON.parse(JSON.stringify(heldReport([{paper:1,status:'Layout mismatch',recovery}])))
 const fresh=JSON.parse(JSON.stringify(diagnostics([{k:0,i:0,p:0,status:'blocked',stage:'registration',registered:false,count:1,pending:[],differences:[],compared:0,recovery}])))
 for(const r of [held.pages[0].recovery,fresh.pages[0].recovery]){
  const lane=r.predictions.find(p=>p.id==='direct').lane
  assert.deepEqual(lane.rows,[{circles:4,name:0,response:0,outside:4,blocks:[]},{circles:4,name:0,response:0,outside:4,blocks:[]}])
  assert.doesNotMatch(JSON.stringify(r),/"(matrix|seed|rotationMatrix|x|y|radius|points|inverse|original|nearest|selectedDistance|geometry|tolerance|angle)"\s*:/)
 }
})
test('historical latent defect: intact long name rows pass, 4/5-circle fragments fail with same reference and pose',()=>{
 const {model,input}=laneFixture('name')
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]},fit=layout.mc.flat()
 const name=Array.from({length:2},(_,i)=>Array.from({length:8},(_,j)=>({x:1000+j*45,y:310+i*200,radius:10})))
 const complete=[...fit,...name.flat()]
 const fragmented=[...fit,...name.flatMap((row,i)=>row.slice(0,i?5:4))]
 assert.equal(rowCandidates(name.flat()).length,0)
 assert.deepEqual(rowCandidates(fragmented.slice(fit.length)).map(r=>r.points.length),[4,5])
 assert.ok(register(layout,complete))
 assert.equal(register(layout,fragmented),null)
 assert.deepEqual(tracedRegister(layout,fragmented,{},complete),register(layout,complete))
})
test('rotation-only recovery applies identical rotation and offset to full reference',()=>{
 const {model}=makeFixture({long:true,radius:6})
 const layout={mc:model.blocks[0].rows,nr:[]},sites=layout.mc.flat()
 const name=Array.from({length:2},(_,i)=>Array.from({length:4},(_,j)=>({x:700+j*32,y:280+i*150,radius:6}))).flat()
 const complete=[...sites,...name]
 const cx=sites.reduce((s,p)=>s+p.x,0)/sites.length,cy=sites.reduce((s,p)=>s+p.y,0)/sites.length
 const angle=.018,m=[Math.cos(angle),-Math.sin(angle),cx-cx*Math.cos(angle)+cy*Math.sin(angle),Math.sin(angle),Math.cos(angle),cy-cx*Math.sin(angle)-cy*Math.cos(angle),0,0,1]
 const transform=p=>({...p,...applyAffine(m,p)})
 const points=complete.map(transform)
 assert.equal(register(layout,points),null);assert.equal(recover(layout,points),null)
 assert.equal(recoverRotated(layout,points),null)
 const trace={}
 const pose=tracedRotation(layout,points,trace,complete)
 assert.ok(pose);assert.equal(trace.gate,'passed')
 assert.deepEqual(pose,recoverRotated(layout,sites.map(transform)))
 // The identical name-shaped pair is still rejected when not on the reference.
 assert.equal(tracedRotation(layout,points,{},sites),null)
})
test('reference-aware surplus check still rejects a real extra pair even with known name geometry',()=>{
 const {model,input}=laneFixture('name')
 const layout={mc:model.blocks.slice(0,3).flatMap(b=>b.rows),nr:[]}
 const complete=model.blocks.flatMap(b=>b.rows.flat())
 const extra=Array.from({length:2},(_,i)=>Array.from({length:4},(_,j)=>({x:950+j*36,y:850+i*90,radius:10}))).flat()
 const trace={}
 assert.equal(tracedRegister(layout,[...input.usable,...extra],trace,complete),null)
 assert.equal(trace.gate,'extra response lane')
 assert.equal(trace.extraLane.rows[0].points[0].x,950)
})
