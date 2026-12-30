import test from 'node:test'
import assert from 'node:assert/strict'
import {printedNameFixture,displaySlots} from './name-blank-fixtures84.js'
import {nameBubbleSlots as prior} from '../desk84-3e11/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
import {fuseName} from './name-fusion84.js'
const phase=(f,dx,dy=0)=>{for(const i of [2,6,7])for(const p of f.rows[i]){p.x+=dx;p.y+=dy}return f}
for(const blankOption of [true,false])test('fractional registration reproduces e11 blank lockout; refinement within existing envelope fixes it '+blankOption,()=>{
 const f=phase(printedNameFixture({blankOption}),.5),old=prior(f.g,f.rows),next=read(f.g,f.rows)
 assert.ok(displaySlots(old).includes('?'));assert.equal(displaySlots(next),'AL ICE  ')
 assert.equal(fuseName(next,'AL?ICE??',[]).text,'AL ICE')
 assert.equal(next[2].blankDiagnostic.status,'qualified-printed-blank')
 assert.ok(next[2].blankDiagnostic.checks.every(c=>c.residuals.every(r=>r<next[2].blankDiagnostic.boundary)))
})
for(const kind of ['broad','stray','light','dark'])test('fractional phase does not explain away '+kind+' added ink',()=>{
 const f=phase(printedNameFixture({adversary:{slot:2,symbol:'Q',kind}}),.5)
 assert.notEqual(read(f.g,f.rows)[2].state,'blank')
})
test('out-of-envelope and missing geometry remain unresolved',()=>{
 const f=phase(printedNameFixture(),2);const s=read(f.g,f.rows)
 assert.equal(s[2].state,'ambiguous');assert.equal(s[2].blankDiagnostic.status,'print-residual-above-boundary')
 f.rows[2][3].unreadable=true;const m=read(f.g,f.rows)[2];assert.equal(m.state,'missing')
 assert.equal(blankRowReport(m).status,'row-geometry-unavailable')
})
test('single-row report omits identities, letters, positions, images, and untrusted strings',()=>{
 const f=phase(printedNameFixture(),.5),slots=read(f.g,f.rows),s=slots[2]
 s.name='PRIVATE';s.image='PRIVATE';s.qualification[0].symbol='PRIVATE';s.blankDiagnostic.checks[0].symbol='PRIVATE'
 const r=blankRowReport(s),json=JSON.stringify(r)
 assert.equal(r.finalState,'blank');assert.equal(r.omrState,'UNCERTAIN')
 assert.ok(r.printChecks.length);assert.ok(!/PRIVATE|symbol|letter|image|nameRead|coordinate|slot|source/i.test(json))
 assert.equal(blankRowReport(slots[0]),null);assert.equal(blankRowReport({state:'ambiguous'}),null)
})
