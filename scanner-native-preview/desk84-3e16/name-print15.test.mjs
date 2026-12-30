import test from 'node:test'
import assert from 'node:assert/strict'
import {weakContours,variedPrint} from './name-print15-fixtures.js'
import {nameBubbleSlots as old} from '../desk84-3e14/name-bubbles84.js'
import {nameBubbleSlots as read} from './name-bubbles84.js'
import {readResponses,readPrintedGroups} from './recognition15.js'
test('variable thin print is blank with unchanged OMR',()=>{
 const f=variedPrint(),s=read(f.g,f.rows)[2]
 assert.equal(old(f.g,f.rows)[2].state,'ambiguous')
 assert.equal(s.blankDiagnostic.omrState,'UNCERTAIN');assert.equal(s.state,'blank')
})
test('printed MC and name first pass agree on identical groups',()=>{
 const {g,rows}=variedPrint(),mc=rows.map(r=>r.slice(1,5))
 const a=readResponses(g,{mc,nr:[],methods:mc.map(()=>'printed')}).mc
 const b=readPrintedGroups(g,mc.map(row=>row.map((p,i)=>({p,symbol:'ABCD'[i]}))))
 assert.deepEqual(a,b)
})
test('projected rings independently confirmed at registered positions',()=>{
 const f=weakContours()
 assert.equal(old(f.g,f.rows)[2].state,'missing')
 assert.equal(read(f.g,f.rows)[2].state,'blank')
 const p=f.rows[2][0]
 for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++)f.g.values[(p.y+y)*f.g.width+p.x+x]=245
 assert.equal(read(f.g,f.rows)[2].state,'missing')
})
for(const issue of ['expected','rim','registered'])test('weak row requires '+issue,()=>{
 const f=weakContours();delete f.rows[2][0][issue]
 assert.equal(read(f.g,f.rows)[2].state,'missing')
})
for(const [size,dark] of [[3,85],[5,25],[13,8]])test('continuous ink survives variable print '+size,()=>{
 const f=variedPrint(),p=f.rows[2][f.index('Q')],r=size>>1
 for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
  const k=(p.y+y)*f.g.width+p.x+x;f.g.values[k]=Math.max(0,f.g.values[k]-dark)
 }
 assert.notEqual(read(f.g,f.rows)[2].state,'blank')
})
