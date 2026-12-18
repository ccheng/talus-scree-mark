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
