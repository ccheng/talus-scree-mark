import test from 'node:test';
import assert from 'node:assert/strict';
import {features68} from '../alberta-scanner-test/src/scanner-features-v68.js';
import {ensemble,logOdds} from '../alberta-scanner-test/src/scanner-ensemble-v68.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const read=sequence=>({sequence,confidence:.99});
const input={reads:{raw:read('5.5'),two:read('5.5'),full:read('7.5')},slots:[...'545 '].map(label=>({cnn:[label===' '?'blank':label,.98]}))};
test('Only complete reader outputs become candidates and duplicate crops never create new words',()=>{
 assert.deepEqual(features68(input).vectors.map(v=>v.word),['5.5 ','7.5 ','545 ']);
 const r=ensemble(input);
 assert.ok(['5.5 ','7.5 ','545 '].includes(r.top));
 assert.ok(Number.isFinite(r.probability));
 assert.deepEqual(r,ensemble({...input,key:'1234',points:1,bubbles:'1234',pixels:[0,1]}));
});
test('Malformed decimals, missing frames and incomplete readers fail closed',()=>{
 assert.equal(ensemble({}).word,null);
 assert.equal(ensemble({reads:{padded:read('3..5'),raw:read('44.')},slots:[{cnn:['1',1]}]}).top,undefined);
});
test('Ties cannot produce an accepted answer',()=>{
 const r=ensemble(input,{kind:'logit',w:[0],b:10,slope:1,intercept:0,threshold:.95});
 assert.equal(r.reason,'tie');assert.equal(r.word,null);
});
test('Inference supports regularized linear, boosted and rectified network exports',()=>{
 assert.equal(logOdds([2],{kind:'logit',w:[3],b:1}),7);
 assert.equal(logOdds([2],{kind:'boost',trees:[[0,1,5,3]],rate:2,offset:1}),7);
 assert.equal(logOdds([2],{kind:'net',layers:[[[[1],[-1]],[0,0]],[[[3,2]],[1]]]}),7);
});
test('A proposal equal to the key leaves grading untouched and detailed scores stay local',()=>{
 const hand={status:'uncertain',sequences:{stack:{word:'8877',probability:.999}}};
 const grade=provisional(makeTemplate({mc:[],nr:[[]]}),{NR1:'8877'},{mc:[],nr:[{value:'1111',hand}]},true);
 assert.equal(grade.pending,1);assert.equal(grade.score,0);
 const d=createScannerDiagnostics('12345678');
 d.v68({stackWords:7,stackMs:3,stack:'secret',candidate:'secret'});d.finish(true);
 assert.equal(JSON.parse(d.json()).v68.stackWords,7);assert.ok(!d.json().includes('secret'));
});
