import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Exercise exact batch orchestration with deterministic local dependencies.
const src=readFileSync(new URL('../alberta-scanner-test/src/scanner-quick-batch.js',import.meta.url),'utf8').replace(/^import[^\n]*\n/gm,'').replaceAll('export async function ','async function ').replaceAll('export function ','function ');
function fixture(proceed,withBlank=true){
 const calls={open:0,close:0,probe:0,reconstruct:0,discover:0,enroll:0,choice:0};
 const page={width:100,height:100,orientation:'portrait'},image={pdfPage:page,pdfCorners:[],width:100,height:100};
 const profile={id:'p',revision:1,page,components:[]},template={items:[{id:'MC1',kind:'mc'}]};
 const deps={
  DOMException:class extends Error{constructor(message,name){super(message);this.name=name;}},
  isPdf:()=>true,importPdfSheet:async()=>image,openPdf:async()=>{calls.open++;return {count:2,render:async()=>image,close:async()=>{calls.close++;}};},
  requestCandidate:async(type)=>{if(type==='probe-scanner-mc'){calls.probe++;return {mc:{outlines:[]},scale:1};}if(type==='enroll-scanner-profile'){calls.enroll++;return {};}return {status:'read',items:[{id:'MC1',kind:'mc',status:'single',review:false,rawText:'A'}]};},
  serializeImage:x=>x,scannerPageRows:()=>[],alignMarkedScannerPages:x=>x,
  fitSuppliedBlank:()=>({status:'rejected',reason:'blank-affine-failed',stats:{}}),
  deriveScannerReference:async()=>{calls.reconstruct++;return image;},discoverScannerProfile:async()=>{calls.discover++;return profile;},
  refineScannerReference:async(_,b)=>b,reconstructPhotometricReference:async(_,b)=>b,
  scannerPageFit:()=>null,pageTransform:()=>[],templateSnapshot:()=>template,normalizeAnswer:()=>({status:'valid'}),gradeScan:()=>({score:1}),
  reviewScannerRows:()=>{},searchUnresolvedScannerRings:()=>{},readScannerSemantics:()=>{},blankConsensusWitness:()=>[],invertProjective:()=>null,
 };
 const mark=new Function(...Object.keys(deps),src+'\nreturn markTwoPdfs;')(...Object.values(deps));
 const signal={throwIfAborted(){}};
 const run=()=>mark({}, {},signal,()=>{},null,null,withBlank?{}:null,async()=>{calls.choice++;return proceed;});
 return {calls,run};
}
test('continue without rejected blank retains the open stack and original probes',async()=>{
 const f=fixture(true),r=await f.run();assert.equal(r.results.length,2);assert.equal(f.calls.open,1);assert.equal(f.calls.close,1);assert.equal(f.calls.probe,3);assert.equal(f.calls.reconstruct,1);assert.equal(f.calls.discover,1);assert.equal(f.calls.enroll,1);assert.equal(f.calls.choice,1);
});
test('cancel rejected blank does not reconstruct or mark',async()=>{
 const f=fixture(false);await assert.rejects(f.run(),{name:'AbortError'});assert.equal(f.calls.close,1);assert.equal(f.calls.reconstruct,0);assert.equal(f.calls.enroll,0);
});
test('no blank keeps original two PDF path',async()=>{
 const f=fixture(true,false),r=await f.run();assert.equal(r.results.length,2);assert.equal(f.calls.choice,0);assert.equal(f.calls.reconstruct,1);assert.equal(f.calls.probe,2);
});
