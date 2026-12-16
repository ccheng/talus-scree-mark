import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTemplate,collectiveCsv} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {verifyPrint} from '../alberta-scanner-test/src/scanner-collective.js';
import {route,simulate} from './v71c/policy.mjs';
import {paired} from './v71c/paired.mjs';
const t=makeTemplate({mc:[[1,2,3,4]],nr:[]}),key={MC1:'B'},read={mc:[{value:'B'}],nr:[]};
const base={keyReady:true,layoutReady:true,batchConfirmed:true,registered:true,version:'indistinguishable',peerPrint:'inconclusive'};
test('Inconclusive peer print differs from contradictory evidence',()=>{
 assert.equal(verifyPrint([],[]),false);
 assert.equal(simulate(t,key,read,base).grade.score,1);
 assert.equal(route({...base,batchConfirmed:false,peerPrint:'consistent'}),'confirm-stack');
 assert.equal(route({...base,version:'unreadable'}),'inspect-page');
 assert.equal(route({...base,peerPrint:'conflict'}),'inspect-page');
 assert.equal(route({...base,peerPrint:'conflict',pageConfirmed:true}),'provisional');
 assert.notEqual(route({...base,version:undefined}),'provisional');
});
test('Confirmed stack cannot override a mapping defect or explicit version conflict',()=>{
 for(const k of ['keyReady','layoutReady','registered'])assert.equal(simulate(t,key,read,{...base,[k]:false,pageConfirmed:true}).grade,null);
 const results=['match','conflict','match'].map((version,i)=>({page:i+1,reading:read,...simulate(t,key,read,{...base,version,pageConfirmed:true})}));
 assert.deepEqual(results.map(x=>x.grade.score),[1,'',1]);
 const csv=collectiveCsv({results}).split('\r\n');
 assert.match(csv[2],/"yes","","verify form"/);
});
test('Replay the V71B version controls through the proposed rule',()=>{
 const cases=JSON.parse(readFileSync(new URL('./v71b/forms.json',import.meta.url)));
 const actions=cases.map(r=>route({...base,peerPrint:'consistent',version:{matched:'match','version-conflict':'conflict',unconfirmed:'unreadable'}[r.identity]}));
 assert.equal(actions.filter(x=>x==='provisional').length,18);
 assert.equal(actions.filter(x=>x==='separate-form').length,3);
 assert.equal(actions.filter(x=>x==='inspect-page').length,3);
});
test('Paired audit detects cancelling errors, retains unresolved responses and counts time',()=>{
 const s={truth:[1,0,1],review:[false,true,true],human:[0,1,1],assisted:[1,0,null],humanSeconds:10,assistedSeconds:8};
 const r=paired([s]);
 assert.equal(r.human.wrongTotals,0);assert.equal(r.human.affectedSheets,1);
 assert.equal(r.humanOnlyErrors,2);assert.equal(r.pairedItems,2);
 assert.equal(r.assisted.pendingSheets,1);assert.equal(r.reviewed,2);
 assert.equal(r.assisted.seconds,8);assert.throws(()=>paired([{...s,human:[1]}]));
});
