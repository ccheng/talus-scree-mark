import test from 'node:test';import assert from 'node:assert/strict';
import {sameResponseLattice,responseLatticeDistance} from '../app/src/markerless-registration.js';
import {consensusResponse} from '../app/src/profile-omr.js';
const profile={components:[{id:'m',kind:'mc',items:[{kind:'mc',choices:[{x:20,y:30,radius:4,symbol:'A'},{x:34,y:30,radius:4,symbol:'B'}]}]}]};
const pose=(dx,mirrored=false)=>({pageToSource:[2,0,dx,0,2,0,0,0,1],mirrored});
test('R2 near-center estimates share a lattice; row shift or mirror cannot',()=>{
 assert.equal(responseLatticeDistance(profile,pose(0),pose(4)),.5);
 assert.equal(sameResponseLattice(profile,pose(0),pose(4)),true);
 assert.equal(sameResponseLattice(profile,pose(0),pose(28)),false);
 assert.equal(sameResponseLattice(profile,pose(0),pose(0,true)),false);
});
test('R4 mark disagreement between near poses requires review',()=>{
 const a={id:'MC1',status:'single',rawText:'A',symbol:'A',review:false,reasons:[]};
 assert.deepEqual(consensusResponse(a,[{...a}]),a);
 const b=consensusResponse(a,[{...a,rawText:'B',symbol:'B'}]);assert.equal(b.status,'ambiguous');assert.equal(b.rawText,null);assert.equal(b.review,true);
});
