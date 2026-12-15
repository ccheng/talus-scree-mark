import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFrame,compareWriting} from '../alberta-scanner-test/src/scanner-handwriting-v64.js';
import {features} from '../alberta-scanner-test/src/scanner-hog-v65.js';
import {inferHog,inferLinear,hogWord} from '../alberta-scanner-test/src/scanner-ffn-v65.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';
const frame=(dot=false)=>{
 const pixels=new Uint8Array(36*52).fill(255);
 if(dot)for(let j=34;j<39;j++)pixels.fill(15,36*j+15,36*j+20);
 return {pixels,width:36,height:52};
};
test('Native compact models keep blank and dot distinct',()=>{
 for(const dot of [false,true]){
  const b=frame(dot),before=b.pixels.slice(),x=features(b,normalizeFrame(b));
  assert.equal(x.length,340);
  for(const f of [inferHog,inferLinear]){
   const q=f(x);assert.equal(q.label,dot?'.':'blank');
   assert.ok(q.confidence>=0&&q.confidence<=1);
   assert.throws(()=>f(x.slice(1)));
  }
  assert.deepEqual(before,b.pixels);
 }
});
test('Uncertainty, tiny digit and contradictory blank stay unresolved',()=>{
 const s=(kind,label)=>({kind,hog:{label}});
 assert.equal(hogWord([s('uncertain','1'),s('small','9'),s('blank','3'),s('ink','other')]),'????');
 assert.equal(hogWord([s('ink','1'),s('small','.'),s('ink','3'),s('blank','blank')]),'1.3 ');
});
test('Both readers are confined to comparison, including when a candidate matches the key',async()=>{
 const b={papers:true,id:'NR1',originals:[frame(),frame(true),frame(),frame()]};
 const h={status:'uncertain',rows:[],candidates:[]},counts={hogFrames:0,hogMs:0};
 await compareWriting([b],new Map([['NR1',h]]),async p=>p.map(()=>null),async p=>p.map(()=>null),counts);
 assert.equal(counts.hogFrames,1);
 assert.equal(h.comparison.slots[1].linear.label,'.');
 assert.equal(h.comparison.slots[0].hog.label,'blank');
 h.comparison.hog.word=h.comparison.linear.word='1234';
 const t=makeTemplate({mc:[],nr:[[]]});
 const g=provisional(t,{NR1:'1234'},{mc:[],nr:[{value:'1111',hand:h}]},true);
 assert.equal(g.pending,1);assert.equal(g.score,0);
});
test('Diagnostics permit only aggregate model metrics',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v65({hogFrames:7,linearWords:5,hogMs:5.721,word:'secret',slots:'secret'});
 d.finish(true);assert.equal(JSON.parse(d.json()).v65.hogFrames,7);
 assert.ok(!d.json().includes('secret'));
});
