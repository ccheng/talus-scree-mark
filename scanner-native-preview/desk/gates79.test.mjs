import test from 'node:test'
import assert from 'node:assert/strict'
import {makeTemplate,provisional} from './batch76.js'
import {applyReview} from '../v73/src/scanner-supervised-v73.js'
import {independentHand} from '../v73/src/scanner-collective-writing.js'
import {fitProjective,project,invertProjective} from '../v73/src/projective.js'
import {createCamera} from '../v73/src/camera.js'
import {workingDimensions} from '../v73/src/image.js'
const t=makeTemplate({mc:[],nr:[[]]}),key='1.20'
function grade(value,hand,allowed=true){
 const reading={mc:[],nr:[{value,hand}]}
 return {reading,grade:provisional(t,{NR1:key},reading,allowed)}
}
test('A proposal cannot award credit or bypass a hold',()=>{
 const hand={status:'uncertain',sequences:{v73:{top:key},character:{top:key},stack:{word:key}}}
 const p=grade('9999',hand)
 assert.equal(p.grade.pending,0)
 assert.equal(p.grade.score,0)
 const conflict=grade('9999',{status:'verified',aligned:true,value:'1111'})
 assert.equal(conflict.grade.pending,1)
 assert.equal(p.grade.items[0].points,0)
 assert.ok(applyReview(conflict,0,key,t.items[0],key))
 assert.equal(conflict.grade.score,1)
 const held=grade(key,{value:key,status:'verified',aligned:true},false)
 assert.equal(held.grade.items[0].points,0)
 assert.equal(applyReview(held,0,key,t.items[0],key),false)
})
test('independent representations never splice, decimal and trailing zero matter',()=>{
 const verified=value=>({value,status:'verified',aligned:true})
 assert.equal(grade('9.20',verified(key)).grade.pending,1)
 assert.equal(grade(key,verified('1.29')).grade.pending,1)
 const p=grade('9.20',verified('1.29'))
 assert.equal(p.grade.pending,1)
 assert.ok(applyReview(p,0,'1.2 ',t.items[0],key))
 assert.equal(p.grade.score,0)
})
test('conflicting raw read blocks independentHand verification',()=>{
 const word=rawText=>({status:'single',rawText})
 const v={handwritingPoseA:word(key),handwritingPoseB:word(key),tinyHandEnhancedConsensus:word(key)}
 assert.equal(independentHand(v).value,key)
 assert.equal(independentHand({...v,tinyHandRawA:word('1.28')}).status,'conflict')
})
test('legacy projective mapping round trips independent interior points',()=>{
 const src=[{x:0,y:0},{x:500,y:0},{x:500,y:700},{x:0,y:700}]
 const warp=[1,.08,34,-.06,1,70,.0002,.0001,1]
 const m=fitProjective(src,src.map(p=>project(warp,p.x,p.y)))
 for(const [x,y] of [[30,30],[220,400],[450,630]]){
  const p=project(m,x,y),q=project(warp,x,y),r=project(invertProjective(m),p.x,p.y)
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<1e-5&&Math.hypot(r.x-x,r.y-y)<1e-5)
 }
})
test('camera cancellation releases late stream and working raster remains bounded',async()=>{
 let ready,stops=0
 const cam=createCamera({addEventListener(){}},()=>{},{
  getUserMedia:()=>new Promise(resolve=>{ready=resolve})
 })
 const opening=cam.open()
 cam.close()
 ready({getTracks:()=>[{stop(){stops++}}]})
 await opening
 assert.equal(stops,1)
 assert.equal(cam.state,'closed')
 assert.deepEqual(workingDimensions(4000,3000),{width:2400,height:1800})
})
