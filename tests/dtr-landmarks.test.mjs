import test from 'node:test';
import assert from 'node:assert/strict';
import {landmarkRegions,landmarkOwner} from '../app/src/printed-landmarks.js';
const I=[1,0,0,0,1,0,0,0,1],A=[1,.01,1,0,1,-1,0,0,1],B=[1,-.01,-1,0,1,1,0,0,1];
test('DTR landmark ownership groups coherent rows and rejects ambiguous or distant attribution',()=>{
 const profile={components:[{id:'m1',bounds:{x:30,y:40,width:50,height:8}},{id:'m2',bounds:{x:30,y:60,width:50,height:8}},{id:'n',bounds:{x:110,y:40,width:50,height:40}},{id:'global',bounds:{x:190,y:40,width:50,height:40}}]};
 const regions=landmarkRegions(profile,{pageToSource:I,refined:[{id:'m1',matrix:A},{id:'m2',matrix:A},{id:'n',matrix:B}]});
 assert.equal(regions.length,3);
 assert.deepEqual(landmarkOwner(regions,{x:22,y:54}).ids,['m1','m2']);
 assert.equal(landmarkOwner(regions,{x:95,y:55}),null);
 assert.equal(landmarkOwner(regions,{x:100,y:55}).ids[0],'n');
 assert.equal(landmarkOwner(regions,{x:210,y:90}).local,false);
 assert.equal(landmarkOwner(regions,{x:300,y:300}),null);
});
