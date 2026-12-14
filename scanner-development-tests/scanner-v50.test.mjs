import test from 'node:test';
import assert from 'node:assert/strict';
import {portrait,fullPageEvidence,ringWitness,reconstructGrid,classifyRows} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {pagePsaProposals,pageScale} from '../alberta-scanner-test/src/psa-nr-discovery.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {bandProbe} from '../alberta-scanner-test/src/scanner-mc-probe.js';
const page={width:612,height:792},signal=new AbortController().signal;
const site=(i,dx=0)=>({x:320+(i%4)*16+dx,y:100+Math.floor(i/4)*11,radius:3.5});
const pos=i=>[site(i).x*pageScale,site(i).y*pageScale];
const seed={decision:'accept',completeOutlines:false,path:'header',centers:Array.from({length:40},(_,i)=>pos(i)),decimals:[1,2].map(i=>[pos(i)[0],89*pageScale]),rasterShape:[8.4,8.4],evidence:{status:'mapped',support:38,svm_margin:1,svm_wins:10}};
const block=()=>pagePsaProposals({proposals:[seed]},page)[0].block;
const all=b=>b.items[0].slots.flatMap(s=>s.choices);
function mock(missing=[]){
 return {async renderRegion(index,{x,y,width:w,height:h},scale){
  assert.equal(scale,4);
  const width=Math.ceil(w*scale),height=Math.ceil(h*scale),data=new Uint8ClampedArray(width*height*4).fill(255);
  all(block()).forEach((p,j)=>{
   if(missing.includes(j))return;
   const u=(p.x+index-x)*scale,v=(p.y-y)*scale;
   for(let a=Math.floor(u)-18;a<=u+18;a++)for(let b=Math.floor(v)-18;b<=v+18;b++){
    if(Math.abs(Math.hypot(a+.5-u,b+.5-v)-14)<1.6)data.fill(0,(b*width+a)*4,(b*width+a)*4+3);
   }
  });
  return {width,height,x,y,data};
 }};
}
const row=(x,y,number,header=true)=>({points:Array.from({length:4},(_,j)=>({x:x+j*16,y,radius:3})),header,number,observed:4,conflict:false});
function samples(n=17){
 return [1,2,3].map(index=>({index,matrix:[1,0,index,0,1,0,0,0,1],rows:[
  ...Array.from({length:n},(_,i)=>row(50,50+i*14,i+1)),
  ...Array.from({length:10},(_,i)=>row(320,100+i*11,i+1,false)),
  {...row(480,420,null,false),observed:2}
 ]}));
}
test('landscape crops bypass the portrait experiment',()=>{assert.equal(portrait({width:612,height:289}),false);assert.ok(portrait(page));});
for(const n of [7,17,27])test('mixed print, shifted pages and scratch fragment, '+n+' MC',async()=>{
 const diag=createScannerDiagnostics('aaaabbbb');
 const r=await fullPageEvidence({proposals:[seed]},page,samples(n),mock([4,15]),signal,diag);
 assert.equal(r.recovered.size,1);
 assert.equal(all([...r.recovered.values()][0]).filter(q=>q.provenance==='inferred').length,2);
 const c=corroborateScannerMc(r.aligned,page,[...r.recovered.values()]);
 assert.equal(c.status,'corroborated');assert.equal(c.stats.accepted,n);
 assert.equal(JSON.parse(diag.json()).v50.nrRows,30);
});
test('missing decimal, missing outer row and too many missing sites fail closed',async()=>{
 for(const missing of [[10],[0],[1,2,3]]){
  const r=await fullPageEvidence({proposals:[seed]},page,samples(),mock(missing),signal);
  assert.equal(r.recovered.size,0);assert.equal(r.aligned[0].rows.length,17);
 }
});
test('held-out row displacement cannot pass',()=>{
 const b=block();for(const c of all(b))if(c.symbol==='4')c.y+=2;
 assert.equal(reconstructGrid(b,new Set(all(b))),null);
});
test('blank paper and solid dark patch cannot witness rings',()=>{
 for(const v of [0,255])assert.equal(ringWitness({width:100,height:100,x:0,y:0,data:new Uint8Array(40000).fill(v)},{x:12,y:12},4),false);
});
test('no geometry from two samples or weak identity',async()=>{
 for(const [p,s] of [[seed,samples().slice(0,2)],[{...seed,evidence:{support:40,svm_margin:-1}},samples()]]){
  assert.equal((await fullPageEvidence({proposals:[p]},page,s,mock(),signal)).recovered.size,0);
 }
});
test('partial overlap and numbering gaps still block grading',()=>{
 const s=samples();{
  s.forEach(q=>q.rows.splice(5,1));
  assert.equal(corroborateScannerMc(classifyRows(s,[block()],{}),page,[block()]).status,'unresolved');
  s.forEach(q=>q.rows.push(row(290,112,6)));
  assert.equal(corroborateScannerMc(classifyRows(s,[block()],{}),page,[block()]).reason,'overlapping-mc-blocks');
 }
});
test('band fallback on blank paper creates no structure',()=>{
 const r=bandProbe(new Uint8Array(320*480).fill(255),320,480,320,{});
 assert.equal(r.rows.length,0);assert.equal(r.outlines.length,0);
});
test('aborts propagate and export excludes private payloads',async()=>{
 const a=new AbortController();a.abort();
 await assert.rejects(fullPageEvidence({proposals:[seed]},page,samples(),mock(),a.signal),{name:'AbortError'});
 const d=createScannerDiagnostics('aaaabbbb');d.fullPage({recovered:2,missingMap:'secret',answers:[1],points:[1],image:'secret'});
 assert.deepEqual(JSON.parse(d.json()).v50,{recovered:2});
});
test('only a corroborated header can displace an isolated duplicate label',()=>{
 const s=samples();
 for(const q of s)q.rows.push(row(510,600,4,false));
 const stats={duplicateLabels:0,fragments:0,nrRows:0};
 assert.equal(classifyRows(s,[block()],stats)[0].rows.length,17);
 assert.equal(stats.duplicateLabels,3);
 assert.equal(classifyRows(s.slice(0,2),[block()],stats)[0].rows.length,18);
 for(const q of s)q.rows.at(-1).header=true;
 assert.equal(classifyRows(s,[block()],stats)[0].rows.length,18);
});
