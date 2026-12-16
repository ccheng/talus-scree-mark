import fs from 'node:fs';
import assert from 'node:assert/strict';
import {compare73} from '../../alberta-scanner-test/src/scanner-sequence-v73.js';
const read=name=>fs.readFileSync(process.env.OUT+'/'+name,'utf8');
for(const [set,prefix,start] of [['valid','rows',3000],['test','rows',4000],['external','ext',0],['usps','u',0],['uspsB','brow',500]]){
 const ref=JSON.parse(read('ref73'+set));
 let i=0;const rows=[];
 for(let n=start;i<ref.native.length;n+=50)for(const line of read(prefix+n).trim().split('\n')){
  const r=JSON.parse(line),v=compare73(r);rows.push([r.word,v.combined,v.candidates]);
  for(const key of Object.keys(ref))assert.equal(v[key],ref[key][i]);
  i++;
 }
 fs.writeFileSync(process.env.OUT+'/choice73'+set,JSON.stringify(rows));
 console.log(set,i);
}
