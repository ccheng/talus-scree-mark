import test from 'node:test';
import assert from 'node:assert/strict';
import {retryIdentity,reconstructGrid} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {separateStructures} from '../alberta-scanner-test/src/scanner-structure-v51.js';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const page={width:612,height:792};
const cells=b=>b.items[0].slots.flatMap(s=>s.choices);
function grid(curve=0){
 const slots=[0,1,2,3].map(j=>({choices:[...(j===1||j===2?['.']:[]),...'0123456789'].map(symbol=>{
  const i=symbol==='.'?-1:Number(symbol);
  return {symbol,x:320+16*j+curve*(i-4.5)**2,y:100+11*i,radius:3.5};
 })}));
 return {items:[{slots}],bounds:{x:315,y:84,width:59,height:121}};
}
const row=(x,y,number,header=true)=>({number,header,observed:4,points:[0,1,2,3].map(i=>({x:x+16*i,y,radius:3.5}))});
const sample=(extra=[],n=17)=>[1,2,3,4,5].map(index=>({index,rows:[...extra,...Array.from({length:n},(_,i)=>row(50,100+i*14,i+1))]}));
test('smooth curvature passes independent local prediction only with complete evidence',()=>{
 const b=grid(.105),seen=new Set(cells(b)),stats={};
 assert.ok(reconstructGrid(b,seen,stats));assert.equal(stats.localFits,1);
 seen.delete(cells(b)[5]);assert.equal(reconstructGrid(b,seen),null);
});
test('an abrupt shifted row remains blocked and reports a reason',()=>{
 const b=grid(.105),stats={};
 for(const p of cells(b))if(p.symbol==='4')p.y+=2;
 assert.equal(reconstructGrid(b,new Set(cells(b)),stats),null);
 assert.ok(stats.rowJump||stats.columnPitch);
});
test('unwitnessed decimals and outer rows retain distinct failure counts',()=>{
 for(const [symbol,key] of [['.','missingDecimal'],['9','missingEdge']]){
  const b=grid(),stats={};assert.equal(reconstructGrid(b,new Set(cells(b).filter(c=>c.symbol!==symbol)),stats),null);
  assert.equal(stats[key],1);
 }
});
test('shifted NR windows removed while preserving a complete MC sequence',()=>{
 const b=grid(),stats={},s=sample([row(304,111,2,false),row(352,122,3,false)]);
 const filtered=separateStructures(s,[b],stats);
 assert.equal(stats.nrAliases,10);assert.equal(stats.sequenceRows,17);
 const r=corroborateScannerMc(filtered,page,[b]);assert.equal(r.status,'corroborated');assert.equal(r.stats.accepted,17);
 assert.equal(s[0].rows.length,19);
});
test('unverified NR bounds give no authority to remove a row',()=>{
 assert.equal(separateStructures(sample([row(304,111,2,false)]),[],{})[0].rows.length,18);
});
test('header conflicts and incidental bounds overlap still block, preserve counts',()=>{
 for(const r of [row(304,111,2,true),row(275,111,3,false),row(304,116,1,false)]){
  const b=grid(),s=separateStructures(sample([r]),[b],{});
  const result=corroborateScannerMc(s,page,[b]);
  assert.equal(result.status,'unresolved');assert.equal(result.stats.clusters,17);assert.equal(result.stats.partialNrOverlap,5);
 }
});
test('a shifted MC window must have no extra observed circle to be removed',()=>{
 const r=row(34,100,1,false);r.points[0].radius=null;r.observed=3;
 const stats={};separateStructures(sample([r]),[],stats);assert.equal(stats.mcAliases,5);
 assert.equal(separateStructures(sample([row(34,100,1,false)]),[],{})[0].rows.length,18);
});
const candidate=(dx=0)=>({evidence:{support:39,svm_margin:1},centers:Array.from({length:40},(_,i)=>[i+dx,i]),decimals:[[1,2],[2,3]],rasterShape:[8,8]});
test('two agreeing peers rescue the first page, repeated pages cannot vote twice',async()=>{
 const probe=async s=>s.index===1?null:candidate(s.index*.2);
 assert.ok(await retryIdentity(sample(),probe,{peerIdentity:0}));
 assert.equal(await retryIdentity([{index:2},{index:2}],probe,{singlePeer:0}),null);
});
test('conflicting decimal pair or weak identity cannot supply a rescue',async()=>{
 const stats={cropConflict:0};
 assert.equal(await retryIdentity(sample(),async s=>{
  if(s.index===1)return null;const p=candidate();p.decimals[0][0]+=s.index*10;return p;
 },stats),null);assert.equal(stats.cropConflict,1);
 assert.equal(await retryIdentity(sample(),async()=>({...candidate(),evidence:{support:40,svm_margin:-1}}),{}),null);
});
test('V51 diagnostics export aggregate counters only',()=>{
 const d=createScannerDiagnostics('12345678');
 d.fullPage({headerClusters:9,localFits:1,missingEdge:-1,answers:['private'],centers:[[1,2]],cropConflict:'private'});
 assert.deepEqual(JSON.parse(d.json()).v51,{headerClusters:9,localFits:1});
});

import {NRWorker} from '../alberta-scanner-test/src/psa-nr/worker-client.js';
import {fullPageEvidence} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
test('regional retry maps shifted peer crops back to the reference and uses corrected bounds',async t=>{
 const samples=sample([row(304,111,2,false)]).map(s=>({...s,matrix:[1,0,s.index-1,0,1,1-s.index,0,0,1]}));
 let region,index;
 const b=grid();
 function proposal(project,radius,decision){
  const slots=b.items[0].slots;
  return {centers:Array.from({length:40},(_,i)=>project(slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4))))),
   decimals:[1,2].map(i=>project(slots[i].choices[0])),decision,rasterShape:[radius,radius],
   evidence:{svm_margin:1,support:40},completeOutlines:false};
 }
 t.mock.method(NRWorker.prototype,'init',async()=>{});
 t.mock.method(NRWorker.prototype,'discover',async()=>({status:'ok',proposals:index===1?[]:[
  proposal(c=>[(c.x+index-1-region.x)*4,(c.y-index+1-region.y)*4],14,'accept')]}));
 const pdf={async renderRegion(i,r,scale){
  index=i;region=r;
  const width=Math.ceil(r.width*scale),height=Math.ceil(r.height*scale);
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  for(const c of cells(b)){
   const x=(c.x+i-1-r.x)*4,y=(c.y-i+1-r.y)*4;
   for(let u=x-16;u<=x+16;u++)for(let v=y-16;v<=y+16;v++){
    const offset=(v*width+u)*4;
    if(Math.abs(Math.hypot(u+.5-x,v+.5-y)-14)<1.5)data.fill(0,offset,offset+3);
   }
  }
  return {data,width,height,x:r.x,y:r.y};
 }};
 const diag=createScannerDiagnostics('12345678');
 const native={proposals:[proposal(c=>[(c.x+2)*2.4,c.y*2.4],8.4,'review')]};
 const result=await fullPageEvidence(native,page,samples,pdf,new AbortController().signal,diag);
 const report=JSON.parse(diag.json());
 assert.equal(report.v51.peerIdentity,1);assert.equal(report.v51.emptyCrop,1);
 assert.equal(report.v50.ringSites,42);assert.equal(result.recovered.size,1);
 assert.equal(result.blocks[0],result.recovered.get('psa-nr-1'));
 assert.equal(result.aligned[0].rows.length,17);
 assert.equal(corroborateScannerMc(result.aligned,page,result.blocks).status,'corroborated');
});
