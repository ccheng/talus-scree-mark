import test from 'node:test'
import assert from 'node:assert/strict'
import {paperFixture} from './name-bg14-fixtures.js'
import {nameBubbleSlots as prior} from '../desk84-3e16/name-bubbles84.js'
import {nameBubbleSlots as read,blankRowReport} from './name-bubbles84.js'
import {shareRow} from './row-share17.js'
for(const kind of [null,'patch','broad','halo'])test('observational profile leaves decisions unchanged '+kind,()=>{
 const f=paperFixture({kind,strength:25})
 const result=read(f.g,f.rows),old=prior(f.g,f.rows)
 for(const [i,s] of result.entries()){
  const clean=({blankDiagnostic,...rest})=>rest
  assert.deepEqual(clean(s),clean(old[i]))
 }
 if(result[2].state==='clear')assert.equal(blankRowReport(result[2]),null)
 const s=result[2].state==='clear'?result[6]:result[2]
 s.blankDiagnostic.profile.secret='PRIVATE'
 const d=blankRowReport(s)
 assert.ok(d.profile.compared>0)
 assert.ok(d.profile.alternateAbove<=d.profile.compared)
 assert.ok(!JSON.stringify(d).includes('PRIVATE'))
})
test('missing geometry has no profile',()=>{
 const f=paperFixture();f.rows[2][0].unreadable=true
 assert.equal(blankRowReport(read(f.g,f.rows)[2]).profile,null)
})
test('clipboard success and blocked clipboard use identical JSON',async()=>{
 const report={schema:1},out={replaceChildren(){},append(e){this.last=e}}
 let copied
 const env={document:{createElement:()=>({setAttribute(){},focus(){},select(){this.selected=true}})},navigator:{clipboard:{writeText(t){copied=t}}}}
 await shareRow(report,'copy',out,env)
 assert.deepEqual(JSON.parse(copied),report)
 env.navigator={}
 await shareRow(report,'copy',out,env)
 assert.equal(out.last.value,copied);assert.ok(out.last.selected&&out.last.readOnly)
})
