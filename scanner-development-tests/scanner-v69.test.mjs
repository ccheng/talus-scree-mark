import test from 'node:test';
import assert from 'node:assert/strict';
import {align,buildSlots} from '../alberta-scanner-test/src/scanner-slots-v69.js';
import {character69} from '../alberta-scanner-test/src/scanner-character-v69.js';
import {safeHandRowResult} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const tok=(label,x)=>({x,label,step:2,score:.9,scores:Array(11).fill(.01)});
test('CTC emissions preserve the gap and repeated digits',()=>{
 const r={sequence:'778',tokens:[tok('7',.12),tok('7',.61),tok('8',.89)]};
 assert.deepEqual(align(r).map(t=>t?.label),['7',undefined,'7','8']);
 assert.ok(align({...r,tokens:[tok('7',.12),tok('7',.16),tok('8',.9)]}).every(t=>!t));
 assert.ok(align({sequence:'1',tokens:[tok('1',.25)]}).every(t=>!t));
});
test('Token metadata is numeric and isolated from arbitrary OCR strings',()=>{
 const r=safeHandRowResult({status:'sequence',sequence:'5',tokens:[{...tok('5',.63),text:'secret'}]});
 assert.equal(r.tokens[0].step,2);assert.ok(!JSON.stringify(r).includes('secret'));
 assert.equal(safeHandRowResult({status:'other',sequence:'Q',tokens:[tok('Q',.1)]}).tokens,undefined);
});
const model={layers:[[Array.from({length:13},(_,i)=>Array.from({length:278},(_,k)=>k===i+6?12:0)),Array(13).fill(0)]],threshold:.96,w:Array(9).fill(0),b:8};
const sample=indices=>({slots:indices.map(i=>({distribution:Array.from({length:13},(_,k)=>Number(k===i))})),evidence:[{},{},{},{}]});
test('Four independent slots can compose an unseen transcription without bubble or key inputs',()=>{
 const a=sample([7,10,7,11]);
 assert.equal(buildSlots(a)[0].length,278);
 const result=character69(a,model);assert.equal(result.word,'7.7 ');
 assert.deepEqual(result,character69({...a,key:'7777',bubble:'7123'},model));
 assert.equal(character69(sample([7,11,7,11]),model).word,null);
 assert.equal(character69(sample([11,11,11,11]),model).word,null);
 assert.equal(character69({},model).word,null);
 assert.equal(character69(a,{...model,b:-1}).word,null);
});
test('Character proposals are always diagnostic, and aggregate JSON discloses no answers',()=>{
 const hand={status:'uncertain',sequences:{character:{word:'8877',probability:.999}}};
 const g=provisional(makeTemplate({mc:[],nr:[[]]}),{NR1:'8877'},{mc:[],nr:[{value:'1111',hand}]},true);
 assert.equal(g.score,0);assert.equal(g.pending,1);
 const d=createScannerDiagnostics('12345678');
 d.v69({characterWords:2,word:'secret',tokens:'secret'});d.finish(true);
 assert.equal(JSON.parse(d.json()).v69.characterWords,2);assert.ok(!d.json().includes('secret'));
});
