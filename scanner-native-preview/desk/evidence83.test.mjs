import test from 'node:test'
import assert from 'node:assert/strict'
import {reconcileName,mergeBoxes,unused} from './evidence83.js'
import {makeTemplate,provisional} from './batch76.js'
test('names reconcile independently and retain spaces',()=>{
 assert.equal(reconcileName('AR?A','A?IA'),'ARIA')
 assert.equal(reconcileName('A?A','A?A'),'A?A')
 assert.equal(reconcileName('LI WEI','LIWEI'),'LI WEI')
 assert.equal(reconcileName('EMMA','EMA'),'EMMA')
 assert.equal(reconcileName('HR?L?A?','?RO?LA?'),'HROLLA?')
 assert.equal(reconcileName('ELLA','EILA',['clear','weak']),'EILA')
 assert.equal(mergeBoxes('A?EX',[],'A?EX',[null,{letter:'L',score:.9}]),'ALEX')
 assert.equal(mergeBoxes('A?EX',[],'A?EX',[null,{letter:'L',score:.1}]),'A?EX')
})
test('blank WR suggestions require every paper to be clear and included',()=>{
 const row=blankWR=>({grade:{status:'provisional',items:[{id:'WR1',blankWR}]}})
 assert.equal(unused([row(true),row(true)],'WR1'),true)
 for(const b of [row(false),{},row(undefined)])assert.equal(unused([row(true),b],'WR1'),false)
})
test('NR verified agreement can resolve an incorrect response while conflicts remain visible',()=>{
 const t=makeTemplate({mc:[],nr:[[]]})
 function read(value,word,identity=true){
  return provisional(t,{NR1:'1.20'},{mc:[],nr:[{value,hand:{status:'verified',aligned:true,value:word}}]},identity).items[0]
 }
 assert.equal(read('1.2 ','1.2 ').points,0)
 assert.equal(read('1.2 ','1.2 ').pending,false)
 assert.equal(read('9.20','1.29').pending,true)
 assert.equal(read('9.20','1.20').pending,true)
 assert.equal(read('1.20','1.20',false).pending,true)
})
