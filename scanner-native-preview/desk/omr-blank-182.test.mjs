import test from 'node:test'
import assert from 'node:assert/strict'
import {qualify} from './recognition15.js'
import {selectNR} from './nr-order.js'
const site=(symbol,x,binary=x,patchy=false)=>({symbol,p:{registered:true},x,local:x,score:binary,binary,mean:x+.04,witness:true,controlCount:3,
 spatial:{spread:.10},coverage12:.12,minorSpread:.12,edgeDelta:(patchy?.8:.04)*x})
const blank=(a,b=site('9',.005))=>qualify([a,b],{value:' ',fractions:[a.score,b.score]},.012)
test('calibrated residual permits a legitimate trailing blank without changing NR format validation',()=>{
 const q=blank(site('6',.03,.003,true))
 assert.equal(q.value,' ');assert.equal(q.qualification[0].groupDisposition,'Low calibrated, concentrated residual ink')
 const first=[{value:'2'},{value:'4'},{value:'5'}]
 assert.equal(selectNR({slots:[...first,q],value:'245 '}).value,'245 ')
 assert.ok(selectNR({slots:[first[0],q,...first.slice(1)],reason:'format'}).reason)
})
test('no blanket sub-eight-percent acceptance, no uncalibrated residual recovery',()=>{
 assert.equal(blank(site('6',.03,.003,false)).reason,'uncertain') // broad pale mark remains ambiguous
 assert.equal(blank(site('6',.03,.02,true)).reason,'uncertain') // narrow dark evidence remains ambiguous
 assert.equal(blank({...site('6',.03,.003,true),witness:false,controlCount:0}).reason,'uncertain')
 assert.equal(blank(site('6',.10,.003,true)).reason,'uncertain')
})
test('multiple independent marks and unresolved light rival still survive qualification',()=>{
 const a=site('A',.90),b=site('B',.80)
 assert.equal(qualify([a,b],{reason:'multiple',scores:[.9,.8]},.012).marks,'AB')
 assert.equal(qualify([a,site('B',.10,.01)],{reason:'uncertain',scores:[.9,.01]},.012).reason,'uncertain')
})
