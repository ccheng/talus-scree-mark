import test from 'node:test'
import assert from 'node:assert/strict'
import {match,saved,recheck} from './nr-order.js'
import {makeTemplate,provisional} from './batch76.js'
import {applyReview} from './review82.js'
const t=makeTemplate({mc:[],nr:[{},{}]})
const q={type:'NR',id:'NR1',key:'1213',anyOrder:true}
const keys=saved([q,{...q,id:'NR2',anyOrder:false}])
function grade(v,identity=true){return provisional(t,keys,{mc:[],nr:[v,v]},identity)}
test('per question, original preserved and held pages protected',()=>{
 const g=grade({value:'3211'})
 assert.equal(g.score,1);assert.equal(g.items[0].effective,'3211')
 assert.equal(g.items[1].pending,false)
 assert.equal(grade({value:'3211'},false).items[0].points,0)
})
test('match multiplicity, zeros, missing digits and decimal exclusion',()=>{
 for(const v of ['1223','112 ','1.23','    ','12?3','11230'])assert.equal(match(q.key,v,true),false)
 assert.equal(match('1230','0123',true),true)
 assert.equal(match('321 ','213 ',true),true)
 assert.equal(match('1234','4321',false),false)
})
test('independent verified handwriting only and teacher review',()=>{
 const v={value:'1233',hand:{value:'3112',status:'verified',aligned:true}}
 assert.equal(grade(v).pending,2)
 const g=grade(v)
 assert.equal(g.score,0)
 assert.equal(applyReview({grade:g,reading:{nr:[v]}},0,'3112',t.items[0],q.key,true),true)
 assert.equal(g.score,1)
 assert.equal(grade({value:'3112',reason:'multiple'}).score,0)
})
test('recheck preserves overrides, holds and ambiguous readings',()=>{
 for(const extra of [{method:'Teacher override'},{held:true},{unresolved:true}]){
  const c={score:0,value:'3112',...extra};recheck(c,q);assert.equal(c.score,0)
 }
})
import {decision} from './nr-order.js'
test('dual NR confirmation handles distinct sources, blanks and incomplete decisions',()=>{
 const key={key:'5217'}
 assert.equal(decision(key,'5216','5216').score,0)
 assert.equal(decision(key,'5216','').score,null)
 assert.equal(decision(key,'5216','5217').score,1)
 assert.equal(decision(key,'5217','').score,1)
 assert.equal(decision(key,'','5217').score,1)
 assert.equal(decision(key,'5216','3217').score,0)
 assert.equal(decision(key,'____','____').score,0)
 assert.ok(decision(key,'.123','5217').error)
 assert.equal(decision(q,'3112','').score,1)
})
test('resolved leading zero is legal for any-order digits only',()=>{
 const data={value:undefined,reason:'format',slots:[...'0123'].map(value=>({value}))}
 const single=makeTemplate({mc:[],nr:[{}]})
 const run=(anyOrder,entry=data)=>provisional(single,saved([{...q,key:'1230',anyOrder}]),{mc:[],nr:[entry]},true).items[0]
 assert.equal(run(true).points,1)
 assert.equal(run(false).pending,true)
 assert.equal(run(true,{...data,slots:[{reason:'multiple'},...data.slots.slice(1)]}).pending,true)
})
test('a sole confirmed source returns to review when an any-order match stops matching',()=>{
 const c={method:'Teacher transcription',originalBubble:'',confirmedBubble:'3112',score:1}
 recheck(c,{...q,anyOrder:false})
 assert.equal(c.score,null)
 recheck(c,q)
 assert.equal(c.score,1)
})

