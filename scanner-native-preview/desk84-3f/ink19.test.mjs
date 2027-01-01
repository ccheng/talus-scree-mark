import test from 'node:test'
import assert from 'node:assert/strict'
import {darkStroke} from './ink19-fixtures.js'
import {nameBubbleSlots as prior} from '../desk84-3e18/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
for(const count of [0,1,2,7])test('dark patch whole-letter and local support '+count,()=>{
 const {g,rows}=darkStroke(count)
 const old=prior(g,rows)[2],s=read(g,rows)[2]
 assert.equal(old.state,'ambiguous')
 assert.deepEqual(old.qualification,s.qualification)
 assert.equal(s.state,count<2?'ambiguous':'blank')
 if(count>=2){
  assert.equal(old.blankDiagnostic.veto.kind,'dark-patch')
  assert.equal(old.blankDiagnostic.veto.size,3)
  assert.equal(old.blankDiagnostic.veto.held,true)
 }
})
for(const extra of [8,25,80,140])test('single pixel darkening on the printed stroke '+extra,()=>{
 const {g,rows}=darkStroke(7,extra)
 const s=read(g,rows)[2]
 assert.equal(s.state,'ambiguous')
 const d=blankRowReport(s)
 assert.equal(d.inkVeto.kind,'dark-patch')
 assert.equal(d.inkVeto.matchingPatches,0)
})
test('lighter neighboring pixels cannot offset localized darkening',()=>{
 const {g,rows,index}=darkStroke(7,40),p=rows[2][index('B')]
 g.values[(p.y-2)*g.width+p.x+2]+=20
 assert.equal(read(g,rows)[2].state,'ambiguous')
})
test('two whole letters with only one matching dark patch stay ambiguous',()=>{
 const {g,rows,index}=darkStroke(2),p=rows[0][index('B')]
 g.values[(p.y-2)*g.width+p.x+2]+=15
 const s=read(g,rows)[2]
 assert.equal(s.state,'ambiguous')
 assert.equal(blankRowReport(s).inkVeto.matchingPatches,1)
})
