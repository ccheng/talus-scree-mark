import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,sourceRef,mergePage} from './reprocess83.js'
const q=(id,part=0,extra={})=>({id,part,...extra})
test('plan all marked versions or current stack only; never unmarked',()=>{
 const v={parts:2,next:1,profiles:[{}],qs:[q('MC1')]}
 const doc={...v,others:[{...v,next:2,profiles:[{},{}],qs:[q('MC1'),q('MC1',1)]}]}
 assert.deepEqual(plan(doc),[{k:0,p:0},{k:1,p:0},{k:1,p:1}])
 assert.deepEqual(plan(doc,0),[{k:0,p:0}])
 assert.deepEqual(plan(doc,1),[])
})
test('resolve originals, grouped, replacement and appended references',()=>{
 assert.deepEqual(sourceRef({offset:4},{original:2},0,1),[7,3])
 assert.deepEqual(sourceRef({offset:4,mapping:[[1,3],[2,4]]},{original:1},0,1),[5,4])
 assert.deepEqual(sourceRef({standalone:true},{refs:{0:[8,3]}},0,0),[8,3])
 assert.throws(()=>sourceRef({standalone:true},{},0,0))
})
test('replace recognition in place; preserve manual decisions, draft, disabled cell and name',()=>{
 const v={qs:[q('MC1'),q('MC2'),q('NR1'),q('WR1',0,{disabled:true}),q('MC1',1),q('MC3')]}
 const manual={score:0,method:'Teacher override',before:{score:1}}
 const draft={score:null,draft:'1234'}
 const disabled={score:2,method:'Teacher score'}
 const row={name:'Confirmed',check:false,refs:{0:[6,2]},cells:[{score:null},manual,draft,disabled,{held:true,score:null},{held:true,score:null}]}
 const result={items:['MC1','MC2','NR1','WR1','MC3'].map(id=>({id,score:1})),name:'Other',nameImage:'img'}
 const make=c=>({score:c.score})
 for(let n=0;n<2;n++)mergePage(v,row,0,result,make)
 assert.equal(row.cells.length,6)
 assert.equal(row.cells[0].score,1)
 assert.equal(row.cells[1].score,0)
 assert.deepEqual(row.cells[1].before,manual.before)
 assert.equal(row.cells[2].draft,'1234')
 assert.equal(row.cells[2].score,null)
 assert.equal(row.cells[3].score,2)
 assert.equal(row.cells[4].held,true)
 assert.equal(row.cells[5].score,1)
 assert.equal(row.name,'Confirmed')
 assert.deepEqual(row.refs,{0:[6,2]})
 const before=structuredClone(row)
 assert.throws(()=>mergePage(v,row,0,{items:result.items.slice(1)},make))
 assert.deepEqual(row,before)
})

import fs from 'node:fs'
import vm from 'node:vm'
import * as workflow83 from './evidence83.js'
import * as nameFusion84 from './name-fusion84.js'
test('V82-format backup through actual V83 restore and reprocess merge; round-trip sources and reviews',async()=>{
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const functions=html.slice(html.indexOf('async function backup(){'),html.indexOf('function pageMap('))
 const pdf=new TextEncoder().encode('%PDF-1.4\nsynthetic fixture\n%%EOF')
 const original={id:'v82',title:'Synthetic V82',date:1,parts:1,next:1,v81:true,unified:true,
  qs:[{id:'MC1',part:0,key:'A',type:'MC',module:'DS1',level:'EX',outcome:'O2'},{id:'NR1',part:0,key:'1234',type:'NR',anyOrder:true}],
  rows:[{name:'Confirmed',check:false,cells:[{score:0,method:'Teacher override'},{score:null,method:'review'}]}],
  log:[],profiles:[{revision:81,blocks:[]}],fileCount:2}
 let bytes,restored,storedFiles,handler
 const context=vm.createContext({Blob,Uint8Array,TextDecoder,ArrayBuffer,workflow83,nameFusion84,
  a:original,temporary:false,allFiles:async()=>[pdf.buffer,pdf.buffer],
  download:blob=>{bytes=blob},filePick:(_,fn)=>{handler=fn},
  versions:v=>[v,...(v.others||[])],countFiles:v=>v.parts*2,
  uid:()=> 'restored',tx:async fn=>fn({put:v=>{restored=v}},{put:v=>{storedFiles=v}}),select:v=>{restored=v},Date})
 vm.runInContext(functions,context)
 await vm.runInContext('backup()',context)
 vm.runInContext('restore()',context)
 await handler(bytes)
 assert.equal(restored.id,'restored')
 assert.equal(restored.rows.length,1)
 assert.equal(restored.rows[0].cells[0].method,'Teacher override')
 assert.deepEqual(JSON.parse(JSON.stringify(restored.qs)),original.qs)
 assert.deepEqual(Array.from(storedFiles,b=>Array.from(new Uint8Array(b))),[Array.from(pdf),Array.from(pdf)])
 const r=restored.rows[0],proposed={items:[{id:'MC1',score:1},{id:'NR1',score:1}]}
 for(let i=0;i<2;i++){
  mergePage(restored,r,0,proposed,c=>({score:c.score,method:'bubbles'}))
  assert.equal(r.cells.length,2)
  assert.equal(r.cells.filter(c=>c.score===null).length,0)
  assert.equal(r.cells[0].score,0)
 }
 assert.equal(restored.rows.length,1)
 assert.equal(r.name,'Confirmed')
 assert.deepEqual(Array.from(storedFiles,b=>Array.from(new Uint8Array(b))),[Array.from(pdf),Array.from(pdf)])
})
