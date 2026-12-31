import test from 'node:test'
import assert from 'node:assert/strict'
import {paperFixture} from './name-bg14-fixtures.js'
import {displaySlots} from './name-blank-fixtures84.js'
import {nameBubbleSlots as prior} from '../desk84-3e12/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
import {fuseName} from './name-fusion84.js'
for(const blankOption of [true,false])for(const mode of ['offset','white-only'])test('independent background restores blank positions; '+blankOption+' '+mode,()=>{
 const f=paperFixture({blankOption,mode}),a=prior(f.g,f.rows),b=read(f.g,f.rows)
 assert.ok(displaySlots(a).includes('?'));assert.equal(displaySlots(b),'AL ICE  ')
 assert.equal(fuseName(b,'AL?ICE??',[]).text,'AL ICE')
 const d=blankRowReport(b[2]);assert.equal(d.finalState,'blank');assert.equal(d.omrState,'UNCERTAIN')
 assert.ok(d.printChecks.every(c=>c.targetPaper.gray===245&&c.peerPapers.every(p=>p.gray===245)))
 assert.ok(d.printChecks.every(c=>c.residuals.every(r=>r<d.blankBoundary)))
})
test('gradual spatial shading still restores blank rows without geometry or source mutation',()=>{
 const f=paperFixture({gray:250,gradient:25}),old=structuredClone({g:f.g,rows:f.rows})
 assert.equal(displaySlots(read(f.g,f.rows)),'AL ICE  ');assert.deepEqual({g:f.g,rows:f.rows},old)
})
for(const kind of ['broad','stray','light','dark'])test('shaded added '+kind+' ink remains nonblank',()=>{
 const f=paperFixture({adversary:{slot:2,symbol:'Q',kind}})
 assert.notEqual(read(f.g,f.rows)[2].state,'blank')
})
for(const kind of ['broad','patch','halo'])test('white baseline versus shaded '+kind+' strength sweep retains previous genuine evidence',()=>{
 for(const strength of [5,8,10,14,20,25,35]){
  const white=paperFixture({gray:255,kind,strength}),shade=paperFixture({gray:245,kind,strength})
  const a=prior(white.g,white.rows)[2],b=read(shade.g,shade.rows)[2]
  assert.equal(b.state,a.state,kind+' '+strength);assert.equal(b.letter,a.letter)
 }
})
test('two competing marked bubbles and missing geometry stay unresolved',()=>{
 const f=paperFixture(),p=f.rows[2][f.index('Q')],q=f.rows[2][f.index('V')]
 for(const c of [p,q])for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++)if(Math.hypot(x,y)<8)f.g.values[(c.y+y)*f.g.width+c.x+x]=65
 const a=read(f.g,f.rows)[2];assert.equal(a.state,'ambiguous')
 f.rows[2][0].unreadable=true;const s=read(f.g,f.rows)[2],d=blankRowReport(s);assert.equal(s.state,'missing');assert.equal(d.geometry.status,'invalid-row-apertures');assert.equal(d.geometry.invalid,1);assert.equal(d.geometry.sites,27)
})
test('geometry report distinguishes incomplete rows and projection support without disclosing coordinates',()=>{
 const f=paperFixture();f.rows[0].splice(0,2)
 for(const p of f.rows[1]){p.projected=true;p.ringDetected=false}
 for(const p of f.rows[2].slice(0,16)){p.projected=true;p.ringDetected=false}
 const d=read(f.g,f.rows).map(blankRowReport)
 assert.equal(d[0].geometry.status,'unsupported-row-length');assert.equal(d[0].geometry.sites,25)
 assert.equal(d[1].geometry.status,'insufficient-ring-support');assert.equal(d[2].geometry.status,'insufficient-ring-support')
 assert.ok(!/\"(?:x|y|symbol|letter|name|source)\"/.test(JSON.stringify(d.slice(0,3))))
})
test('discarding all unqualified sub-light candidates would lose real ink',()=>{
 for(const [kind,strength] of [['broad',8],['patch',25],['halo',8]]){
  const f=paperFixture({kind,strength}),s=read(f.g,f.rows)[2]
  assert.equal(s.state,'ambiguous')
  assert.ok(s.qualification.every(c=>c.failures.length))
  assert.ok(s.qualification.filter(c=>c.groupReview).every(c=>c.observed<.08))
  assert.equal(s.blankDiagnostic.status,'print-residual-above-boundary')
 }
})
test('dark contaminated external regions cannot be used as background controls',()=>{
 const f=paperFixture()
 for(const row of f.rows)for(const p of row)for(let y=-16;y<=16;y++)for(let x=-16;x<=16;x++){
  const h=Math.hypot(x,y);if(h>=12&&h<=15)f.g.values[(p.y+y)*f.g.width+p.x+x]=170
 }
 const s=read(f.g,f.rows)[2];assert.equal(s.state,'ambiguous')
 assert.equal(s.blankDiagnostic.status,'paper-background-unavailable')
})
