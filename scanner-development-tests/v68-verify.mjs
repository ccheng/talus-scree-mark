import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ensemble} from '../alberta-scanner-test/src/scanner-ensemble-v68.js';
const root=process.argv[2];
for(const split of ['test','external']){
 const predicted=new Map(JSON.parse(readFileSync(root+'/'+split+'.pred')).map(([i,w,p])=>[i,[w,p]]));
 let time=0,accepted=0,wrong=0;
 for(const file of process.argv.slice(3)){
  for(const line of readFileSync(file,'utf8').trim().split('\n')){
   const row=JSON.parse(line);
   if(row.split!==split)continue;
   const start=performance.now(),r=ensemble(row);
   time+=performance.now()-start;
   const [w,p]=predicted.get(row.id);
   predicted.delete(row.id);
   assert.equal(r.top??'',w);
   assert.ok(Math.abs((r.probability??0)-p)<1e-6);
   if(r.word){accepted++;wrong+=Number(r.word!==row.word);}
  }
 }
 assert.equal(predicted.size,0);
 console.log({split,accepted,wrong,time});
}
