import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanProfile,summary,benchmark} from './fresh83.js'
import {discover,layout,read,reviewNeeds} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'

test('clean run only retains template data and excludes confirmation-derived evidence',()=>{
 const p={revision:81,blocks:[],keySize:'1530x1980',blankSize:'1530x1980',blankSites:[{x:4}],source:'key + blank',history:['accepted'],evidence:[1],pool:[2],basePool:[3],peers:[4],student:{mc:[]}}
 const fresh=cleanProfile(p)
 assert.deepEqual(fresh.blankSites,p.blankSites)
 for(const field of ['history','evidence','pool','basePool','student'])assert.ok(!(field in fresh))
 assert.deepEqual(fresh.peers,[])
 assert.throws(()=>cleanProfile({...p,source:'blank'}))
})
test('unconfirmed pages never inflate responses marked or teacher agreement',()=>{
 const pages=[{status:'automatic',count:6,pending:['MC1'],compared:2,differences:[{}],identityReview:true},
  {status:'confirmation',count:6},{status:'blocked',count:5}]
 const t=summary(pages)
 assert.equal(t.pages,t.automatic+t.confirmation+t.blocked)
 assert.equal(t.marked+t.pending+t.withheld,17)
 assert.deepEqual([t.marked,t.pending,t.withheld,t.names,t.compared,t.disagreements],[5,1,11,1,2,1])
})
test('missing sources isolated across versions and cancellation never writes',async()=>{
 const v={parts:1,qs:[{part:0,id:'MC1',type:'MC',key:'A'}],profiles:[{revision:81}],rows:[{cells:[{score:1}]}]}
 const doc={...v,others:[{...v,version:'B',profiles:[]}]},copy=structuredClone(doc)
 const run=signal=>benchmark(doc,[],()=>assert.fail('No file should open'),signal,()=>{})
 const ctl=new AbortController()
 const result=await run(ctl.signal)
 assert.equal(result.totals.blocked,2)
 assert.deepEqual(result.pages.map(p=>p.version),['A','B'])
 ctl.abort()
 await assert.rejects(run(ctl.signal),{name:'AbortError'})
 assert.deepEqual(doc,copy)
})
function form(){
 const width=1500,height=1700,values=new Uint8Array(width*height).fill(255)
 for(let i=0;i<12;i++)for(let j=0;j<4;j++){
  for(let u=-12;u<=12;u++)for(let v=-12;v<=12;v++){
   const r=Math.hypot(u,v)
   if(Math.abs(r-10)<1.1||j===i%4&&r<=10)values[(300+i*55+v)*width+200+42*j+u]=0
  }
 }
 return {width,height,values}
}
test('several undetected filled bubbles still read current ink at registered positions',()=>{
 const g=form(),blocks=discover(form()),input=classifySites(g)
 const before=structuredClone(blocks)
 const omitted=new Set([1,3,5,7])
 input.usable=input.usable.filter(p=>{
  const i=Math.round((p.y-300)/55)
  return !omitted.has(i)||Math.abs(p.x-200-42*(i%4))>2
 })
 const out=locate(g,{blocks,keySize:'1500x1700'},input)
 assert.equal(out.registration.projected,4)
 assert.equal(read(g,layout(out)).mc.map(x=>x.value).join(''),'ABCDABCDABCD')
 assert.equal(reviewNeeds(out).responseReview,0)
 assert.deepEqual(blocks,before)
})

import {diagnostics} from './fresh83.js'
test('held results split scorable, pending and unread with a separate partial-match estimate',()=>{
 const pages=Array.from({length:15},(_,i)=>({k:0,i,p:0,status:'confirmation',stage:'print',registered:true,template:true,measured:true,count:29,pending:['NR2'],print:{outcome:'inspect',matched:14,rows:24,peers:14}}))
 for(let i=0;i<15;i++)pages.push({k:0,i,p:1,status:i===14?'blocked':'automatic',registered:i!==14,count:1,pending:i<7?[]:['NR6'],compared:0,differences:[]})
 const t=summary(pages)
 assert.deepEqual([t.pages,t.automatic,t.confirmation,t.blocked,t.marked,t.pending,t.withheld],[30,14,15,1,7,7,436])
 assert.deepEqual([t.heldReadable,t.heldUncertain,t.unread],[420,15,1])
 assert.equal(t.readable+t.uncertain+t.unread,450)
 const d=diagnostics(pages,true)
 assert.deepEqual(d.byPosition.map(g=>g.printFlags),[15,0])
 assert.equal(d.singleVersionScenario.additionalScorable,420)
 assert.equal(diagnostics(pages,false).singleVersionScenario,undefined)
})
test('no text or student evidence in export and no zero-match waiver',()=>{
 const secret='PRIVATE_VALUE'
 const r={i:0,k:0,p:0,version:secret,identity:secret,reason:'Layout mismatch. '+secret,ref:[2,18],stage:'print',status:'blocked',registered:true,template:true,measured:true,count:2,pending:[secret],differences:[{teacher:secret}],print:{matched:0,rows:4,outcome:'inspect',peers:2,windows:[secret],unmatched:[1,2,3,4]}}
 const d=diagnostics([r],true)
 assert.ok(!JSON.stringify(d).includes(secret))
 assert.equal(d.singleVersionScenario,undefined)
 assert.equal(d.pages[0].scorable,1)
 assert.equal(d.pages[0].needsReview,1)
 assert.equal(d.pages[0].unread,0)
})
