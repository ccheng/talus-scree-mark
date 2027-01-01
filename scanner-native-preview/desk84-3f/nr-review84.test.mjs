import test from 'node:test'
import assert from 'node:assert/strict'
import {slots,complete,readingState,selection,edited} from './nr-editor84.js'
import {decision} from './nr-order.js'
const q={key:'410 '}
test('slot distinction and decimal rules',()=>{
 assert.equal(slots('410 '),'410_');assert.equal(slots('4?0 '),'4?0_')
 assert.equal(complete('4?0_'),'');assert.equal(complete('____'),'____');assert.equal(complete('2.22'),'2.22');assert.equal(complete('.410'),'');assert.equal(complete('2..2'),'')
})
test('suggestion remains separate from original bubble evidence',()=>{
 const s=readingState({value:'416 ',suggestion:'410 '})
 assert.deepEqual(s,{hand:'410_',bubble:'416_',handAccepted:false,bubbleAccepted:false})
 assert.equal(decision(q,...Object.values(selection(s,'bubble'))).score,null)
 assert.equal(decision(q,...Object.values(selection(s,'hand'))).score,1)
 assert.equal(s.bubble,'416_')
})
test('no effective fused response treated as handwriting',()=>{
 assert.equal(readingState({value:'416 ',edit:'410 ',method:'fused'}).hand,'????')
})
test('source accepted independently and mismatch earns zero only after both verified',()=>{
 let s=readingState({value:'416 ',suggestion:'418 '})
 assert.equal(decision(q,...Object.values(selection(s,'bubble'))).score,null)
 s.bubbleAccepted=true
 assert.equal(decision(q,...Object.values(selection(s,'hand'))).score,0)
 s=edited(s,'bubble','410_')
 assert.equal(s.bubbleAccepted,false);assert.equal(s.hand,'418_')
 assert.equal(decision(q,...Object.values(selection(s,'bubble'))).score,1)
})
test('draft restores unknown slots and acceptance across interruption',()=>{
 const s=readingState({value:'416 ',nrReview84:{hand:'41??',bubble:'416_',bubbleAccepted:true}})
 assert.equal(s.hand,'41??');assert.equal(s.bubbleAccepted,true)
 assert.equal(decision(q,...Object.values(selection(s,'hand'))).score,null)
})
test('any order unchanged',()=>assert.equal(decision({key:'410 ',anyOrder:true},'014_','').score,1))
test('unknown OMR state never converted to confirmed blank',()=>{
 assert.equal(readingState({value:'410 ',omrSlots:[{state:'MARKED',value:'4'},{state:'MARKED',value:'1'},{state:'MARKED',value:'0'},{state:'UNCERTAIN',value:' '}]}).bubble,'410?')
})
