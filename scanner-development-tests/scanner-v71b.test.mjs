import test from 'node:test';
import assert from 'node:assert/strict';
import {identity,recover,read} from './v71b/geometry.mjs';
import {raster} from './v61-raster.mjs';
import {circles,allSites,structure} from '../alberta-scanner-test/src/scanner-collective.js';
import {readFileSync} from 'node:fs';
const l=structure(circles(raster()));
test('V71B registration rejects competing offsets and incompatible lanes',()=>{
 const pts=allSites(l),offset=x=>pts.map(p=>({...p,x:p.x+x}));
 assert.equal(recover(l,[...offset(-18),...offset(18)]),null);
 const extras=l.mc.slice(0,4).flat().map(p=>({...p,x:p.x+500,y:p.y+850}));
 assert.equal(recover(l,[...offset(18),...extras]),null);
 assert.equal(recover(l,offset(18)).anchors,pts.length);
});
test('V71B repeated student print is insufficient for identity',()=>{
 const w=l.mc.map(()=>Uint8Array.from({length:336},(_,i)=>Number(i%10===0)));
 const ref=[1,0,0,1,0,0,1,1];
 assert.equal(identity(w,[w,w]),'unconfirmed');
 assert.equal(identity(w,[w,w],{ref,obs:ref.map(x=>1-x)}),'version-conflict');
 assert.equal(identity(w,[w,w],{ref,obs:ref.map(()=>null)}),'unconfirmed');
 assert.equal(identity(w,[],{ref,obs:ref}),'batch-print');
});
test('V71B missing paper is unknown for all response positions',()=>{
 const g=raster();g.values.fill(255);
 const result=read(g,l);
 assert(result.mc.every(x=>x==='?'));
 assert(result.nr.every(x=>x==='????'));
});
test('V71B aggregate fixtures retain all denominators and distinguish wrong and absent references',()=>{
 const forms=JSON.parse(readFileSync(new URL('./v71b/forms.json',import.meta.url)));
 assert.equal(forms.length,24);
 for(const r of forms){
  assert.equal(r.identity,{same:'matched',wrong:'version-conflict',absent:'unconfirmed'}[r.version]);
  for(const k of ['old','probe','exact']){
   assert.equal(r[k].mc.reduce((a,b)=>a+b),r.n);
   assert.equal(r[k].nr.reduce((a,b)=>a+b),2);
  }
 }
});
