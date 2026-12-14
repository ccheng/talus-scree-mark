import test from 'node:test';
import assert from 'node:assert/strict';
import {rejectedStudentCounts} from '../alberta-scanner-test/src/scanner-shadow-v55.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const e={unobserved:0,displaced:0,unavailable:0,tiles:12,bands:3,missing:0,contradicted:1};
const result={status:'retake',items:[],registration:{reasons:['printed-content'],diagnostics:{registrationEvidence:e}}};
const corners=[[0,0],[200,0],[200,200],[0,200]].map(([x,y])=>({x,y}));
const choices=Array.from('ABCD',(symbol,i)=>({x:40+i*30,y:50,radius:8,symbol}));
const item={id:'MC1',kind:'mc',choices};
const profile={page:{width:200,height:200},components:[{kind:'mc',items:[item]}]};
const image={width:200,height:200,pixels:new Uint8ClampedArray(160000).fill(255)};
for(const c of choices)for(let y=30;y<70;y++)for(let x=0;x<200;x++){
 const d=Math.hypot(x-c.x,y-c.y);
 if(Math.abs(d-8)<1.6||c.symbol==='B'&&d<7)image.pixels.fill(0,4*(200*y+x),4*(200*y+x)+3);
}
test('measurable rejected page stays rejected and exports only counts',()=>{
 const before=structuredClone(result),counts=rejectedStudentCounts(result,profile,image,corners);
 assert.deepEqual(counts,{printRejected:1,mcSingle:1});assert.deepEqual(result,before);
 const d=createScannerDiagnostics('12345678');
 d.v55('calibration',{...counts,rawText:'private',items:[item],nrReview:-1});
 d.v55('marking',{registered:1});d.v55('private',{registered:1});
 assert.deepEqual(JSON.parse(d.json()).v55,{calibration:counts,marking:{registered:1}});
});
test('invalid geometry is excluded before sampling',()=>{
 for(const k of ['displaced','missing','unobserved','unavailable']){
  const r=structuredClone(result);r.registration.diagnostics.registrationEvidence[k]=1;
  assert.deepEqual(rejectedStudentCounts(r),{ineligible:1});
 }
 assert.deepEqual(rejectedStudentCounts({status:'read'}),{});
});
import {witnessMissing} from './v56-raster-probe.mjs';
import {toGrayImage} from '../alberta-scanner-test/src/omr-image.js';
test('projected points need actual outline support even on a numbered row',()=>{
 const row={number:1,header:true,observed:2,points:choices.map((p,i)=>i<2?{...p,radius:null}:p)};
 const gray=toGrayImage(image);
 assert.equal(witnessMissing(gray,[row],1)[0].observed,4);
 assert.equal(witnessMissing({...gray,values:gray.values.slice().fill(255)},[row],1)[0].observed,2);
 assert.equal(witnessMissing(gray,[{...row,conflict:true}],1)[0].observed,2);
 assert.equal(row.observed,2);
});
