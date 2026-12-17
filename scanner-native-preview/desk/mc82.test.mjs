import test from 'node:test'
import assert from 'node:assert/strict'
import {score,validKey,regrade} from './mc82.js'
import {saved} from './nr-order.js'
import {makeTemplate,provisional} from './batch76.js'
const letters='ABCDE'
const sets=Array.from({length:32},(_,mask)=>[...letters].filter((_,i)=>mask&(1<<i)).join(''))
test('all five-option key and response sets',()=>{
 for(const [k,key] of sets.entries())if(key.length>=2){
  for(const [v,value] of sets.entries()){
   assert.equal(score(key,value,'all'),Number(k===v))
   assert.equal(score(key,value,'any'),Number(v!==0&&(v&k)===v))
  }
 }
 assert.equal(score('CA','AC','all'),1)
 assert.equal(score('A','AC','single'),null)
 assert.equal(validKey('AA','any',letters),false)
 assert.equal(validKey('AE','all','ABCD'),false)
})
const t=makeTemplate({mc:[Array(5)],nr:[]})
function read(mode,scores,identity=true){
 const answers=saved([{type:'MC',id:'MC1',key:mode==='single'?'A':'AE',mcMode:mode}])
 return provisional(t,answers,{mc:[{scores,reason:'multiple'}],nr:[]},identity).items[0]
}
test('definite marks, faint extra mark and held page',()=>{
 const pair=[.8,0,0,0,.9]
 assert.equal(read('all',pair).points,1)
 assert.equal(read('any',pair).raw,'AE')
 assert.equal(read('single',pair).pending,true)
 assert.equal(read('any',[.8,.23,0,0,.9]).pending,true)
 assert.equal(read('all',pair,false).points,0)
})
test('regrading respects holds, overrides and prior unresolved marks',()=>{
 const q={key:'AC',mcMode:'any',options:'ABCD'}
 for(const props of [{held:true},{method:'Teacher override'},{unresolved:true}]){
  const c={value:'A',score:null,...props}
  regrade(c,q);assert.equal(c.score,null)
 }
 const c={value:'AC',mcClear:true,score:null,unresolved:true}
 regrade(c,q);assert.equal(c.score,1)
})
