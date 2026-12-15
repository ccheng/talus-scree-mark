import test from 'node:test';
import assert from 'node:assert/strict';
import {acquireSequences,arbitrate,inspectBlank,compareSequences} from '../alberta-scanner-test/src/scanner-sequences-v66.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';

const boxes=[12,42,72,102].map(x=>({x,y:12,width:24,height:48}));
const originals=()=>boxes.map(b=>({...b,pixels:new Uint8Array(24*48).fill(255)}));
test('Continuous strips retain ink between boxes and outside the detected top',()=>{
 const values=new Uint8Array(144*80).fill(255);
 for(let y=8;y<36;y++)values.fill(0,y*144+36,y*144+41);
 const v=acquireSequences({width:144,height:80,values},boxes,originals());
 for(const c of [v.raw,v.padded,v.attenuated]){
  assert.ok(c.preserveFrame&&c.sequence&&c.pixels.includes(0));
  assert.ok(c.width<=192&&c.height<=48);
 }
 for(const c of [v.full,v.two,v.four]){
  assert.equal(c.width,4*24+12);assert.equal(c.height,48);assert.ok(c.pixels.every(p=>p===255));
 }
 assert.deepEqual(acquireSequences({},[],[]),{});
});
test('Blank evidence tolerates a frame and isolated faint dust, keeps small dots',()=>{
 const b=originals()[0];
 for(let i=0;i<48;i++)b.pixels[i*24]=0;
 b.pixels.fill(0,0,24);b.pixels[117]=240;
 assert.equal(inspectBlank(b),'blank');
 b.pixels[118]=240;assert.equal(inspectBlank(b),'unknown');
 b.pixels[915]=70;assert.equal(inspectBlank(b),'ink');
 assert.equal(inspectBlank(null),'unknown');
});
test('Only complete compatible transcriptions qualify, including repeated digits and decimals',()=>{
 const states=['ink','ink','ink','blank'],r={sequence:'7.7'};
 assert.equal(arbitrate({raw:r,two:r},states).word,'7.7 ');
 assert.equal(arbitrate({raw:r,padded:r},states).word,null);
 assert.equal(arbitrate({raw:r,four:r},states.map(()=> 'ink')).word,null);
 assert.equal(arbitrate({raw:r,four:r},['ink','blank','ink','ink']).word,null);
 assert.equal(arbitrate({raw:r,four:r,two:{sequence:'771'}},states).reason,'conflict');
 assert.equal(arbitrate({raw:{sequence:'2.'},two:{sequence:'2.'}},states).word,null);
});
test('Diagnostic success and incomplete OCR leave the grade pending',async()=>{
 const b={papers:boxes.map(()=>[null,null]),id:'NR1',originals:originals()};
 for(const o of b.originals)o.pixels[99]=0;
 const h={status:'uncertain',rows:[{sequence:'1234'}]},m=new Map([[b.id,h]]);
 const run=ocr=>{b.inputs={raw:b.originals[0]};return compareSequences([b],m,ocr,{});};
 await run(async()=>[{status:'sequence',sequence:'1234',score:.99}]);
 assert.equal(h.sequences.decision.word,'1234');
 const grade=()=>provisional(makeTemplate({mc:[],nr:[[]]}),{NR1:'1234'},{mc:[],nr:[{value:'1111',hand:h}]},true);
 assert.equal(grade().pending,1);assert.equal(grade().score,0);
 await assert.rejects(run(async()=>[]));assert.equal(grade().pending,1);
});
test('Shareable diagnostics exclude predictions',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v66({sequenceShared:1,read_raw:3,word:'secret',pixels:'secret'});
 d.finish(true);assert.equal(JSON.parse(d.json()).v66.read_raw,3);
 assert.ok(!d.json().includes('secret'));
});
