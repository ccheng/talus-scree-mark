import test from 'node:test';
import assert from 'node:assert/strict';
import {filterValidatedRows} from '../alberta-scanner-test/src/scanner-full-page-v50.js';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {recoverGuidedKeyMC} from '../alberta-scanner-test/src/scanner-key-guided.js';
import {pagePsaProposals} from '../alberta-scanner-test/src/psa-nr-discovery.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {recoveredKeyField} from '../alberta-scanner-test/src/scanner-key-review.js';
globalThis.self=globalThis;
const {recoverRegionalKey}=await import('../alberta-scanner-test/src/scanner-key-inspection.js');
const page={width:612,height:792},signal=new AbortController().signal;
function proposal(x,completeOutlines=true){
 return {centers:Array.from({length:40},(_,i)=>[(x+i%4*16)*2.4,(100+Math.floor(i/4)*11)*2.4]),
 decimals:[1,2].map(i=>[(x+i*16)*2.4,89*2.4]),rasterShape:[8.4,8.4],decision:'accept',
 evidence:{support:40,svm_margin:1},completeOutlines};
}
const block=p=>pagePsaProposals({proposals:[p]},page)[0].block;
const row=(x,y,number,header=true)=>({header,number,observed:4,points:[0,1,2,3].map(i=>({x:x+i*16,y,radius:3.5,observed:true}))});
function samples(){
 return [1,2,3,4,5].map(index=>({index,rows:[...Array.from({length:17},(_,i)=>row(60,80+i*14,i+1,i!==5)),row(304,111,21,false),row(424,111,21,false)]}));
}
test('both native and recovered grids eliminate matching overlap candidates',()=>{
 const grids=[block(proposal(320)),block(proposal(440))],d=createScannerDiagnostics('12345678');
 const aligned=filterValidatedRows(samples(),grids,d);
 const report=JSON.parse(d.json());
 assert.equal(report.v53.validatedGrids,2);assert.equal(report.v51.nrAliases,10);
 assert.equal(report.v53.bracketed,5);
 assert.equal(corroborateScannerMc(aligned,page,grids).stats.accepted,17);
 assert.equal(corroborateScannerMc(filterValidatedRows(samples(),grids.slice(1)),page,grids).status,'unresolved');
});
test('no header inheritance across a numbering conflict or with only two sheets',()=>{
 const s=samples();assert.equal(filterValidatedRows(s.slice(0,2),[])[0].rows[5].header,false);
 s[4].rows[5].number=8;
 assert.equal(filterValidatedRows(s,[])[0].rows[5].header,false);
});
function mc(){
 const rows=Array.from({length:13},(_,i)=>row(60,80+i*14,i+1));
 const items=rows.map(r=>({id:'MC'+r.number,kind:'mc',choices:r.points.map((p,i)=>({...p,symbol:'ABCD'[i]}))}));
 return {profile:{components:[{id:'mc',kind:'mc',items}]},page,rows:rows.slice(0,-1),rings:rows.flatMap(r=>r.points)};
}
test('missing terminal number has a mandatory blank teacher field, with no answer prefill',()=>{
 const r=recoverGuidedKeyMC(mc());assert.equal(r.status,'review');
 const item=r.blocks[0].items.at(-1);assert.equal(item.manualIdentity,true);
 assert.equal(recoveredKeyField(item,{...item,status:'single',rawText:'A'}).value,'');
});
test('missing rings, extra missing identities and contradictory labels fail closed',()=>{
 for(const alter of [f=>f.rings.pop(),f=>f.rows.pop(),f=>f.readers=[{status:'ok',tokens:[{key:'number:7',confidence:99,bounds:{x:40,y:246,width:5,height:4}}]}]]){
  const f=mc();alter(f);assert.equal(recoverGuidedKeyMC(f).status,'unresolved');
 }
});
test('secondary printed number can support an otherwise unnumbered terminal row',()=>{
 const f=mc();f.readers=[{name:'Tiny OCR',status:'ok',tokens:[]},{name:'Tesseract',status:'ok',tokens:[{key:'number:13',confidence:96,bounds:{x:40,y:246,width:5,height:4}}]}];
 const r=recoverGuidedKeyMC(f);assert.equal(r.status,'review');assert.equal(r.stats.secondaryLabels,1);assert.equal(r.stats.manualIdentity,undefined);
});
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
test('student pose guides a distinct, labelled and physically witnessed key grid',async()=>{
 const stats={};
 const r=await recoverRegionalKey({proposals:[proposal(328,false)]},profile,page,tokens,pose,raster(),signal,stats,retry);
 assert.equal(r?.status,'review');assert.equal(r.authorization,'geometry-proposal-only');
 assert.equal(stats.keyValidated,1);assert.equal(stats.keyRegionalGrids,1);
});
test('missing key ring or label cannot be inferred',async()=>{
 for(const [t,pdf] of [[[],raster()],[tokens,raster(40)]]){
  assert.equal(await recoverRegionalKey({proposals:[]},profile,page,t,pose,pdf,signal,{},retry),null);
 }
});
test('coincident duplicate may be collapsed but an unexplained extra grid blocks import',async()=>{
 for(const x of [328,455]){
  const r=await recoverRegionalKey({proposals:[proposal(328),proposal(x,false)]},profile,page,tokens,pose,raster(),signal,{},retry);
  assert.equal(r?.status==='review',x===328);
 }
});
test('only aggregate counters enter the v53 export',()=>{
 const d=createScannerDiagnostics('12345678');d.v53({keyValidated:2,answers:['x'],pose,printOnly:1,manualIdentity:'private'});
 assert.deepEqual(JSON.parse(d.json()).v53,{keyValidated:2,printOnly:1});
});

