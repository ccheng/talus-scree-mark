import test from 'node:test';
import assert from 'node:assert/strict';
import {resilientContentSeed,compatibleCornerHypotheses} from '../app/src/markerless-registration.js';
import {regionalNrFits} from '../app/src/completed-structure.js';
test('R2 distributed held-out evidence can justify recovery below 60 percent',()=>{
 const w={fit:72,heldOut:43,fitCoverage:{width:.93,height:.98},heldOutCoverage:{width:.96,height:.98},maxHeldOutErrorPt:1.75};
 assert.equal(resilientContentSeed({inFrame:true,score:124/224,contentFit:{witnesses:w}}),true);
 assert.equal(resilientContentSeed({inFrame:true,score:.95,contentFit:{witnesses:{...w,heldOut:5}}}),false);
});
test('R2 only compatible automatic hypotheses supplement explicit corner orientation',()=>{
 const corners=[{x:10,y:55},{x:1705,y:90},{x:1710,y:2225},{x:65,y:2210}];
 const manual=[{x:70,y:69},...corners.slice(1)];
 assert.equal(compatibleCornerHypotheses(manual,corners,1800,2400),true);
 assert.equal(compatibleCornerHypotheses(manual,[...corners.slice(1),corners[0]],1800,2400),false);
});
test('R2 regional fit supports coherent subpitch displacement, rejects row aliases and missing data',()=>{
 const slots=Array.from({length:4},(_,c)=>({choices:[...(c===1||c===2?[{x:60+c*14,y:40,radius:2.5,symbol:'.'}]:[]),...Array.from({length:10},(_,r)=>({x:60+c*14,y:52+r*12,radius:3.8,symbol:String(r)}))]}));
 const block={id:'nr',kind:'nr',bounds:{x:54,y:34,width:54,height:132},items:[{id:'NR1',kind:'nr',slots}]},profile={components:[block]};
 const points=slots.flatMap(s=>s.choices);
 const obs=points.map(q=>({...q,x:q.x+2+.012*(q.y-100),y:q.y-1+.008*(q.x-80)}));
 assert.ok(regionalNrFits(profile,obs,'nr').length);
 assert.equal(regionalNrFits(profile,[],'nr').length,0);
 assert.equal(regionalNrFits(profile,points.map(q=>({...q,y:q.y+12})),'nr').length,0);
});
