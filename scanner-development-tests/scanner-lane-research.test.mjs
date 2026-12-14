import test from 'node:test';
import assert from 'node:assert/strict';
import {filterValidatedRows,separateStructures} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
const page={width:612,height:792};
const row=(number,x=60)=>({number,observed:4,header:true,points:[0,1,2,3].map(i=>({x:x+16*i,y:80+14*number,radius:3.5}))});
function batch(n=17){
 return Array.from({length:5},(_,k)=>{
  const rows=Array.from({length:n},(_,j)=>row(j+1)),rings=structuredClone(rows.flatMap(r=>r.points));
  for(const r of rows.slice(5,9)){r.header=false;r.observed=3;r.points[1].radius=null;}
  return {index:k+1,rows,rings};
 });
}
import {rebuildLanes} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
function replay(s){
 const trial=rebuildLanes(s,[],{},true);
 return corroborateScannerMc(filterValidatedRows(trial,[]),page);
}
for(const mode of ['missing numbers','missing proposals']){
 test('research only: '+mode+' with intact physical evidence',()=>{
  const s=batch();
  for(const p of s){
   if(mode==='missing numbers')p.rows.slice(5,9).forEach(r=>r.number=null);
   else p.rows.splice(5,4);
  }
  const frozen=structuredClone(s);
  assert.equal(corroborateScannerMc(filterValidatedRows(s,[]),page).stats.accepted,13);
  const trial=replay(s);
  assert.equal(trial.status,'corroborated');assert.equal(trial.stats.accepted,17);
  assert.deepEqual(s,frozen);
 });
}
test('do not bridge missing sites, section gaps, fifth options or competing identities',()=>{
 for(const edit of [p=>p.rings.splice(21,1),p=>p.rings.push({...p.rings[21]}),
   p=>p.rings.push({...p.rings[20],x:124}),p=>p.rows.push(row(6,300)),
   p=>p.rows.slice(5).forEach(r=>r.points.forEach(q=>q.y+=12))]){
  const s=batch();for(const p of s){p.rows.splice(5,4);edit(p);}
  assert.equal(replay(s).status,'unresolved',String(edit));
 }
});