const {measurePartialKey,readIndependentKey}=await import('../alberta-scanner-test/src/scanner-key-reader-d9jk2.js');
test('v54 raw points can explain a duplicate only after independent key validation',async()=>{
 for(const x of [328,455]){
  const stats={},extra={...proposal(x,false),decimals:undefined};
  const r=await recoverRegionalKey({proposals:[extra]},profile,page,tokens,pose,raster(),signal,stats,retry);
  assert.equal(stats.keyExpectedVerified,1);
  assert.equal(stats.keyCrops,1);
  assert.equal(r?.status==='review',x===328);
  assert.equal(x===328?stats.keyRawDuplicate:stats.keyExtraGrid,1);
 }
});
test('v54 invalid extras permit measurements but never authorize import',async()=>{
 for(const extra of [{decision:'review'},{...proposal(328),centers:proposal(328).centers.slice(1)},
  {...proposal(328),decimals:[[0,0],[0,0]],rasterShape:undefined}]){
  const stats={},geometry={authorization:'geometry-proposal-only'};
  const r=await recoverRegionalKey({proposals:[extra]},profile,page,tokens,pose,raster(),signal,stats,retry,
   nr=>{geometry.researchNr=nr;});
  assert.equal(r,null);
  assert.equal(stats.keyExpectedVerified,1);
  assert.equal(readIndependentKey({profile,geometry,keyMatrix:pose}).status,'unresolved');
  assert.deepEqual(measurePartialKey(profile,geometry,(_,g)=>{
   assert.equal(g.nr,geometry.researchNr);
   return {status:'review',items:[{status:'single',review:true,rawText:'private'}]};
  }),{nrItems:1,nrSingle:0,nrReview:1});
 }
});
test('v54 isolates reader failures and exports aggregate counts only',()=>{
 const part={status:'review',authorization:'geometry-proposal-only'};
 const g={...part,mc:part,researchNr:part};
 const counts=measurePartialKey({components:[{kind:'mc'},...profile.components]},g,(p,layout)=>{
  assert.equal(p.components.length,1);
  if(layout.mc)throw Error('private');
  return {status:'review',items:[{status:'single',review:false,rawText:'private'}]};
 });
 assert.deepEqual(counts,{mcFailed:1,nrItems:1,nrSingle:1,nrReview:0});
 const d=createScannerDiagnostics('12345678');
 d.v54({...counts,mcItems:-1,nrFailed:'private',answers:1,pose});
 assert.deepEqual(JSON.parse(d.json()).v54,counts);
});
test('v54 real image readers run independently when joint geometry is blocked',async()=>{
 const {readIndependentScannerImage}=await import('../alberta-scanner-test/src/scanner-key-reader-d9jk2.js');
 const input=mc(),combined={page,components:[...input.profile.components,...profile.components]};
 const image={...page,pixels:new Uint8ClampedArray(page.width*page.height*4).fill(255)};
 const geometry={authorization:'geometry-proposal-only',mc:recoverGuidedKeyMC(input),nr:{status:'unresolved'}};
 await recoverRegionalKey({proposals:[{decision:'review'}]},profile,page,tokens,pose,raster(),signal,{},retry,
  nr=>{geometry.researchNr=nr;});
 const read=(p,g)=>readIndependentScannerImage(p,g,image,pose,image,pose);
 assert.equal(read(combined,geometry).status,'unresolved');
 const counts=measurePartialKey(combined,geometry,read);
 assert.equal(counts.mcItems,13);
 assert.equal(counts.nrItems,1);
 assert.equal(counts.nrSingle+counts.mcSingle,0);
 assert.equal(read(combined,geometry).status,'unresolved');
});
test('v54 checks the second expected grid even when the first crop fails',async()=>{
 const second=block(proposal(440));
 second.items[0].id='NR2';
 const two={page,components:[...profile.components,second]};
 const labels=[...tokens,{key:'nr:2',bounds:{x:464,y:60,width:16,height:9}}];
 const stats={},seen=[];
 const r=await recoverRegionalKey({proposals:[{decision:'review'}]},two,page,labels,pose,raster(),signal,stats,
  async seed=>{seen.push(Math.round(seed.centers[0][0]/2.4));return null;});
 assert.deepEqual(seen,[328,448]);
 assert.equal(stats.keyCropUnconfirmed,1);
 assert.equal(r,null);
});
