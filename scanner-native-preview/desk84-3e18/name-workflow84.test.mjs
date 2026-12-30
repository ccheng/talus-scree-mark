import test from 'node:test'
import assert from 'node:assert/strict'
import {hasRegisteredName,pairingPending,nameTargets,bulkNameTargets,resetNameIdentities,confirmedNameComparisons,currentTarget,sourceForName,readRegisteredName,saveNameEvidence,runNameTargets} from './name-workflow84.js'
const profile={revision:81,blocks:[{kind:'name',rows:[]},{kind:'mc'}]}
const make=()=>({offset:2,profiles:[profile],rows:[
 {name:'A',check:true,cells:[{score:1}],original:3},
 {name:'Teacher confirmed B',check:false,cells:[{score:0}],nameRead:{image:'oldB'}},
 {name:'C',check:true,cells:[{score:null}],refs:{0:[8,7]},nameRead:{image:'oldC'}}]})
const mock=()=>({
 readPage:async ref=>({ref}),
 register:async(im,p)=>{assert.equal(p,profile);return p.blocks},
 identify:async(im,b,ocr)=>{assert.equal(b,profile.blocks);assert.equal(ocr,'pinned');return {name:im.ref.join('-'),nameImage:'png:'+im.ref.join('-'),nameTraces:[{sequence:{input:im.ref,output:'same'},glyphs:[]}]}},
 ocr:'pinned'
})
test('compatible registered profiles default to registered name workflow',()=>{
 const d=make();for(const revision of [78,80,81])assert.equal(hasRegisteredName({...d,profiles:[{...profile,revision}]}),true)
 for(const revision of [76,77])assert.equal(hasRegisteredName({...d,profiles:[{...profile,revision}]}),false)
 assert.equal(hasRegisteredName({...d,profiles:[{...profile,blocks:[{kind:'mc'}]}]}),false)
 assert.equal(hasRegisteredName({...d,profiles:[]}),false)
 assert.equal(hasRegisteredName({...d,mapping:[[1]],paired:false,next:0}),false)
})
test('bulk selects only unchecked rows and saved source refs survive removed and replacement papers',()=>{
 const d=make(),ts=nameTargets(d)
 assert.deepEqual(ts.map(t=>t.i),[0,2])
 assert.deepEqual(ts.map(t=>sourceForName(d,t)),[[3,4],[8,7]])
 assert.deepEqual(nameTargets(d,[1]).map(t=>t.i),[1])
})
test('bulk and individual route produce identical input/output traces for the same source',async()=>{
 const d=make(),t=nameTargets(d)[1],single=nameTargets(d,[2])[0],reader=mock()
 const result=await readRegisteredName(d,single,reader)
 let saved=0
 const out=await runNameTargets(d,nameTargets(d),{read:t=>readRegisteredName(d,t,reader),active:()=>true,persist:async()=>saved++})
 assert.deepEqual(out.completed,[0,2]);assert.equal(saved,2)
 assert.deepEqual(d.rows[2].nameRead.traces,result.nameTraces)
 assert.equal(d.rows[2].nameRead.image,result.nameImage);assert.equal(d.rows[2].nameRead.previous.image,'oldC')
 assert.equal(d.rows[1].nameRead.image,'oldB');assert.equal(d.rows[1].name,'Teacher confirmed B')
 assert.deepEqual(d.rows.map(r=>r.cells[0].score),[1,0,null])
 assert.deepEqual(d.rows.map(r=>r.check),[true,false,true])
 assert.deepEqual((await readRegisteredName(d,t,reader)).nameTraces,result.nameTraces)
})
test('individual evidence refresh on confirmed student never renames or unconfirms',async()=>{
 const d=make(),t=nameTargets(d,[1])[0],r=await readRegisteredName(d,t,mock())
 saveNameEvidence(d,t,r);assert.equal(d.rows[1].name,'Teacher confirmed B');assert.equal(d.rows[1].check,false);assert.equal(d.rows[1].nameRead.previous.image,'oldB')
})
test('a registration failure does not erase prior evidence or prevent reading next student',async()=>{
 const d=make(),out=await runNameTargets(d,nameTargets(d),{read:async t=>{if(t.i===0)throw Error('No registered name crop.');return readRegisteredName(d,t,mock())},active:()=>true})
 assert.deepEqual(out.completed,[2]);assert.deepEqual(out.failures,[{i:0,reason:'No registered name crop.'}]);assert.equal(d.rows[0].nameRead,undefined)
})
test('interruption saves completed work and never applies in-flight result',async()=>{
 const d=make();let active=true,saved=0
 const out=await runNameTargets(d,nameTargets(d),{read:async t=>{if(t.i===2)active=false;return readRegisteredName(d,t,mock())},active:()=>active,persist:async()=>saved++})
 assert.deepEqual(out.completed,[0]);assert.equal(out.stopped,true);assert.equal(saved,1);assert.equal(d.rows[2].nameRead.image,'oldC')
})
test('new confirmation or changed paper during bulk read prevents committing stale evidence',async()=>{
 const d=make(),ts=nameTargets(d)
 const summary=await runNameTargets(d,ts,{read:async t=>{if(t.i===0)t.row.check=false;else d.rows[t.i]={...t.row};return {nameImage:'new'}},active:()=>true})
 assert.deepEqual(summary.skipped,[0,2]);assert.deepEqual(summary.completed,[])
 assert.equal(d.rows[0].nameRead,undefined);assert.equal(d.rows[2].nameRead.image,'oldC')
})
test('unpaired stack fallback reads all physical pages in order and retries only failed pages',()=>{
 const d={...make(),mapping:[[1,3],[2,4]],paired:false,next:0}
 assert.equal(pairingPending(d),true)
 const targets=nameTargets(d,null,{manual:true});assert.deepEqual(targets.map(t=>sourceForName(d,t)),[[3,1],[3,2],[3,3],[3,4]])
 assert.deepEqual(nameTargets(d,[3],{manual:true}).map(t=>t.ref),[[3,4]])
 saveNameEvidence(d,targets[2],{name:'PAGE3',nameImage:'third'});assert.equal(d.pageReads[2].text,'PAGE3');assert.equal(d.rows[2].nameRead.image,'oldC')
})
test('missing registered name region is reported without guessing crop',async()=>{
 const d=make(),reader=mock();reader.register=async()=>[{kind:'mc'}]
 await assert.rejects(()=>readRegisteredName(d,nameTargets(d)[0],reader),/No registered name crop/)
})
test('bulk Read names commits a provisional candidate, not an identity or mark decision',async()=>{
 const d=make();d.rows[0].name='Paper 4'
 const result={name:'AVERYBROOKS',nameImage:'fresh',writtenName:'AVERYBROKS',bubbleName:'AV?RYBROOKS',nameFusion:[{slots:[]}],nameTraces:[]}
 const out=await runNameTargets(d,nameTargets(d,[0]),{read:async()=>result,active:()=>true})
 assert.deepEqual(out.completed,[0]);assert.equal(d.rows[0].name,'AVERYBROOKS');assert.equal(d.rows[0].check,true)
 assert.equal(d.rows[0].identityStatus,'suggested');assert.deepEqual(d.rows[0].cells,[{score:1}]);assert.equal(d.rows[0].nameRead.bubbles,result.bubbleName)
})
test('all names is explicit opt-in, including a fully confirmed class',()=>{
 const d=make()
 assert.deepEqual(bulkNameTargets(d).map(t=>t.i),[0,2])
 assert.deepEqual(bulkNameTargets(d,'all').map(t=>t.i),[0,1,2])
 for(const r of d.rows)r.check=false
 assert.deepEqual(bulkNameTargets(d),[])
 assert.deepEqual(bulkNameTargets(d,'all').map(t=>t.i),[0,1,2])
 assert.throws(()=>bulkNameTargets(d,'unknown'))
})
test('all reread preserves confirmed identity, response marks, audit and old evidence; unchecked still provisional',async()=>{
 const d=make();Object.assign(d.rows[1],{name:'Noor Davis',identityStatus:'teacher-confirmed',audit:[{teacher:'original'}]})
 const before=structuredClone(d.rows[1]);let saved=0
 const out=await runNameTargets(d,bulkNameTargets(d,'all'),{read:async t=>({name:t.i===1?'NOORDAVIS':'AVERY',nameImage:'fresh'+t.i,writtenName:'NOORDA?IS',bubbleName:'NOOR DAVIS'}),active:()=>true,persist:async()=>saved++})
 assert.deepEqual(out.completed,[0,1,2]);assert.equal(saved,3)
 const {nameRead,...rest}=d.rows[1],{nameRead:old,...oldRest}=before
 assert.deepEqual(rest,oldRest);assert.deepEqual(nameRead.previous,old);assert.equal(nameRead.image,'fresh1')
 assert.deepEqual(confirmedNameComparisons(d,out.completed),[{i:1,confirmed:'Noor Davis',reading:'NOORDAVIS',status:'match'}])
 assert.equal(d.rows[0].name,'AVERY');assert.equal(d.rows[0].check,true)
})
test('comparison flags different and inconclusive fresh evidence, excludes unchecked and failures',()=>{
 const d={rows:[
 {name:'Noor Davis',nameRead:{text:'NOR DAVIS'}},
 {name:'Avery Brooks',nameRead:{text:'AVERY BRO?KS'}},
 {name:'Éva O’Neil',nameRead:{text:"EVAONEIL"}},
 {name:'Confirmed',nameRead:{text:''}},
 {name:'Unresolved',check:true,nameRead:{text:'X'}},
 {name:'Old',nameRead:{text:'STALE'}}]}
 assert.deepEqual(confirmedNameComparisons(d,[0,1,2,3,4]).map(c=>[c.i,c.status]),[[0,'different'],[1,'inconclusive'],[2,'match'],[3,'inconclusive']])
})
test('all scope does not overwrite stale or failed confirmed evidence',async()=>{
 const d=make();d.rows[0].check=false;d.rows[1].check=false
 const out=await runNameTargets(d,bulkNameTargets(d,'all'),{read:async t=>{
 if(t.i===0){d.rows[0]={...t.row};return {name:'STALE',nameImage:'stale'}}
 if(t.i===1)throw Error('Original unavailable')
 return {name:'FRESH',nameImage:'fresh'}
 },active:()=>true})
 assert.deepEqual(out.skipped,[0]);assert.deepEqual(out.failures,[{i:1,reason:'Original unavailable'}]);assert.deepEqual(out.completed,[2])
 assert.equal(d.rows[1].nameRead.image,'oldB');assert.equal(d.rows[0].nameRead,undefined)
 assert.deepEqual(confirmedNameComparisons(d,out.completed),[])
})
test('reset clears active identities, confirmation and old suggestions but preserves all other fields and audit',()=>{
 const d=make();d.log=[{text:'prior adjudication',date:1}];d.rows[1].identityStatus='teacher-confirmed'
 d.rows[1].refs={0:[9,14]};d.rows[1].cells=[{score:0,method:'teacher correction',previous:{score:1},draft:'2'}];d.rows[1].audit=[{old:'1',new:'2'}]
 const prior=structuredClone(d),refs=d.rows[1].refs,cells=d.rows[1].cells
 resetNameIdentities(d,123)
 assert.deepEqual(d.rows.map(r=>r.name),['Paper 1','Paper 2','Paper 3'])
 assert.ok(d.rows.every(r=>r.check&&r.identityStatus==='unresolved'&&!Object.hasOwn(r,'nameRead')))
 assert.equal(d.rows[1].refs,refs);assert.equal(d.rows[1].cells,cells)
 for(const [i,row] of d.rows.entries()){
  const {name,check,identityStatus,nameRead,nameResetHistory84,...rest}=row
  const {name:oldName,check:oldCheck,identityStatus:oldStatus,nameRead:oldRead,...oldRest}=prior.rows[i]
  assert.deepEqual(rest,oldRest)
  assert.deepEqual(nameResetHistory84,[{date:123,name:oldName,check:oldCheck,identityStatus:oldStatus,nameRead:oldRead}])
 }
 assert.deepEqual(d.log.slice(0,-1),prior.log);assert.match(d.log.at(-1).text,/Reset and reread all 3 names/)
})
test('fresh reset reread leaves failures, blanks, and interruption unchecked without any old name',async()=>{
 const d=make();d.log=[];resetNameIdentities(d,123)
 const out=await runNameTargets(d,bulkNameTargets(d),{read:async t=>{
  if(t.i===0)return {name:'FRESH NAME',nameImage:'fresh'}
  if(t.i===1)throw Error('No registered name crop')
  return {name:'',nameImage:'blank'}
 },active:()=>true})
 assert.deepEqual(out.completed,[0,2]);assert.deepEqual(out.failures,[{i:1,reason:'No registered name crop'}])
 assert.deepEqual(d.rows.map(r=>r.name),['FRESH NAME','Paper 2','Paper 3'])
 assert.ok(d.rows.every(r=>r.check));assert.equal(d.rows[0].identityStatus,'suggested')
 assert.equal(d.rows[1].nameRead,undefined);assert.equal(d.rows[2].nameRead.text,'')
 assert.equal(d.rows[1].nameResetHistory84[0].name,'Teacher confirmed B')
 resetNameIdentities(d,124);let active=true
 const stopped=await runNameTargets(d,bulkNameTargets(d),{read:async()=>{active=false;return {name:'STALE',nameImage:'stale'}},active:()=>active})
 assert.equal(stopped.stopped,true);assert.ok(d.rows.every(r=>r.check&&!r.nameRead));assert.deepEqual(d.rows.map(r=>r.name),['Paper 1','Paper 2','Paper 3'])
 assert.equal(d.rows[1].nameResetHistory84.length,2)
})
test('failed reset persistence restores exact prior state and field presence',()=>{
 const d=make();d.log=[{text:'old'}];const before=structuredClone(d)
 const undo=resetNameIdentities(d,123);undo();assert.deepEqual(d,before)
})
test('reset cannot proceed on an unregistered profile or unpaired stack',()=>{
 const d=make();d.log=[];d.profiles=[];const old=structuredClone(d)
 assert.throws(()=>resetNameIdentities(d),/No compatible/);assert.deepEqual(d,old)
 d.profiles=[profile];d.mapping=[[1,2]];d.paired=false;d.next=0
 assert.throws(()=>resetNameIdentities(d),/No compatible/)
})
