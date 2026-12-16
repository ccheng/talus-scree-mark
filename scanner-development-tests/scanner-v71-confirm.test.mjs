import test from 'node:test';
import assert from 'node:assert/strict';
import {peerEvidence} from '../alberta-scanner-test/src/scanner-collective.js';
import {approvedPage} from '../alberta-scanner-test/src/scanner-review-v71.js';
import {provisional,makeTemplate,collectiveCsv} from '../alberta-scanner-test/src/scanner-collective-batch.js';
const tile=x=>Uint8Array.from({length:336},(_,i)=>Number(i%24===x));
const windows=x=>Array.from({length:8},()=>tile(x));
test('No usable peer print is inconclusive, distributed different print needs inspection',()=>{
 const w=windows(5),empty=windows(-1);
 assert.equal(peerEvidence(w,[w]),'inconclusive');
 assert.equal(peerEvidence(empty,[empty,empty]),'inconclusive');
 assert.equal(peerEvidence(w,[w,w]),'consistent');
 assert.equal(peerEvidence(windows(17),[w,w]),'inspect');
 assert.equal(peerEvidence(empty,[w,w]),'inspect');
 assert.equal(peerEvidence([tile(17),...w.slice(1)],[w,w]),'consistent');
});
test('A held page needs individual confirmation and permits no points in CSV',()=>{
 const c={batchConfirmed:true,inspected:new Set(),excluded:new Set()};
 const reading={mc:[{value:'B'}],nr:[],contrast:{mc:['D'],nr:[]}};
 const p={page:3,evidence:'inspect',reading};
 const t=makeTemplate({mc:[[1,2,3,4]],nr:[]});
 const grade=()=>provisional(t,{MC1:'B'},reading,approvedPage(p,c));
 assert.equal(grade().score,'');
 assert.match(collectiveCsv({results:[{...p,grade:grade()}]}),/"yes","","verify form"/);
 c.inspected.add(3);assert.equal(grade().score,1);
 c.excluded.add(3);assert.equal(grade().score,'');
 c.excluded.clear();p.evidence='inconclusive';assert.equal(grade().score,1);
 c.batchConfirmed=false;assert.equal(grade().score,'');
});
