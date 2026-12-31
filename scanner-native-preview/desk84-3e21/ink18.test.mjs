import test from 'node:test'
import assert from 'node:assert/strict'
import {printedPatch18} from './ink18-fixtures.js'
import {nameBubbleSlots as prior} from '../desk84-3e17/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
for(const n of [0,1,2,7])test('held light patch with '+n+' repeated controls',()=>{
 const {g,rows}=printedPatch18(n)
 const a=prior(g,rows)[2],b=read(g,rows)[2],d=blankRowReport(b)
 assert.equal(a.blankDiagnostic.status,'continuous-ink')
 assert.deepEqual(b.qualification,a.qualification)
 assert.equal(b.state,n<2?'ambiguous':'blank')
 if(n<2){
  assert.equal(d.inkVeto.kind,'light-patch')
  assert.equal(d.inkVeto.matchingPatches,n)
  assert.equal(d.inkVeto.held,true)
  b.blankDiagnostic.veto.symbol='PRIVATE'
  assert.ok(!JSON.stringify(blankRowReport(b)).includes('PRIVATE'))
 }else assert.equal(d.inkVeto,null)
})
for(const kind of ['dark-patch','dark-field'])test(kind+' remains unresolved',()=>{
 const {g,rows}=printedPatch18(),p=rows[2][0],r=kind==='dark-field'?5:1
 for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(r===1||Math.hypot(x,y)<=5)g.values[(p.y+y)*g.width+p.x+x]-=r===5?8:80
 const s=read(g,rows)[2]
 assert.equal(s.state,'ambiguous')
 assert.equal(blankRowReport(s).inkVeto.kind,kind)
})
