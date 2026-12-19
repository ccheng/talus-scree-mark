import test from 'node:test'
import assert from 'node:assert/strict'
import {describe} from './audit14.js'
import {diagnostics} from './fresh83.js'
import {read} from './regions78.js'
const sites=Array.from({length:42},(_,i)=>({x:30+(i%4)*36,y:30+Math.floor(i/4)*36,radius:10}))
test('actual printed reader and audit agree on a double mark with no second pass',()=>{
 const values=new Uint8Array(160*100).fill(255),row=sites.slice(0,4)
 for(const [i,{x,y}] of row.entries())for(let u=-11;u<=11;u++)for(let v=-11;v<=11;v++){
  const d=Math.hypot(u,v)
  if(Math.abs(d-10)<1.5||i<2&&d<10)values[(y+v)*160+x+u]=0
 }
 const q=read({values,width:160,height:100},{mc:[row],methods:['printed'],nr:[]}).mc[0]
 values.fill(255)
 const a=describe('MC',q,{id:'MC1',mcClear:true,raw:'AB'},row)
 assert.equal(a.code,'multiple')
 assert.deepEqual(a.cells.map(c=>c.ink),[1,1,0,0])
 assert.deepEqual([a.selected,a.low,a.high,a.aperture],['AB',.28,.56,.76])
})
test('NR labels preserve all slots, decimal points and the reader veto',()=>{
 const slots=[0,1,2,3].map(i=>({fractions:Array.from({length:i===1||i===2?11:10},(_,j)=>j/20),value:String(i)}))
 Object.assign(slots[1],{reason:'uncertain',value:undefined,veto:'insufficient controls'})
 const a=describe('NR',{reason:'uncertain',slots},{id:'NR2'},sites)
 assert.equal(a.code,'uncertain')
 assert.equal(a.selected,'0?23')
 assert.deepEqual(a.cells.slice(0,3).map(c=>c.label),['2·.','3·.','1·0'])
 assert.equal(a.cells[41].ink,.45)
 assert.ok(a.reasons.includes('Column 2 · insufficient controls'))
})
test('unusable geometry preserves the measured candidate without releasing it',()=>{
 const q={unreadable:true,measured:{value:'B',scores:[0,.82,0,0]}}
 const a=describe('MC',q,{id:'MC1'},sites.slice(0,4).map((p,i)=>i? p:{...p,unreadable:true,issue:'Weak outline'}))
 assert.equal(a.code,'position')
 assert.equal(a.cells[1].ink,.82)
 assert.deepEqual(a.reasons,['Weak outline'])
})
test('WR bonus is a separate group and no private crops or readings enter JSON',()=>{
 const a=describe('WR',{scores:[0,0,1,1],k:2,bonus:0,max:2,printed:true},{id:'WR1'},sites.slice(0,4))
 assert.equal(a.code,'limit')
 a.crop='PRIVATE';a.writing='PRIVATE'
 const data=diagnostics([{i:0,p:0,k:0,status:'blocked',count:1,pending:[],audit:[a]}])
 assert.deepEqual(data.reviews,{'WR limit':1})
 assert.doesNotMatch(JSON.stringify(data),/PRIVATE|selected|ink|cells|crop|WR1/)
})
