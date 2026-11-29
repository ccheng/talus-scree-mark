import test from 'node:test';
import assert from 'node:assert/strict';
import {refineRingSet} from '../app/src/nr-metrology.js';
import {describeKeyRegistration,validKeyCorners} from '../app/src/key-registration.js';
test('blank ring refinement is local, preserves symbols and improves biased radius',()=>{
 const truth=[{x:20,y:30,radius:5,symbol:'0'},{x:37,y:30,radius:5,symbol:'1'}];
 const sample=(x,y)=>235-180*Math.max(...truth.map(p=>Math.max(0,1-Math.abs(Math.hypot(x-p.x,y-p.y)-p.radius)/.75)));
 const prior=truth.map(p=>({...p,x:p.x+.8,y:p.y-.7,radius:6}));
 const result=refineRingSet(sample,prior,{x:0,y:0,width:60,height:60});
 for(let i=0;i<2;i++){assert.equal(result[i].symbol,prior[i].symbol);assert.ok(Math.abs(result[i].radius-5)<.45);assert.ok(Math.hypot(result[i].x-truth[i].x,result[i].y-truth[i].y)<.45);}
 assert.deepEqual(refineRingSet(()=>235,prior,{x:0,y:0,width:60,height:60}),prior);
 assert.deepEqual(refineRingSet(sample,prior,{x:0,y:0,width:60,height:60},()=>false),prior);
});
test('key import identifies failed block and retains safety policy',()=>{
 const profile={components:[{id:'b',items:[{id:'NR2'}]}]};
 const q={registration:{reasons:['response-geometry'],canSetCorners:true,geometry:{blocks:[{id:'b',verified:false,supported:33,checked:42,missingSlots:1}]}}};
 const d=describeKeyRegistration(q,profile);
 assert.ok(d.message.includes('bubble outlines'));assert.ok(d.details[0].includes('NR2: 33/42'));assert.equal(d.canSetCorners,true);
 assert.equal(describeKeyRegistration({registration:{reasons:['multiple-sheets']}},profile).canSetCorners,false);
 const c=[{x:2,y:2},{x:98,y:2},{x:98,y:98},{x:2,y:98}];
 assert.equal(validKeyCorners(c,100,100),true);assert.equal(validKeyCorners([...c].reverse(),100,100),false);assert.equal(validKeyCorners(c.slice(0,3),100,100),false);
});
