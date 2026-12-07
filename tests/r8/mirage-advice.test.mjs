import test from 'node:test';import assert from 'node:assert/strict';
import {labelTokens,labelFor,locateMissingNr,preserveMappedSites,confirmedReference,mergeConfirmedReferences} from '../../app/src/mirage/advice.js';
const page={width:612,height:792},pose=[1,0,0,0,1,0,0,0,1],region={x:0,y:0,width:612,height:792};
test('advice admits only bounded structural tokens and rejects ambiguity',()=>{
 const t=labelTokens([{string:'NR 2',bbox:[450,400,500,420]},{string:'private name',bbox:[0,0,100,100]},{string:'NR 8',bbox:[-1,0,100,100]}],region);
 assert.equal(t.length,1);assert.equal(t[0].key,'nr:2');assert.equal(labelFor(t,{x:240,y:365,width:100,height:140},'nr'),t[0]);
 assert.equal(labelFor([...t,{...t[0],key:'nr:3'}],{x:240,y:365,width:100,height:140},'nr'),null);
 const blocks=[{kind:'nr',bounds:{x:80,y:365,width:70,height:140}}];
 assert(locateMissingNr(t,'NR2',page,blocks,[],[]));assert.equal(locateMissingNr(t,'NR2',page,blocks,[],[{x:240,y:350,width:100,height:170}]),null);
});
test('assisted alternative retains measured existing positions and symbols',()=>{
 const choices=[{x:100.2,y:100.1,radius:3.1,symbol:'A'},{x:117.2,y:100.1,radius:3.1,symbol:'B'},{x:134.2,y:100.1,radius:3.1,symbol:'C'}];
 const a={kind:'mc',mapping:{kind:1,points:[[100,100,3],[117,100,3],[134,100,3],[151,100,3]],symbols:['A','B','C','D'],frames:[]}};
 const b=[{items:[{kind:'mc',choices}]}],before=JSON.stringify([a,b]),z=preserveMappedSites(a,b);
 assert.deepEqual(z.mapping.points.slice(0,3),choices.map(c=>[c.x,c.y,c.radius]));assert.equal(JSON.stringify([a,b]),before);
 assert.throws(()=>preserveMappedSites(a,[{items:[{kind:'mc',choices:choices.map((c,i)=>i?c:{...c,symbol:'D'})}]}]));
});
test('confirmed label is bound to actual mapping and page pose',()=>{
 const token={key:'number:1',bounds:{x:77,y:97,width:8,height:6}},item={id:'MC1',kind:'mc',bounds:{x:96,y:96,width:60,height:8},choices:[{x:100,y:100,radius:3,symbol:'A'}]};
 const r=confirmedReference(token,item,pose);assert(r);assert.deepEqual(mergeConfirmedReferences([], [r],[{items:[item]}],pose),[token]);
 assert.deepEqual(mergeConfirmedReferences([], [r],[{items:[{...item,id:'MC2'}]}],pose),[]);
 assert.deepEqual(mergeConfirmedReferences([], [r],[{items:[item]}],[1,0,1,0,1,0,0,0,1]),[]);
});
