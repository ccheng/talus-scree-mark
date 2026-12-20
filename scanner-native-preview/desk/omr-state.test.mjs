import test from 'node:test'
import assert from 'node:assert/strict'
import {OMR,omrState} from './omr-state.js'
import {qualify} from './recognition15.js'
import {selectNR} from './nr-order.js'
import {provisional,makeTemplate} from './batch76.js'
import {describe} from './audit14.js'
const site=(symbol,x,binary=x,patchy=false)=>({symbol,p:{registered:true},x,local:x,score:binary,binary,mean:x+.04,witness:true,controlCount:3,
 spatial:{spread:.10},coverage12:.12,minorSpread:.12,edgeDelta:(patchy?.8:.04)*x})
const group=(a,b,initial)=>qualify([a,b],initial,.012)
const slot=value=>({value,state:value===' '?OMR.BLANK:OMR.MARKED})
test('qualifier explicitly resolves blank and marked, distinguishes missing, uncertain and multiple',()=>{
 const low=site('9',.005)
 assert.equal(group(site('1',.03,.003,true),low,{value:' '}).state,OMR.BLANK)
 assert.equal(group(site('1',.24,.225),low,{value:'1'}).state,OMR.MARKED)
 assert.equal(group(site('1',.03,.02,true),low,{value:' '}).state,OMR.UNCERTAIN)
 assert.equal(group(site('1',.9),site('9',.8),{reason:'multiple'}).state,OMR.MULTIPLE)
 assert.equal(group({...low,p:{registered:true,unreadable:true}},low,{reason:'missing'}).state,OMR.UNAVAILABLE)
})
test('Four-position four resolved positions require no OCR; position-independent blank state',()=>{
 const blank=group(site('4',.025,.003,true),site('6',.030,.006,true),{value:' '})
 const r={slots:[slot('6'),slot('8'),slot('1'),blank],value:'681 '}
 assert.equal(selectNR(r).value,'681 ')
 assert.deepEqual(selectNR(r).sources,['OMR','OMR','OMR','OMR'])
 for(let j=0;j<3;j++){
  const slots=[slot('6'),slot('8'),slot('1'),slot('7')];slots[j]=blank
  assert.equal(omrState(slots[j]),OMR.BLANK)
  assert.equal(selectNR({slots,reason:'format',hand:{status:'verified',aligned:true,value:'6817'}}).method,'review')
 }
 assert.equal(selectNR({slots:Array(4).fill(blank)}).reason,'Blank bubbles require confirmation')
})
test('original OMR failure survives assembly and diagnostic trace without OCR',()=>{
 const bad=group(site('4',.03,.02,true),site('6',.01),{value:' '})
 const nr={reason:'uncertain',slots:[slot('6'),slot('8'),slot('1'),bad]}
 const g=provisional(makeTemplate({mc:[],nr:[{}]}),{NR1:'681 '},{mc:[],nr:[nr]},true)
 const item=g.items[0]
 assert.equal(item.pending,true)
 assert.equal(item.omrSlots[3].state,OMR.UNCERTAIN)
 assert.equal(item.trace.rows[3].veto,bad.veto)
 assert.match(item.trace.reason,/Slot 4 · No qualified mark/)
 assert.doesNotMatch(item.trace.reason,/handwritten/)
 const a=describe('NR',nr,item,[])
 assert.equal(a.omrStates[3].veto,bad.veto)
 assert.equal(a.omrStates[3].state,OMR.UNCERTAIN)
})
test('legacy saved slots translate, malformed explicit slots cannot be accepted',()=>{
 assert.equal(omrState({value:' '}),OMR.BLANK)
 assert.equal(omrState({value:' ',reason:'uncertain'}),OMR.UNCERTAIN)
 assert.equal(selectNR({slots:[slot('6'),slot('8'),slot('1'),{value:'7',state:OMR.BLANK}]}).method,'review')
})
