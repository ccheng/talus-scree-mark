import test from 'node:test'
import assert from 'node:assert/strict'
import {selectNR,selectHandwritingNR} from './nr-order.js'
import {qualify} from './recognition15.js'
const glyph=label=>({cnn:[[label,.99],[label,.99]],tiny:[[label,.99,'glyph'],[label,.99,'glyph']]})
const blank={cnn:[['blank',1],['blank',1]],tiny:[[null,1,'blank-evidence'],[null,1,'blank-evidence']]}
const four=s=>[...s].map(value=>({value}))
const response=(slot,hand)=>({reason:'uncertain',slots:[{value:'4'},slot,{value:'2'},{value:'1'}],hand})
const h={status:'uncertain',aligned:true,slots:[null,glyph('3'),null,null]}
test('qualified mixed source response, contradiction, blank and invalid whole format',()=>{
 assert.equal(selectNR(response({reason:'uncertain'},h)).value,'4321')
 assert.equal(selectNR(response({reason:'uncertain'},{...h,aligned:false})).method,'review')
 assert.equal(selectNR(response({reason:'uncertain'},{...h,status:'conflict'})).method,'review')
 assert.equal(selectNR({value:'432 ',slots:four('432 '),hand:{...h,slots:[null,null,null,glyph('1')]}}).method,'review')
 assert.equal(selectNR({value:'432 ',slots:four('432 '),hand:{...h,slots:[null,null,null,blank]}}).value,'432 ')
 assert.equal(selectNR(response({reason:'multiple'},h)).method,'review')
})
test('frozen competing-ink veto cannot be overruled by handwriting',()=>{
 const site=(symbol,x,local=x,edgeDelta=.005)=>({symbol,p:{registered:true},x,local,score:x,binary:x,mean:x+.04,witness:true,controlCount:3,spatial:{spread:.10},coverage12:.12,minorSpread:.12,edgeDelta})
 const result=qualify([site('3',.30),site('6',.085,.085,.06),site('2',.006)],{value:'3'},.012)
 assert.match(result.veto,/Competing or ambiguous ink/)
 assert.equal(selectNR(response(result,h)).method,'review')
 assert.equal(selectNR(response({reason:'uncertain',qualification:[{symbol:'6',groupReview:'Observed darkness reaches light-mark boundary'}]},h)).method,'review')
})
test('handwriting-only requires ordered alignment and complete qualified evidence including blank',()=>{
 const hand={aligned:true,status:'uncertain',slots:[glyph('4'),glyph('3'),glyph('2'),blank]}
 assert.equal(selectHandwritingNR(hand).value,'432 ')
 for(const bad of [{...hand,aligned:false},{...hand,status:'conflict'},{...hand,slots:[glyph('4'),null,glyph('2'),blank]}, {...hand,slots:[glyph('4'),blank,glyph('2'),blank]}, {...hand,slots:Array(4).fill(blank)}])
  assert.equal(selectHandwritingNR(bad).method,'review')
 assert.equal(selectHandwritingNR({status:'verified',aligned:true,value:'432 ',slots:hand.slots}).value,'432 ')
 assert.equal(selectHandwritingNR({status:'verified',aligned:true,value:'412 ',slots:hand.slots}).method,'review')
 assert.equal(selectHandwritingNR({status:'verified',value:'432 '}).method,'review')
})
test('verified word cannot mask explicit cross-model glyph conflict',()=>{
 const g=glyph('3');g.tiny.push(['6',.99,'glyph'])
 const hand={status:'verified',aligned:true,value:'4321',slots:[null,g,null,null]}
 assert.equal(selectNR(response({reason:'uncertain'},hand)).method,'review')
 assert.equal(selectHandwritingNR(hand).method,'review')
})

test('strong rival votes and explicit blank contradict even a verified word',()=>{
 for(const slot of [
  {cnn:[['3',.99],['3',.99]],tiny:[['6',.99,'glyph'],['6',.99,'glyph']]},
  {cnn:[['3',.99],['6',.99]],tiny:[]},blank
 ]){
  const hand={status:'verified',aligned:true,value:'4321',slots:[null,slot,null,null]}
  assert.equal(selectNR(response({reason:'uncertain'},hand)).method,'review')
  assert.equal(selectHandwritingNR(hand).method,'review')
 }
 // Unqualified contradictory handwriting does not erase a fully resolved OMR.
 assert.equal(selectNR({value:'4321',slots:four('4321'),hand:{aligned:true,status:'conflict',slots:[null,{cnn:[['3',.99],['6',.99]],tiny:[]},null,null]}}).value,'4321')
})
