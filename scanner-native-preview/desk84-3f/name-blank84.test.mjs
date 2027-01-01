import test from 'node:test'
import assert from 'node:assert/strict'
import {printedNameFixture,displaySlots} from './name-blank-fixtures84.js'
import {nameBubbleSlots as before} from '../desk84-3e8/name-bubbles84.js'
import {nameBubbleSlots as after} from './name-bubbles84.js'
import {fuseName,applyProvisionalName} from './name-fusion84.js'
import {fuseName as oldFusion} from '../desk84-3e8/name-fusion84.js'
const get=(fn,f)=>fn(f.g,f.rows)
for(const blankOption of [true,false])test('held printed-only ink becomes blank, not missing or ambiguous ('+(blankOption?27:26)+' sites)',()=>{
 const f=printedNameFixture({word:'AL ICE  ',blankOption})
 const a=get(before,f),b=get(after,f)
 assert.ok(displaySlots(a).includes('?'))
 assert.equal(displaySlots(b),f.word)
 assert.ok(b.some(s=>s.originalOMRState==='UNCERTAIN'&&s.printedBlank?.length))
 assert.equal(fuseName(b,'',[]).text,'AL ICE')
 assert.ok(b.filter(s=>s.state==='clear').every((s)=>s.letter))
})
test('fully blank and trailing blanks remain spaces with no fabricated characters',()=>{
 for(const word of ['      ','ALICE    ','AL  ICE  ']){
  const f=printedNameFixture({word})
  const b=get(after,f);assert.equal(displaySlots(b),word)
  assert.equal(fuseName(b,'',[]).text,word.trim())
 }
})
test('unmarked explicit blank and marked blank option preserve distinct evidence',()=>{
 const f=printedNameFixture({word:'AL*ICE  '})
 const b=get(after,f)
 assert.equal(displaySlots(b),'AL ICE  ')
 assert.equal(b[2].state,'blank')
 assert.equal(b[2].originalOMRState,undefined)
 assert.ok(b[2].qualification.some(e=>e.symbol==='*'&&!e.failures.length))
})
for(const kind of ['broad','stray','light','dark'])test('real '+kind+' added ink not mistaken for preprint',()=>{
 const f=printedNameFixture({word:'AL ICE  ',adversary:{slot:2,symbol:'Q',kind}})
 const a=get(before,f),b=get(after,f)
 assert.notEqual(b[2].state,'blank')
 assert.equal(b[2].state,a[2].state)
 assert.equal(b[2].letter,a[2].letter)
 assert.equal(b[2].printedBlank,undefined)
})
test('missing geometry and insufficient same-symbol witnesses remain held',()=>{
 const f=printedNameFixture({word:'AL ICE  '});f.rows[2][3].unreadable=true
 assert.equal(get(after,f)[2].state,'missing')
 const small=printedNameFixture({word:' A'})
 // Darker blank, but only one independent witness.
 const b=get(after,small);assert.equal(b[0].state,'ambiguous');assert.equal(b[0].printedBlank,undefined)
})
test('OCR uncertainty alone cannot turn a qualified blank into an unknown or create an all-blank name',()=>{
 const f=printedNameFixture({word:'AL ICE  '}),b=get(after,f)
 const z=fuseName(b,'AL?ICE??',[])
 assert.notEqual(oldFusion(b,'AL?ICE??',[]).text,'AL ICE')
 assert.equal(z.text,'AL ICE');assert.equal(z.slots[2].value,' ');assert.equal(z.slots[7].value,' ')
 const blanks=Array.from({length:3},()=>({state:'blank'}))
 assert.equal(fuseName(blanks,'???',[]).text,'')
})
test('genuine ambiguity, missing interior geometry and affirmative handwriting survive fusion',()=>{
 const slots=[{state:'clear',letter:'A'},{state:'ambiguous'},{state:'missing'},{state:'clear',letter:'E'},{state:'blank'}]
 assert.equal(fuseName(slots,'',[]).text,'A??E')
 assert.equal(fuseName(slots,'ALIE',[{}, {letter:'L',score:.95},{letter:'I',score:.95}]).text,'ALIE')
 const z=fuseName([{state:'clear',letter:'A'},{state:'blank'},{state:'clear',letter:'E'}],'ALE',[{}, {letter:'L',score:.95}])
 assert.equal(z.text,'ALE')
 const row={name:'Confirmed',check:false,cells:[{score:1}]};applyProvisionalName(row,z)
 assert.deepEqual(row,{name:'Confirmed',check:false,cells:[{score:1}]})
})
