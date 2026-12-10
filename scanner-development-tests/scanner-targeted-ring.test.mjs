import test from 'node:test';
import assert from 'node:assert/strict';
import {findLocalRing} from '../alberta-scanner-test/src/scanner-targeted-ring.js';
const center={x:20.3,y:30.3},radius=3;
const ring=(filled=false)=>(x,y)=>{const d=Math.hypot(x-center.x,y-center.y);return Math.abs(d-radius)<.4||filled&&d<radius?20:250;};
test('local radial search detects empty and filled circle',()=>{for(const filled of [false,true]){const q=findLocalRing(ring(filled),{x:20,y:30},radius);assert.ok(q);assert.ok(Math.hypot(q.x-center.x,q.y-center.y)<1);}});
test('blank, uniform dark, and straight line cannot establish a physical site',()=>{for(const f of [()=>250,()=>20,(x,y)=>Math.abs(x-20)<.5?20:250])assert.equal(findLocalRing(f,{x:20,y:30},radius),null);});
