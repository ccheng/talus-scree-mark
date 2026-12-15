import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectPrint} from '../alberta-scanner-test/src/cp29/print-v57.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {validatedTrial} from '../alberta-scanner-test/src/scanner-overlap-v58.js';
import {pagePsaProposals} from '../alberta-scanner-test/src/psa-nr-discovery.js';
globalThis.self=globalThis;
const {recoverRegionalKey}=await import('../alberta-scanner-test/src/scanner-key-inspection.js');
const {countReviewedSlots}=await import('../alberta-scanner-test/src/scanner-shadow-v55.js');
// BODY
const page={width:612,height:792},signal=new AbortController().signal;
function proposal(x,completeOutlines=true){
 return {centers:Array.from({length:40},(_,i)=>[(x+i%4*16)*2.4,(100+Math.floor(i/4)*11)*2.4]),
 decimals:[1,2].map(i=>[(x+i*16)*2.4,89*2.4]),rasterShape:[8.4,8.4],decision:'accept',
 evidence:{support:40,svm_margin:1},completeOutlines};
}
const block=p=>pagePsaProposals({proposals:[p]},page)[0].block;
const row=(x,y,number,header=true)=>({header,number,observed:4,points:[0,1,2,3].map(i=>({x:x+i*16,y,radius:3.5,observed:true}))});
const pose=[1,0,8,0,1,0,0,0,1];
const profile={page,components:[block(proposal(320))]};
const tokens=[{key:'nr:1',bounds:{x:344,y:60,width:16,height:9}}];
function raster(missing=-1){
 return {async renderRegion(i,b,scale){
  const width=Math.ceil(b.width*scale),height=Math.ceil(b.height*scale);
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  const p=proposal(328);
  [...p.centers,...p.decimals].forEach(([u,v],j)=>{
   if(j===missing)return;
   const x=(u/2.4-b.x)*4,y=(v/2.4-b.y)*4;
   for(let a=Math.floor(x)-16;a<=x+16;a++)for(let k=Math.floor(y)-16;k<=y+16;k++){
    const z=(k*width+a)*4;
    if(Math.abs(Math.hypot(a+.5-x,k+.5-y)-14)<1.5)data.fill(0,z,z+3);
   }
  });
  return {x:b.x,y:b.y,width,height,data};
 }};
}
const retry=async seed=>{assert.equal(seed.centers[0][0],328*2.4);return proposal(328,false);};

test('key refit needs independent rings and a label',async()=>{
 const distorted=block(proposal(320));
 distorted.items[0].slots[1].choices[3].y+=6;
 const run=(t,pdf,stats,extra=[])=>recoverRegionalKey({proposals:[proposal(328),...extra]},
  {page,components:[distorted]},page,t,pose,pdf,signal,stats,retry);
 const stats={};
 const r=await run(tokens,raster(),stats);
 assert.equal(r?.status,'review');
 assert.equal(stats.canonicalWitnessed,1);
 assert.equal(r.authorization,'geometry-proposal-only');
 assert.equal(await run(tokens,raster(40),{}),null);
 assert.equal(await run([],raster(),{}),null);
 assert.equal(await run(tokens,raster(),{},[proposal(440,false)]),null);
});
test('replaying partial observations never mutates the input',()=>{
 const samples=[1,2,3,4,5].map(index=>({index,rows:[...Array.from({length:17},(_,i)=>row(60,80+i*14,i+1)),row(275,111,25,false)]}));
 const original=JSON.stringify(samples);
 const stats=validatedTrial(samples,profile.components,page,true);
 assert.equal(stats.partial,5);
 assert.equal(stats.excludedRows,17);
 assert.equal(stats.validatedComplete,0);
 assert.equal(JSON.stringify(samples),original);
 const d=createScannerDiagnostics('12345678');
 d.v58({...stats,privateData:42});
 const saved=JSON.parse(d.json()).v58;
 assert.equal(saved.partial,5);
 assert.equal(saved.privateData,undefined);
});
function probe(mode){
 const rows=[{state:'contradicted',x:400,y:400,band:2,dx:-10,dy:9}];
 const tile={x:400,y:400,w:96,h:48,samples:[],ink:.25};
 const photo={width:800,height:800,pixels:new Float32Array(640000).fill(1)};
 for(let y=100;y<=700;y+=150)for(let x=100;x<=700;x+=150){
  if(x===400&&y===400)continue;
  const band=Math.floor(y/150);
  rows.push({x,y,band,ncc:.96,state:'matched',dx:mode==='drift'&&band===1?9:3,dy:-2});
 }
 if(mode==='missing')rows[0].state='missing';
 if(mode==='multiple')rows[1].state='contradicted';
 if(mode==='sparse')rows.length=7;
 if(mode==='outlier')rows[2].dy=10;
 if(mode==='edge'||mode==='wrong')for(let i=rows.length-1;i>=1;i--)if(rows[i].x<400)rows.splice(i,1);
 for(let y=-24;y<24;y+=3)for(let x=-48;x<48;x+=3){
  const ink=x%12===0;
  tile.samples.push(ink?0:1);
  if(mode==='wrong'?!ink:mode==='loss'?ink&&y<0:ink||mode==='extra'&&y<0)
   photo.pixels[(398+y)*800+403+x]=0;
 }
 return inspectPrint(rows,[tile],photo);
}

test('one-sided support requires real matching print',()=>{
 assert.equal(probe('edge').stats.rematched,1);
 for(const mode of ['wrong','sparse','multiple','loss','extra','drift'])assert.equal(probe(mode).match,undefined);
});

test('review counters distinguish rival ink, weak ink, unreadable and multiple',()=>{
 const counts={};
 countReviewedSlots({slots:[{status:'ambiguous',reasons:['competing-mark']},
  {status:'ambiguous',reasons:['weak-mark']},{status:'unreadable'},{status:'multiple'}]},counts);
 assert.deepEqual(counts,{rival:1,weak:1,unreadable:1,multiple:1});
});
