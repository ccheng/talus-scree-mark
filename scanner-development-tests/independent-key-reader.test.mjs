import test from 'node:test';
import assert from 'node:assert/strict';
import {readIndependentKey,validateConfirmedKey} from '../alberta-scanner-test/src/scanner-key-reader.js';
const make=()=>{
 const choice=(symbol,x,y,provenance='measured')=>({symbol,x,y,radius:3,provenance});
 const student={id:'MC1',kind:'mc',choices:['A','B','C','D'].map((s,j)=>choice(s,20+j*12,20))};
 const key={...student,choices:student.choices.map(c=>({...c,x:c.x+80,y:c.y+20}))};
 const profile={components:[{kind:'mc',items:[student]}]};
 const geometry={authorization:'geometry-proposal-only',mc:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:[key]}]},nr:{status:'not-required',blocks:[]}};
 const blankMatrix=[1,0,0,0,1,0,0,0,1],keyMatrix=[2,0,0,0,2,0,0,0,1];
 const observe=(img,m,c)=>{assert.equal(m,blankMatrix);assert.ok(c.x<80);return {score:.08,quality:{usable:true}};};
 let calls=0;const read=(img,m,items)=>{assert.equal(m,keyMatrix);assert.equal(items[0].choices[0].x,100);assert.equal(items[0].choices[0].blankInk,calls++===0?undefined:.08);return [{id:'MC1',kind:'mc',status:'single',rawText:'C',review:false}];};
 return {profile,geometry,keyGray:{},blankGray:{},blankMatrix,keyMatrix,observe,read};
};
test('key-native positions and independent baseline used; no automatic authorization',()=>{
 const r=readIndependentKey(make());assert.equal(r.status,'review');assert.equal(r.authorization,'teacher-key-confirmation-required');assert.equal(r.items[0].rawText,'C');assert.equal(r.items[0].mcReferenceTrace.clean,true);
});
test('missing and contradictory mapping rejected',()=>{
 for(const mode of ['missing','duplicate','symbol','overlap']){
  const f=make(),items=f.geometry.mc.blocks[0].items;
  if(mode==='missing')items.pop();
  if(mode==='duplicate')items.push(items[0]);
  if(mode==='symbol')items[0].choices=items[0].choices.map((c,j)=>({...c,symbol:j===0?'E':c.symbol}));
  if(mode==='overlap')items[0].choices[1].x=items[0].choices[0].x;
  assert.equal(readIndependentKey(f).status,'unresolved',mode);
 }
});
test('contaminated blank does not produce a key answer',()=>{
 const f=make();f.observe=()=>({score:.8,quality:{usable:true}});let n=0;f.read=(_,__,[item])=>{n++;assert(item.choices.every(c=>c.blankInk===undefined));return [{review:true,rawText:null}]};
 const r=readIndependentKey(f);assert.equal(n,1);assert.equal(r.items[0].mcReferenceTrace.clean,false);assert.equal(r.items[0].rawText,null);assert.equal(r.items[0].review,true);
});
test('only complete, valid confirmed keys can proceed',()=>{
 const template={items:[{id:'MC1',choices:['A','B']},{id:'MC2',choices:['A','B']}]};
 const normalize=(i,v)=>({status:i.choices.includes(v)?'valid':'invalid'});
 assert.deepEqual(validateConfirmedKey(template,{MC1:'B',MC2:'A'},normalize),{MC1:'B',MC2:'A'});
 for(const bad of [null,{MC1:'B'},{MC1:'B',MC2:'Z'},{MC1:'B',MC2:'A',MC3:'A'}])assert.throws(()=>validateConfirmedKey(template,bad,normalize));
});
