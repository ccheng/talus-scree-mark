import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {character69} from '../alberta-scanner-test/src/scanner-character-v69.js';
const root=process.argv[2];
for(const split of ['test','external']){
 const pred=new Map(JSON.parse(readFileSync(root+'/'+split+'.pred')).map(([i,...rest])=>[i,rest]));
 let time=0,total=0,maxDiff=0;
 for(const f of process.argv.slice(3))for(const line of readFileSync(f,'utf8').trim().split('\n')){
  const r=JSON.parse(line);
  if(r.split!==split)continue;
  const start=performance.now(),a=character69(r);
  time+=performance.now()-start;total++;
  const [w,p,v]=pred.get(r.id);
  pred.delete(r.id);
  assert.equal(a.top,w);assert.equal(a.word??'',v);
  maxDiff=Math.max(maxDiff,Math.abs(p-a.probability));
 }
 assert.ok(maxDiff<1e-6);assert.equal(pred.size,0);console.log({split,total,time,maxDiff});
}
