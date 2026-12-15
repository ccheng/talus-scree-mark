import {readFileSync} from 'node:fs';
import {features68} from '../alberta-scanner-test/src/scanner-features-v68.js';
import {buildSlots,support} from '../alberta-scanner-test/src/scanner-slots-v69.js';
for(const file of process.argv.slice(2)){
 for(const line of readFileSync(file,'utf8').trim().split('\n')){
  const r=JSON.parse(line);
  if((r.split==='test'||r.split==='external')!==!!process.env.FINAL)continue;
  const {votes}=features68(r);
  console.log(JSON.stringify([r.id,r.split,r.word,r.base,r.stack,r.hard,votes,buildSlots(r),support(r.reads)]));
 }
}
