// Cross-runtime parity for every held-out score, including synthetic controls.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {inferHog,inferLinear,labels} from '../../alberta-scanner-test/src/scanner-ffn-v65.js';
for(const suffix of ['', '.linear'])for(const name of ['clean','degraded']){
 const file=process.argv[2]+'/'+name;
 const input=new Float32Array(new Uint8Array(fs.readFileSync(file+'.x')).buffer);
 const pred=fs.readFileSync(file+suffix+'.pred'),score=new Float64Array(new Uint8Array(fs.readFileSync(file+suffix+'.score')).buffer);
 assert.equal(pred.length,13000);
 let max=0;
 for(let i=0;i<pred.length;i++){
  const q=(suffix?inferLinear:inferHog)(input.subarray(i*340,i*340+340));
  assert.equal(q.label,labels[pred[i]]);
  max=Math.max(max,Math.abs(q.confidence-score[i]));
 }
 assert.ok(max<1e-10);
 console.log(name,pred.length,max);
}
