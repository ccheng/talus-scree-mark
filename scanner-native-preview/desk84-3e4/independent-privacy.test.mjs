import test from 'node:test';
import assert from 'node:assert/strict';
import {heldReport,provenance,inspectTrace,recoverySummary} from './diagnostic84.js';
import {analyse} from './held83.js';
import {diagnostics} from './fresh83.js';
import {makeFixture} from './registration-fixtures84.mjs';
const secret='private-synthetic-student-answer-image';
const coords={x:987654321,y:987654321,radius:987654321,secret};
const evidence={
 supportFrame:'untransformed',
 attempts:{direct:'failed',offset:'failed',rotation:'failed',secret},
 rows:[{index:1,block:1,kind:'mc',row:1,reference:5,selected:3,nearby:1,unsupported:2,weak:true,coords,secret}],
 reference:[coords],anchors:[coords],landmarks:[coords],secret
};
const trace={source:'confirmed key',referenceSites:5,fitSites:3,landmarks:10,compatible:3,nearbySites:1,weakRows:1,stop:'student registration failed',geometry:evidence,secret}
const rec={...recoverySummary(trace,evidence),geometry:{coords},answer:secret};
const exactFields=['source','referenceSites','fitSites','landmarks','compatible','nearbySites','weakRows','stop','supportFrame','attempts','rows'];
function assertNoLeak(o){
 const txt=JSON.stringify(o);
 assert.ok(!txt.includes(secret));
 assert.ok(!txt.includes('987654321'));
 for(const k of ['"geometry":','"coords":','"origin":','"nearest":','"nearbyRuns":','"matrix":','"seed":','"x":','"y":','"radius":','"points":','"image":','"answers":','"studentName":','"pixels":']) assert.ok(!txt.includes(k),'leaked '+k);
}
test('allowlist strips local-only geometry from held-page report, preserving provenance and row aggregates',()=>{
 const result=heldReport([{paper:16,position:1,sourcePage:31,sourceFile:4,keyFile:3,keyPage:1,status:'Layout mismatch',
  recovery:rec,region:{index:2,expectedRows:5,observedRows:3,origin:[coords.x,coords.y],nearest:[coords.x,coords.y]},
  panel:{firstUnlinkedDigit:6,rowsLinked:5,origin:[coords.x,coords.y],pitch:[coords.x,coords.y],nearbyRuns:[coords]},
  name:secret,studentName:secret,answer:secret,points:[coords],image:secret,pixels:[coords]
 }]);
 const parsed=JSON.parse(JSON.stringify(result));
 assertNoLeak(parsed);assert.equal(parsed.build,provenance.build);assert.equal(parsed.pages[0].recovery.rows[0].unsupported,2);
 assert.deepEqual(Object.keys(parsed.pages[0].recovery).sort(),exactFields.sort());
 assert.deepEqual(parsed.pages[0].panel,{firstUnlinkedDigit:6,rowsLinked:5});
});
test('fresh export uses strict count and category allowlist, not trace geometry or private free text',()=>{
 const result=diagnostics([{k:0,i:15,p:0,status:'blocked',stage:'registration',registered:false,count:5,pending:[],differences:[],compared:0,
  reason:'Layout mismatch. student registration failed '+secret, recovery:rec, name:secret,points:[coords],image:secret,answer:secret,
 }]);
 const parsed=JSON.parse(JSON.stringify(result));assertNoLeak(parsed);
 assert.deepEqual(Object.keys(parsed.pages[0].recovery).sort(),exactFields.sort());
 assert.equal(parsed.pages[0].recovery.attempts.rotation,'failed');
});
test('real held-page scan export sums 306 reference positions and 256 selected anchors accurately',()=>{
 const {g,model}=makeFixture({large:true,omit:i=>i<15});
 const pixels=new Uint8ClampedArray(g.width*g.height*4);for(let i=0;i<g.values.length;i++){pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=g.values[i];pixels[i*4+3]=255}
 const a=analyse({width:g.width,height:g.height,pixels},model,'Layout mismatch');
 const e=a.evidence;
 const export1=JSON.parse(JSON.stringify(heldReport([a.report])));const exported=export1.pages[0].recovery;
 assertNoLeak(export1);
 assert.equal(exported.referenceSites,306);assert.equal(exported.fitSites,256);
 const sum=k=>exported.rows.reduce((n,r)=>n+r[k],0);
 assert.equal(sum('reference'),306);assert.equal(sum('selected'),256);
 assert.equal(sum('nearby'),exported.nearbySites);
 assert.equal(sum('unsupported')+sum('nearby'),256);
 assert.equal(exported.rows.filter(r=>r.weak).length,exported.weakRows);
 assert.equal(e.anchors.length,256);assert.equal(e.reference.length,306);
 assert.equal(e.anchors.filter(p=>!p.supported).length,sum('unsupported'));
 assert.equal(exported.attempts.direct,'failed');assert.equal(exported.attempts.offset,'failed');assert.equal(exported.attempts.rotation,'failed');
});
