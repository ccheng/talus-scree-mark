import test from 'node:test'
import assert from 'node:assert/strict'
import {recurringPatch,displacedReference} from './name-print16-fixtures.js'
import {nameBubbleSlots as prior} from '../desk84-3e15/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
test('two independent agreements survive a displaced reference',()=>{
 const f=displacedReference()
 assert.equal(prior(f.g,f.rows)[2].state,'ambiguous')
 const s=read(f.g,f.rows)[2],d=blankRowReport(s)
 assert.equal(s.state,'blank')
 const c=d.printChecks.find(c=>c.comparisons.some(v=>v.residual>=d.blankBoundary))
 assert.ok(c.comparisons.filter(v=>v.residual<d.blankBoundary).length>=2)
 assert.equal(c.comparisons.length,c.eligibleWitnesses)
 assert.ok(c.comparisons.every(v=>Number.isInteger(v.uncoveredSamples)))
 assert.doesNotMatch(JSON.stringify(d),/"(?:symbol|x|y|letter|image|slot|name|position)"/)
})
for(const count of [0,1,7])test('light patch with '+count+' similar peer patches',()=>{
 const f=recurringPatch(count)
 assert.equal(prior(f.g,f.rows)[2].state,'ambiguous')
 assert.equal(read(f.g,f.rows)[2].state,count>=2?'blank':'ambiguous')
})
test('unavailable controls cannot vote',()=>{
 const f=displacedReference()
 for(const [i,row] of f.rows.entries())if(i!==2&&i!==1)row[0].unreadable=true
 assert.notEqual(read(f.g,f.rows)[2].state,'blank')
})
test('repeated strokes do not waive added broad darkness',()=>{
 const f=recurringPatch(),p=f.rows[2][0]
 for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++)f.g.values[(p.y+y)*f.g.width+p.x+x]-=12
 assert.notEqual(read(f.g,f.rows)[2].state,'blank')
})
