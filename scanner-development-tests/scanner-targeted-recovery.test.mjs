import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverScannerTargets,resolveScannerTargets} from '../alberta-scanner-test/src/scanner-targeted-recovery.js';
const page={width:400,height:300};
const points=y=>Array.from({length:4},(_,j)=>({x:30+j*12,y,radius:3}));
const item=(n,y)=>({number:n,id:'MC'+n,kind:'mc',choices:points(y),bounds:{x:25,y:y-4,width:46,height:8}});
function fixture(){
 const items=[item(1,30),item(2,45),item(4,75),item(5,90)],p=points(60);
 const seed={points:p,number:null};
 const observations=[1,2].map(index=>({index,number:null,header:false,points:p.map((q,j)=>({...q,radius:j===2?null:3}))}));
 const aligned=[1,2].map(index=>({index,rings:p}));
 return {items,pending:[{index:0,seed,observations}],aligned,page,numerical:[]};
}
test('recover interior number and header by consistent neighbours, with two physical ring votes',()=>{const f=fixture(),r=recoverScannerTargets(f);assert.equal(r.recovered.length,1);assert.equal(r.recovered[0].number,3);assert.equal(r.pending.length,0);});
test('missing site and contradictory label cannot be fabricated',()=>{const f=fixture();f.aligned[1].rings=[];assert.equal(recoverScannerTargets(f).recovered.length,0);f.aligned[1].rings=points(60);f.pending[0].observations[0].number=9;assert.equal(recoverScannerTargets(f).recovered.length,0);});
test('teacher cannot discard a row leaving a numbering gap or without coverage confirmation',()=>{const f=fixture();assert.equal(resolveScannerTargets(f,{confirmedCoverage:true,expectedCount:4,decisions:{0:{action:'discard'}}}).pending.length,1);assert.equal(resolveScannerTargets(f,{0:{action:'discard'}}).pending.length,1);});
test('teacher can reject a numbered false proposal after confirming contiguous complete count',()=>{const f=fixture();f.items.push(item(3,60));f.pending[0].observations[0].number=1;const review={confirmedCoverage:true,expectedCount:5,decisions:{0:{action:'discard'}}};assert.equal(resolveScannerTargets(f,review).discarded,1);assert.equal(resolveScannerTargets(f,{...review,expectedCount:6}).pending.length,1);});
test('teacher cannot authorize unobserved geometry',()=>{const f=fixture();assert.equal(resolveScannerTargets(f,{confirmedCoverage:true,expectedCount:5,decisions:{0:{action:'accept',number:3}}}).pending.length,1);});
