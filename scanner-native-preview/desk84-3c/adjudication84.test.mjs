import test from 'node:test'
import assert from 'node:assert/strict'
import {initialResponse,confirmResponse,proposed,response,recheck,legacySourceAudit,bubbleSuggestion} from './adjudication84.js'
import {decision} from './nr-order.js'
import {mergePage,protectedCell} from './reprocess83.js'
const q={id:'NR1',type:'NR',part:0,key:'410 '}
const cell=()=>({value:'416 ',suggestions:['410 '],score:null,method:'review',image:'original hand',bubbleImage:'original bubbles',trace:{reason:'uncertainty'}})
test('frozen automatic grading still accepts either verified correct source',()=>assert.equal(decision(q,'410_','416_').score,1))
test('conflicting suggestions are not chosen automatically or from the key',()=>{assert.equal(initialResponse(cell()),'????');assert.equal(initialResponse({...cell(),suggestions:['416 ']}),'416_')})
test('teacher adjudication wins even where other source matches key',()=>{
 const c=cell();assert.equal(confirmResponse(c,q,'416_',100),true);assert.equal(c.score,0);assert.equal(response(c),'416 ');assert.equal(c.suggestions[0],'410 ')
 assert.equal(c.value,'416 ');assert.equal(c.image,'original hand');assert.equal(c.bubbleImage,'original bubbles');assert.equal(c.before.score,null);assert.equal(c.adjudication84.at,100)
 assert.equal(legacySourceAudit(c).handAccepted,false);assert.equal(legacySourceAudit(c).bubbleAccepted,false)
})
test('either suggestion or a third answer can be confirmed, blanks score normally',()=>{
 for(const [v,score] of [['410_',1],['416_',0],['417_',0],['____',0]]){const c=cell();assert.equal(confirmResponse(c,q,v),true);assert.equal(c.score,score)}
 assert.equal(proposed({...q,anyOrder:true},'014_').score,1)
})
test('incomplete, invalid and held responses cannot be committed',()=>{
 for(const v of ['41??','4..1','.410']){const c=cell();assert.equal(confirmResponse(c,q,v),false);assert.equal(c.score,null)}
 const c={...cell(),held:true};assert.equal(confirmResponse(c,q,'410_'),false)
})
test('manual response and undo history retain authority through regrading and explicit mark overrides',()=>{
 const c=cell();confirmResponse(c,q,'014_');assert.equal(c.score,0);confirmResponse(c,q,'416_');recheck(c,{...q,anyOrder:true});assert.equal(c.score,0);assert.equal(c.before.score,1)
 c.method='Teacher override';c.score=1;recheck(c,q);assert.equal(c.score,1);assert.equal(c.before.score,0)
})
test('legacy dual-source decisions not silently migrated or regraded differently',()=>{
 const c={value:'416 ',originalBubble:'416 ',confirmedBubble:'416 ',edit:'410 ',method:'Teacher transcription',score:1}
 assert.equal(initialResponse(c),'????');assert.equal(response(c),'410  / 416 ');recheck(c,q);assert.equal(c.score,1);assert.equal(c.adjudication84,undefined)
})
test('unknown OMR slots stay unknown and draft survives serialization',()=>{
 const c={...cell(),omrSlots:[{state:'MARKED',value:'4'},{state:'MARKED',value:'1'},{state:'MARKED',value:'6'},{state:'UNCERTAIN',value:' '}]}
 assert.equal(bubbleSuggestion(c),'416?');c.adjudicationDraft84='417?';assert.equal(initialResponse(JSON.parse(JSON.stringify(c))),'417?')
})
test('reprocessing protects new drafts, confirmed manual outcome and original evidence',()=>{
 const c=cell();c.adjudicationDraft84='417?';assert.equal(protectedCell(c,q),true);confirmResponse(c,q,'416_')
 const r={cells:[c]},v={qs:[q]};mergePage(v,r,0,{items:[{id:q.id}]},()=>({...cell(),value:'410 ',score:1,image:'new image'}))
 assert.equal(r.cells[0].score,0);assert.equal(r.cells[0].adjudication84.response,'416 ');assert.equal(r.cells[0].image,'original hand');assert.equal(r.cells[0].before.score,null)
})
