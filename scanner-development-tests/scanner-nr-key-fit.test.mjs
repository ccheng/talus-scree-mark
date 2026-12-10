import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAffine} from '../alberta-scanner-test/src/scanner-grid-fit.js';
import {matchNumberedNr} from '../alberta-scanner-test/src/scanner-nr-key-fit.js';
const make=(number,x)=>{
 const slots=Array.from({length:4},(_,c)=>({id:'NR'+number+'.'+(c+1),choices:[...(c===1||c===2?[{symbol:'.',x:x+c*13,y:35,radius:2.7}]:[]),...Array.from({length:10},(_,d)=>({symbol:String(d),x:x+c*13,y:50+d*10,radius:3}))]}));
 return {id:'NR'+number,kind:'nr',slots};
};
const fixture=()=>{
 const items=[make(1,50),make(2,150)],blocks=items.map(i=>({id:i.id,kind:'nr',items:[i]})),models=[[1.12,.03,18,.02,1.08,12,0,0,1],[.9,-.02,55,.01,1.2,5,0,0,1]];
 const observed=items.map((i,k)=>({number:k+1,completeOutlines:true,structureSupported:true,slots:i.slots.map(s=>({choices:s.choices.map(p=>({...p,...applyAffine(models[k],p),radius:3.2}))}))})).reverse();
 return {items,blocks,observed,models,page:{width:350,height:260}};
};
test('independent NR geometry matches by printed identity, not order',()=>{
 const f=fixture(),r=matchNumberedNr(f.blocks,f.observed,f.page);
 assert.equal(r.status,'review');assert.equal(r.authorization,'geometry-proposal-only');
 for(let k=0;k<2;k++){
  const slots=r.blocks[k].items[0].slots;
  assert.equal(slots.flatMap(s=>s.choices).length,42);
  assert.deepEqual(slots.map(s=>s.choices.filter(c=>c.symbol==='.').length),[0,1,1,0]);
  for(let c=0;c<4;c++)for(let j=0;j<slots[c].choices.length;j++){
   const q=slots[c].choices[j],p=applyAffine(f.models[k],f.items[k].slots[c].choices[j]);
   assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<1e-7);
  }
 }
});
test('ambiguous identity, unverified structures and extra grids rejected',()=>{
 for(const mode of ['label','incomplete','structure','duplicate','extra','missing']){
  const f=fixture();
  if(mode==='label')f.observed[0].number=null;
  if(mode==='incomplete')f.observed[0].completeOutlines=false;
  if(mode==='structure')f.observed[0].structureSupported=false;
  if(mode==='duplicate')f.observed.push(f.observed[0]);
  if(mode==='extra')f.observed[0].number=99;
  if(mode==='missing')f.observed.pop();
  assert.equal(matchNumberedNr(f.blocks,f.observed,f.page).status,'unresolved',mode);
 }
});
test('illegal outer decimal is rejected',()=>{
 const f=fixture();f.observed[0].slots[0].choices.unshift({symbol:'.',x:200,y:35,radius:3});
 assert.equal(matchNumberedNr(f.blocks,f.observed,f.page).reason,'invalid-key-grid');
});
test('NR shifted digit row is rejected',()=>{
 const f=fixture();
 for(const s of f.observed[0].slots)s.choices.find(q=>q.symbol==='1').y+=6;
 assert.equal(matchNumberedNr(f.blocks,f.observed,f.page).status,'unresolved');
});
