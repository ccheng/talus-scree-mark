import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTemplate,provisional,collectiveCsv} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {applyReview,rank73} from '../alberta-scanner-test/src/scanner-supervised-v73.js';
import {compare73} from '../alberta-scanner-test/src/scanner-sequence-v73.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t=makeTemplate({mc:[],nr:[[]]}),item=t.items[0],key='1.20';
function build(q,allowed=true){
 const reading={mc:[],nr:[q]};
 return {reading,grade:provisional(t,{NR1:key},reading,allowed),page:1};
}
test('Verified full handwriting can rescue a multiple once with exact positions',()=>{
 const p=build({reason:'multiple'});
 assert(!applyReview(p,0,'1.2 ',item,key));
 assert.equal(p.grade.pending,1);
 assert(applyReview(p,0,key,item,key));
 assert.equal(p.grade.score,1);assert.equal(p.grade.pending,0);
 assert(!applyReview(p,0,key,item,key));
 assert.match(collectiveCsv({results:[p]}),/teacher handwriting/);
});
test('Hold, unresolved bubbles, mismatched representations and already correct bubbles',()=>{
 for(const p of [build({value:'9999'},false),build({value:key})])assert(!applyReview(p,0,key,item,key));
 const p=build({value:'1.2 '});
 assert(applyReview(p,0,'9.20',item,key));assert.equal(p.grade.score,0);assert.equal(p.grade.pending,0);
 assert(!applyReview(build({reason:'missing'}),0,'    ',item,key));
 assert(!applyReview(build({value:'4444'}),0,' .20',item,key));
});
test('Missing emission supplies no complete strip without physical support',()=>{
 const read={sequence:'23',confidence:.9,tokens:[{x:.125,label:'2',score:.6},{x:.375,label:'3',score:.8}]};
 const input={reads:{raw:read},evidence:['ink','ink','blank','unknown'].map(state=>({state}))};
 assert.deepEqual(compare73(input).strips,[]);
 input.evidence[3].state='blank';
 const r=rank73(compare73(input));
 assert.equal(r.strips[0].word,'23  ');assert(r.candidates.some(t=>t.word==='23  '));
});
test('V73 diagnostics exclude transcriptions and raw data',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v73({sequence73:4,recoveredInput:['sensitive'],word:'9999'});
 const r=JSON.parse(d.json()).v73;
 assert.equal(r.sequence73,4);assert(!('word' in r||'recoveredInput' in r));
});
