import test from 'node:test'
import assert from 'node:assert/strict'
import {rememberReview,locateReview} from './review-position84.js'
import {keySlots,keyAnswer,trailingBlanks,insertSlots} from './nr-editor84.js'
import {normalizeAnswer} from '../v73/src/grading.js'
import {digits} from './nr-order.js'
const v=()=>({rows:[{name:'First'},{name:'Second'},{name:'Third'}],qs:[{id:'NR1',part:0},{id:'NR1',part:1}]})
const list=[[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]]
test('review position restores exact paper and page/question after serialization',()=>{
 const x=v();rememberReview(x,list,3,()=> 'second');assert.equal(locateReview(JSON.parse(JSON.stringify(x)),list),3)
 assert.equal(rememberReview(x,list,3,()=> 'unexpected'),false)
})
test('review position survives earlier paper removal and identity correction',()=>{
 const x=v();rememberReview(x,list,3,()=> 'second');x.rows.shift();x.rows[0].name='Corrected'
 assert.equal(locateReview(x,[[0,0],[0,1],[1,0],[1,1]]),1)
})
test('if review target now resolved, fall back to nearest outstanding index',()=>{
 const x=v();rememberReview(x,list,3,()=> 'second')
 assert.equal(locateReview(x,[[0,0],[0,1],[1,0],[2,0]]),3)
 assert.equal(locateReview(x,[[0,0]]),0)
})
test('each version has its own position',()=>{
 const x=v(),y=v();rememberReview(x,list,4,()=> 'third');rememberReview(y,list,1,()=> 'first')
 assert.equal(locateReview(x,list),4);assert.equal(locateReview(y,list),1)
})
test('key slots preserve qualified short key, decimal, and unknown',()=>{
 assert.equal(keySlots('410'),'410_');assert.equal(keySlots('2.22'),'2.22');assert.equal(keySlots(''),'????')
 assert.equal(keyAnswer('410_'),'410');assert.equal(keyAnswer('41??'),'');assert.equal(keyAnswer('____'),'')
})
test('explicit blank remaining never conceals an internal unknown',()=>{
 assert.equal(trailingBlanks('41??'),'41__');assert.equal(trailingBlanks('4?0?'),'4?0_');assert.equal(trailingBlanks('????'),'????')
})
test('shared slot insertion edits exactly one slot and rejects invalid decimal or oversized paste',()=>{
 assert.deepEqual(insertSlots('410_',2,'6'),{value:'416_',focus:3})
 assert.deepEqual(insertSlots('????',0,'2.22'),{value:'2.22',focus:3})
 assert.equal(insertSlots('410_',3,'.'),null);assert.equal(insertSlots('410_',2,'123'),null)
})
test('original normal and any-order key validation preserved',()=>{
 const item={kind:'nr',slots:[...'1234'].map((_,i)=>[...'0123456789'+(i===1||i===2?'.':'')])}
 for(const x of ['410_','2.22','0001','4_0_','_410','____'])assert.equal(normalizeAnswer(item,keyAnswer(x)).status, x==='410_'||x==='2.22'?'valid':x==='____'?'blank':'invalid')
 assert.equal(digits(keyAnswer('410_')),true)
 assert.equal(digits(keyAnswer('2.22')),false)
})
