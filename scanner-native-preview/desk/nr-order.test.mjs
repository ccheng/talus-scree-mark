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
 assert.equal(g.items[1].pending,true)
 assert.equal(grade({value:'3211'},false).items[0].points,0)
})
test('match multiplicity, zeros, missing digits and decimal exclusion',()=>{
 for(const v of ['1223','112 ','1.23','    ','12?3','11230'])assert.equal(match(q.key,v,true),false)
 assert.equal(match('1230','0123',true),true)
 assert.equal(match('321 ','213 ',true),true)
 assert.equal(match('1234','4321',false),false)
})
test('independent verified handwriting only and teacher review',()=>{
 const v={value:'1233',hand:{value:'3112',status:'verified'}}
 assert.equal(grade(v).score,1)
 v.hand.status='unverified'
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