import {selectNR} from './nr-order.js'
const four=value=>[...value].map(value=>({value}))
const single=makeTemplate({mc:[],nr:[{}]})
const run=(entry,key='1234',unordered=false)=>provisional(single,saved([{...q,key,anyOrder:unordered}]),{mc:[],nr:[entry]},true)
test('correctness never controls which complete representation is selected',()=>{
 for(const status of ['uncertain','no frame','unavailable','conflict','verified',undefined]){
  const entry={value:'1234',slots:four('1234'),hand:status?{status,value:'1234',aligned:true}:undefined}
  for(const key of ['1234','4321']){
   const g=run(entry,key)
   assert.equal(g.pending,0);assert.equal(g.score,Number(key==='1234'))
   assert.equal(g.items[0].nrEvidence,'bubbles')
  }
 }
 for(const key of ['1234','4321','9999']){
  const g=run({value:'1234',hand:{status:'verified',aligned:true,value:'4321'}},key)
  assert.equal(g.pending,1);assert.equal(g.score,0)
 }
})
test('complete verified writing may resolve uncertain ink, never missing geometry, double marks or blanks',()=>{
 const hand={status:'verified',aligned:true,value:'1234'}
 const entry={reason:'uncertain',slots:[{reason:'uncertain'},...four('234')],hand}
 for(const key of ['1234','1711']){
  const g=run(entry,key)
  assert.equal(g.pending,0);assert.equal(g.score,Number(key==='1234'))
  assert.equal(g.items[0].effective,'1234');assert.equal(g.items[0].nrEvidence,'handwriting')
 }
 for(const e of [{...entry,slots:[{reason:'uncertain'},...four('711')]},{value:'    '},{reason:'multiple'},{reason:'missing'},{reason:'format'},{...entry,unreadable:true},
  {...entry,slots:[{reason:'multiple'},...four('711')]},{...entry,hand:{status:'uncertain',value:'1234'}},
  {...entry,hand:{status:'verified',aligned:true,value:'1?34'}}])
  assert.equal(run({hand,...e}).pending,1)
})
test('four slots, explicit trailing blanks, unordered keys and saved conflicts',()=>{
 assert.equal(run({value:'123 '},'123 ').score,1)
 assert.equal(run({value:'1.2 '},'1.20').score,0)
 assert.equal(run({value:'1.2 '},'1.20').pending,0)
 assert.equal(run({reason:'format',slots:four('0123')},'1111',true).pending,0)
 assert.equal(selectNR({value:'1234',slots:four('1235')}).method,'review')
 const c={nrEvidence:'review',score:null,value:'3112',method:'review'}
 recheck(c,q);assert.equal(c.score,null)
})
import {alignedHand} from './nr-order.js'
const glyph=label=>({cnn:[[label,.99],[label,.99]],tiny:[[label,.99,'glyph'],[label,.99,'glyph']]})
function partial(label='3'){
 const slots=four('4321')
 slots[1]={reason:'uncertain',fractions:Array(11).fill(.05)}
 return {reason:'uncertain',slots,hand:{aligned:true,status:'uncertain',slots:[null,glyph(label),null,glyph('1')]}}
}
test('partial handwriting resolves a single column independently of credit',()=>{
 const e=partial()
 assert.deepEqual(selectNR(e),{value:'4321',sources:['OMR','OCR','OMR','both'],method:'fused'})
 for(const key of ['4321','1234']){
  const g=run(e,key)
  assert.equal(g.pending,0);assert.equal(g.score,Number(key==='4321'))
  assert.equal(g.items[0].effective,'4321')
  const c={nrEvidence:'fused',edit:'4321'}
  recheck(c,{key});assert.equal(c.score,g.score)
 }
 e.slots[1].reason='missing'
 assert.equal(selectNR(e).value,'4321')
 assert.equal(selectNR(partial('.')).value,'4.21')
 assert.equal(selectNR(partial('.'),true).method,'review')
})
test('veto conflicting glyphs, competing ink, weak votes, unsafe projections and invalid words',()=>{
 for(const change of [
  e=>e.hand.slots[0]=glyph('5'),e=>e.hand.slots[1].tiny.push(['7',.96,'glyph']),
  e=>e.hand.slots[1].cnn[1][1]=.70,e=>e.slots[1].reason='multiple',
  e=>e.slots[1].fractions[4]=.61,e=>e.slots[1].spatial={gray:[.17]},
  e=>e.unreadable=true,e=>e.hand.aligned=false,e=>e.slots[2].value=' ',
  e=>e.slots[1].veto='unverified sample'
 ]){const e=partial();change(e);assert.equal(selectNR(e).method,'review')}
})
test('require direct ordered box correspondence',()=>{
 const cells=Array.from({length:42},(_,i)=>({x:100+(i-2)*30,y:200}))
 const regions=Array.from({length:4},(_,j)=>({x:88+j*30,y:110,width:24,height:40}))
 const check=h=>alignedHand(h,{regions},cells).aligned
 assert.equal(check({}),true)
 assert.equal(check({sequences:{frame:'recovered'}}),false)
 regions[1].x+=30
 assert.equal(check({}),false)
})
test('empty handwriting boxes do not contradict marked columns',()=>{
 const blank={cnn:[['blank',1],['blank',1]],tiny:[[null,1,'blank-evidence'],[null,1,'blank-evidence']]}
 assert.equal(selectNR({value:'1234',hand:{aligned:true,slots:Array(4).fill(blank)}}).value,'1234')
})
test('resolved internal blank is a format problem, never an OCR recovery target',()=>{
 const e=partial()
 e.reason='format';e.slots[1]={value:' ',fractions:Array(11).fill(.03)}
 assert.equal(selectNR(e).method,'review')
 assert.equal(selectNR({...e,hand:null}).method,'review')
 assert.equal(selectNR({value:'432 ',hand:e.hand}).method,'review')
})
