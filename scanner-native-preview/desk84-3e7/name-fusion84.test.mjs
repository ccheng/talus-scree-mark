import test from 'node:test'
import assert from 'node:assert/strict'
import {fuseName,applyProvisionalName,provisionalName,identityLabel,nextIdentity,confirmIdentity,rosterSuggestions,rankRoster} from './name-fusion84.js'
import {mergeBoxes} from './evidence83.js'
const slots=(text,strength=[])=>[...text].map((c,i)=>c==='?'?{state:'ambiguous'}:c===' '?{state:'blank'}:{state:strength[i]||'clear',letter:c})
const glyphs=(s,score=.9)=>[...s].map(c=>({letter:/^[A-Z]$/.test(c)?c:null,score}))
const missing=n=>Array.from({length:n},()=>({state:'missing'}))
test('complementary evidence reconstructs the name without a roster',()=>{
 const f=fuseName(slots('N?ORDAV?S'),'NOORDAVS',glyphs('NO?RDAVIS'))
 assert.equal(f.text,'NOORDAVIS');assert.equal(f.slots[1].glyph.letter,'O');assert.equal(f.slots[7].value,'I')
})
test('clear and conflicting handwriting retained as separate alternatives, not confirmed',()=>{
 const f=fuseName(slots('LIAM'),'LIAN',glyphs('LIAN'))
 assert.equal(f.text,'LIAM');assert.deepEqual(f.slots[3].alternatives,['N']);assert.match(f.slots[3].reason,/differs/)
})
test('weak bubble overridden when both glyph and sequence support another letter',()=>{
 const f=fuseName(slots('LIAH',['clear','clear','clear','weak']),'LIAM',glyphs('LIAM'))
 assert.equal(f.text,'LIAM');assert.deepEqual(f.slots[3].alternatives,['H'])
})
test('projected geometry does not suppress handwriting; trailing unused boxes remain empty',()=>{
 const f=fuseName(missing(8),'EDEN',glyphs('EDEN    '))
 assert.equal(f.text,'EDEN');assert.equal(f.slots[0].bubble.state,'missing')
})
test('OCR insertion and deletion do not shift physical slots; unplaced characters retained',()=>{
 const f=fuseName(slots('AVERY'),'AVXERY',glyphs('AVERY'))
 assert.equal(f.text,'AVERY');assert.ok(f.unplaced.some(q=>q.letter==='X'))
 assert.equal(fuseName(slots('AVERY'),'AVRY',glyphs('AVERY')).text,'AVERY')
})
test('bubble-only, handwriting-only, unknown middle, blank and single source cases',()=>{
 assert.equal(fuseName(slots('MIA   '),'',[]).text,'MIA')
 assert.equal(fuseName([],'MIA',[]).text,'MIA')
 assert.equal(fuseName(slots('M?A'),'M?A',[]).text,'M?A')
 assert.equal(fuseName(slots('   '),'',[]).text,'')
 assert.equal(provisionalName('Paper 16'),'')
 assert.equal(provisionalName('M?A'),'M?A')
 assert.equal(provisionalName('???'),'')
})
test('provisional identity persists useful names, never confirms or alters grades',()=>{
 const row={name:'Paper 6',check:true,cells:[{score:1}]}
 assert.ok(applyProvisionalName(row,{text:'LIAMGRAY'}));assert.equal(row.name,'LIAMGRAY');assert.equal(row.check,true)
 assert.equal(identityLabel(row),'Suggested · not confirmed')
 applyProvisionalName(row,{text:'???'});assert.equal(row.name,'LIAMGRAY')
 confirmIdentity(row,'Liam Gray');applyProvisionalName(row,{text:'OTHER'});assert.equal(row.name,'Liam Gray');assert.equal(row.check,false)
 assert.deepEqual(row.cells,[{score:1}]);assert.equal(row.identityStatus,'teacher-confirmed')
})
test('sequence moves to next pending student then wraps and stops',()=>{
 const rows=[{check:true},{check:false},{check:true}]
 assert.equal(nextIdentity(rows,0),2);assert.equal(nextIdentity(rows,2),0)
 confirmIdentity(rows[0],'Alpha');confirmIdentity(rows[2],'Beta');assert.equal(nextIdentity(rows,2),-1)
})
test('roster uses weighted substitution for alternate character evidence and literal edit distance',()=>{
 const fusion=fuseName(slots('NOORDAVIS'),'NOORDAVXS',glyphs('NOORDAVXS'))
 const read={text:fusion.text,bubbles:'NOORDAVIS',writing:'NOORDAVXS',fusion:[fusion]}
 const rank=rankRoster(read,['Nora Davis','Noor Davis','Noor Davxs','Avery Brooks'])
 assert.equal(rank[0].name,'Noor Davis');assert.ok(rank[1].score>rank[3].score)
 assert.equal(rankRoster({text:'DAVIS NOOR'},['Noor Davis','Avery Brooks'])[0].name,'Noor Davis')
})
test('roster duplicate ambiguity and confirmed reservations never preselect same identity',()=>{
 const r={check:true,nameRead:{text:'NOORDAVIS',bubbles:'NOORDAVIS',writing:'NOORDAVIS'}}
 assert.deepEqual(rosterSuggestions([r],['Noor Davis','Liam Gray']).picks,[0])
 assert.deepEqual(rosterSuggestions([r,r],['Noor Davis','Liam Gray']).picks,[-1,-1])
 assert.deepEqual(rosterSuggestions([r,{check:false,name:'Noor Davis'}],['Noor Davis','Liam Gray']).picks,[-1,-1])
 assert.deepEqual(rosterSuggestions([r],['Noor Davis','Noor Davis']).picks,[-1])
})
test('bounded synthetic baseline comparison (not classroom qualification)',()=>{
 const cases=[
 ['NOORDAVIS','N?ORDAV?S','NOORDAVS','NO?RDAVIS',[],false],
 ['LIAM','LIAH','LIAM','LIAM',['clear','clear','clear','weak'],false],
 ['AVERY','AVERY','AVXERY','AVERY',[],false],
 ['EDEN','????','EDEN','EDEN',[],true],
 ['MIA','MIA','MIA','MIA',[],false],
 ['LIAM','LIAM','LIAN','LIAN',[],false],
 ['JULES','JULE?','JULE','JULES',[],false],
 ['KAI','KAI','','',[],false]
 ]
 let old=0,now=0
 for(const [truth,b,w,g,strength,projected] of cases){
  const baseline=projected?'':mergeBoxes(b,strength,w,glyphs(g))
  const proposed=fuseName(projected?missing(b.length):slots(b,strength),w,glyphs(g)).text
  old+=+(baseline===truth);now+=+(proposed===truth)
 }
 console.log('Synthetic exact names: V84.3e.2',old+'/'+cases.length,'V84.3e.3',now+'/'+cases.length)
 assert.ok(now>=old);assert.equal(now,cases.length)
})
import vm from 'node:vm'
import fs from 'node:fs'
import * as nameFusion84 from './name-fusion84.js'
test('actual confirmation handler saves then advances without closing the dialog, last closes',async()=>{
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const rows=[{name:'Paper 1',check:true,cells:[{score:0}]},{name:'Paper 2',check:true,cells:[{score:1}]}]
 const a={rows,log:[]},events=[],input={value:'Avery Brooks',setCustomValidity(){},focus(){}}
 const ctx={a,busy:false,identityQueue84:true,nameFusion84,$:()=>input,save:async()=>events.push('save'),render:()=>events.push('render'),confirmName:i=>events.push('open '+i),closeModal:()=>events.push('close'),note:()=>{},log:t=>a.log.push(t)}
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('async function commitName('),html.indexOf('async function nameOCR(')),ctx)
 await vm.runInContext('commitName(0)',ctx)
 assert.deepEqual(events,['save','render','open 1']);assert.equal(rows[0].check,false);assert.equal(rows[1].check,true)
 input.value='Liam Gray';await vm.runInContext('commitName(1)',ctx)
 assert.deepEqual(events,['save','render','open 1','save','render','close'])
 assert.deepEqual(rows.map(r=>r.cells[0].score),[0,1]);assert.deepEqual(rows.map(r=>r.name),['Avery Brooks','Liam Gray']);assert.equal(a.log.length,2)
})
test('raw OCR symbols are evidence rather than selectable name suggestions',()=>{
 assert.equal(nameFusion84.validNameSuggestion('NOORDA∨I S'),false)
 assert.equal(nameFusion84.validNameSuggestion('L/ AMGRAY'),false)
 assert.equal(nameFusion84.validNameSuggestion("Anne-Marie O’Neil"),true)
 assert.equal(nameFusion84.validNameSuggestion('NOORDAVIS'),true)
})
