import test from 'node:test';
import assert from 'node:assert/strict';
import {filterValidatedRows,separateStructures} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {localPrintCheck} from '../alberta-scanner-test/src/cp29/engine.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const page={width:612,height:792};
const row=(number,x=60)=>({number,observed:4,header:true,points:[0,1,2,3].map(i=>({x:x+16*i,y:80+14*number,radius:3.5}))});
function batch(n=17){
 return Array.from({length:5},(_,k)=>{
  const rows=Array.from({length:n},(_,j)=>row(j+1)),rings=structuredClone(rows.flatMap(r=>r.points));
  for(const r of rows.slice(5,9)){r.header=false;r.observed=3;r.points[1].radius=null;}
  return {index:k+1,rows,rings};
 });
}
test('measured rings recover four interior rows across different form lengths',()=>{
 for(const n of [13,17,27]){
  const d=createScannerDiagnostics('12345678'),s=batch(n);
  const result=corroborateScannerMc(filterValidatedRows(s,[],d),page);
  assert.equal(result.status,'corroborated');assert.equal(result.stats.accepted,n);
  assert.equal(JSON.parse(d.json()).v54.laneRecovered,4);
  assert.equal(s[0].rows[5].points[1].radius,null);
 }
});
test('no inferred sites, competing numbers, duplicate rings or off-pitch rows',()=>{
 for(const edit of [s=>s.rings=[],s=>s.rows[5].number=12,s=>s.rings.push({...s.rings[21]}),
  s=>s.rows[5].points.forEach(p=>p.y+=4)]){
  const samples=batch();samples.forEach(edit);
  assert.equal(corroborateScannerMc(filterValidatedRows(samples,[],null),page).status,'unresolved');
 }
});
test('mixed windows must have independent owners for every measured site',()=>{
 const grid={bounds:{x:119,y:88,width:60,height:12},items:[{slots:[{choices:row(1,124).points}]}]};
 const samples=batch();
 for(const s of samples)s.rows.push({...row(1,76),header:false});
 const stats={};
 assert.equal(separateStructures(samples,[grid],stats)[0].rows.length,17);
 assert.equal(stats.mixedWindows,5);
 samples[0].rows.at(-1).points[3].x+=4;
 assert.equal(separateStructures(samples,[grid],{})[0].rows.length,18);
});
function local(mode){
 const rows=[{state:'contradicted',x:300,y:300,band:2}];
 for(let i=0;i<12;i++)rows.push({state:'matched',x:120+i%4*110,y:120+Math.floor(i/4)*90,
  band:Math.floor(i/4),ncc:.94,dx:1,dy:0});
 const tile={x:300,y:300,w:96,h:48,ink:.25,samples:[]};
 const pixels=new Float32Array(600*600).fill(1);
 for(let j=-24;j<24;j+=3)for(let i=-48;i<48;i+=3){
  const dark=i%12===0;
  tile.samples.push(dark?0:1);
  if(mode==='changed'?!dark:dark||mode==='added'&&j<0)pixels[(300+j)*600+301+i]=0;
 }
 if(mode==='drift')rows[3].dx=8;
 if(mode==='distributed')rows[1].state='contradicted';
 if(mode==='sparse')rows.length=5;
 return localPrintCheck(rows,[tile],{width:600,height:600,pixels});
}
test('held-out translation must match actual target print',()=>{
 const q=local('good');assert.equal(q.match.ncc,1);assert.ok(q.stats.localHeld>=3);
 for(const [mode,key] of Object.entries({drift:'localDrift',sparse:'localSparse',distributed:'distributedPrint',changed:'changedPrint',added:'extraInk'})){
  const r=local(mode);assert.equal(r.match,undefined);assert.equal(r.stats[key],1,mode);
 }
});
