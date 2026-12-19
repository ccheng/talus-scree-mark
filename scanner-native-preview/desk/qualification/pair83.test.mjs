import test from 'node:test'
import assert from 'node:assert/strict'
import {compareRuns,privateReport,verification,safeSummary} from './pair83.js'
const item=(id,value,pending=false,points=1)=>({id,value,pending,points,audit:{crop:'data:image/png;base64,TEST'}})
const page=(items,status='automatic',i=0)=>({k:0,i,p:0,count:items.length,pairIds:items.map(t=>t.id),pairItems:items,status,ref:[0,i+1]})
test('pair inventory, newly accepted/withheld, changed wrong answer despite same score, and unchanged',()=>{
 const before={pages:[page([item('MC1','A'),item('MC2','B',true),item('MC3','C',false,0),item('NR1','123 '),item('MC4','D')])]}
 const after={pages:[page([item('MC1','A',true),item('MC2','B'),item('MC3','D',false,0),item('NR1','123 '),item('MC4','D',false,0)])]}
 const c=compareRuns(before,after)
 assert.deepEqual(c.counts,{total:5,automaticBefore:4,automaticAfter:4,newlyAccepted:1,newlyWithheld:1,changedReading:1,changedScoreOnly:1,heldStatusChanged:0,changedWithheldProposal:0,unchanged:1})
 const reference=new Map([[c.rows[0].key,'A'],[c.rows[1].key,'B'],[c.rows[2].key,'D'],[c.rows[3].key,null]])
 assert.deepEqual(verification(c,reference),{checked:3,beforeCorrect:1,beforeAccepted:2,afterCorrect:2,afterAccepted:2,unreadable:1})
 assert.equal(privateReport(c,reference).rows.length,4)
})
test('held pages preserve the inventory and can become accepted',()=>{
 const p=page([item('MC1','A'),item('MC2','B')],'blocked')
 p.pairItems=[]
 const a={pages:[p]},b={pages:[page([item('MC1','A'),item('MC2','B')])]}
 assert.equal(compareRuns(a,b).counts.newlyAccepted,2)
})
test('missing, duplicate, source mismatch, changed mapping and missing accepted reading fail closed',()=>{
 const p=page([item('MC1','A')]),a={pages:[p]}
 for(const other of [{...p,pairItems:[]},{...p,pairIds:['MC2']},{...p,ref:[2,1]},{...p,pairItems:[item('MC1',null)]}]){
  assert.throws(()=>compareRuns(a,{pages:[other]}))
 }
 assert.throws(()=>compareRuns(a,{pages:[p,p]}))
})
test('partition all 450 responses across 30 pages, including a blocked page',()=>{
 const make=(phase)=>({pages:Array.from({length:30},(_,i)=>{const count=i<15?29:1,items=Array.from({length:count},(_,j)=>item('MC'+(j+1),'A',phase===0&&i===0&&j<6||phase===1&&i===1&&j<16));const p=page(items,i===29?'blocked':'automatic',i);if(i===29)p.pairItems=[];return p})})
 const c=compareRuns(make(0),make(1))
 assert.equal(c.counts.total,450);assert.equal(c.counts.newlyAccepted,6);assert.equal(c.counts.newlyWithheld,16);assert.equal(c.counts.automaticAfter,c.counts.automaticBefore-10)
})

test('withheld candidate changes remain visible, blank MC is canonical, shareable counts omit evidence',()=>{
 const before={pages:[page([item('MC1','',false,0),item('MC2','B',true)])]}
 const after={pages:[page([item('MC1',' ',false,0),item('MC2','D',true)])]}
 const c=compareRuns(before,after)
 assert.equal(c.counts.unchanged,1)
 assert.equal(c.counts.changedWithheldProposal,1)
 const r=safeSummary(c,new Map([[c.rows[0].key,' ']]))
 assert.equal(r.verification.afterCorrect,1)
 assert.equal(r.changedResponseVerification.checked,0)
 assert.ok(!JSON.stringify(r).includes('TEST'))
 assert.ok(!JSON.stringify(r).includes('MC1'))
 assert.ok(!JSON.stringify(r).includes('Paper'))
 assert.equal(privateReport(c,new Map()).rows[0].referenceStatus,'unverified')
})

test('OMR-only reports do not mix evidence modes or report excluded handwriting as a failure',()=>{
 const a={pages:[page([item('MC1','A')])],evidenceMode:'omr-only'}
 assert.throws(()=>compareRuns(a,{pages:a.pages}),/evidence modes/)
 const report=safeSummary(compareRuns(a,a),new Map())
 assert.equal(report.evidenceMode,'omr-only')
 assert.equal(report.handwriting,undefined)
})
