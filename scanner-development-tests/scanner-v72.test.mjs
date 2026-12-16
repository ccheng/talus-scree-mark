import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {shellAssets} from '../alberta-scanner-test/precache.generated.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {makeTemplate,provisional,collectiveCsv} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {compare72} from '../alberta-scanner-test/src/scanner-hybrid-v72.js';
test('V72 specialist and heads are pinned in the offline shell',()=>{
 for(const file of ['assets/tiny-ocr/tsilva.onnx','src/scanner-weights-v72.js','src/scanner-hybrid-v72.js']){
  const bytes=readFileSync(new URL('../alberta-scanner-test/'+file,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),shellAssets[file]);
 }
});
test('Missing isolated frames cannot produce a V72 proposal',async()=>{
 await assert.rejects(compare72({},null,[]),/Incomplete frame/);
});
test('V72 proposals never supply a grade even if the proposal matches the key',()=>{
 const template=makeTemplate({mc:[],nr:[[]]}),key={NR1:'7339'};
 const reading={mc:[],nr:[{value:'7777',hand:{status:'uncertain',sequences:{v72:{padded:{word:'7339'}}}}}]};
 const grade=provisional(template,key,reading,true);
 assert.equal(grade.pending,1);
 assert.equal(grade.items[0].points,0);
 assert.match(collectiveCsv({results:[{page:1,reading,grade}]}),/7339/);
 const d=createScannerDiagnostics('12345678');
 d.v72({hybridRows:1,hybridWords:1,word:'7339',digits:[9,8,7]});
 assert.equal(JSON.parse(d.json()).v72.hybridWords,1);
 assert(!d.json().includes('7339'));
});
