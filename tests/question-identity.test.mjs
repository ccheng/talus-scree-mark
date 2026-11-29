import test from 'node:test';
import assert from 'node:assert/strict';
import {planDiscoveryIds,compareQuestionIds,questionCoverage,coverageSignature,contextualCorrection} from '../app/src/discovery-numbering.js';
const row=(id,x,y)=>({id,kind:'mc',bounds:{x,y,width:40,height:8},choices:[0,1,2,3].map(i=>({x:x+12*i,y,radius:3,symbol:'ABCD'[i]}))});
const block=(id,item)=>({id,kind:'mc',items:[item],bounds:item.bounds});
const claim=(id,item,number)=>({id,row:item.id,decision:'confirmed',number});
test('one unclaimed physical row between MC1 and MC3 receives provisional MC2, independent of interleaving',()=>{
 const a=row('r1',20,10),b=row('r2',20,25),c=row('r3',20,50),d=row('r10',150,10),e=row('r11',150,25);
 const blocks=[block('right1',d),block('left1',a),block('right2',e),block('left3',c),block('unknown',b)];
 const diagnostics=[claim('left1',a,1),claim('left3',c,3),claim('right1',d,10),claim('right2',e,11)];
 const plan=planDiscoveryIds([],blocks,diagnostics,blocks.map(b=>b.id));
 assert.deepEqual(plan.get('unknown').get('r2'),{id:'MC2',reason:'contextual',claims:[]});
 assert.equal(plan.get('right1').get('r10').id,'MC10');
 assert.equal(plan.get('left1').get('r1').reason,undefined);
});
test('conflicting claims and competing columns never become confirmed contextual identities',()=>{
 const a=row('a',20,10),b=row('b',20,25),c=row('c',20,50),d=row('d',150,25);
 const blocks=[block('a',a),block('b',b),block('c',c),block('d',d)];
 const plan=planDiscoveryIds([],blocks,[claim('a',a,1),claim('c',c,3),claim('b',b,15),claim('d',d,15)],blocks.map(b=>b.id));
 assert.equal(plan.get('b').get('b').reason,'conflict');
 assert.equal(plan.get('d').get('d').reason,'conflict');
 const cross=planDiscoveryIds([],blocks,[claim('a',a,1),claim('d',d,3)],blocks.map(b=>b.id));
 assert.equal(cross.get('b').get('b').reason,'unverified');
 const held=block('held',row('MC2',20,25));
 const reserved=planDiscoveryIds([held],blocks,[claim('a',a,1),claim('c',c,3)],blocks.map(b=>b.id));
 assert.notEqual(reserved.get('b').get('b').id,'MC2');
});
test('14 mapped is not 14 correct: missing MC2 and unexpected MC15',()=>{
 const items=Array.from({length:15},(_,i)=>row('MC'+(i+1),20,i*10)).filter(i=>i.id!=='MC2');
 for(const expected of [14,null]){
  const c=questionCoverage(items,'mc',expected);
  assert.equal(c.mapped,14);assert.deepEqual(c.missing,['MC2']);assert.deepEqual(c.unexpected,['MC15']);
 }
 const fixed=items.map(i=>i.id==='MC15'?{...i,id:'MC2'}:i);
 assert.deepEqual(questionCoverage(fixed,'mc',14).missing,[]);
 assert.notEqual(coverageSignature(questionCoverage(items,'mc')),coverageSignature(questionCoverage(fixed,'mc')));
 const duplicate=questionCoverage([...fixed,{...fixed[0]}],'mc',14);
 assert.deepEqual(duplicate.duplicates,['MC1']);
 assert.deepEqual(questionCoverage([{id:'Q7',kind:'mc'}],'mc',null).nonstandard,true);
 assert.deepEqual(questionCoverage([{id:'Q7',kind:'mc'}],'mc',1).unexpected,['Q7']);
});
test('natural presentation order is type then integer, not lexical or physical order',()=>{
 assert.deepEqual(['MC10','NR4','MC2','NR1','MC1','MC15','NR2'].sort(compareQuestionIds),['MC1','MC2','MC10','MC15','NR1','NR2','NR4']);
});

test('targeted MC15 to MC2 correction is suggested only with unique physical bracket',()=>{
 const items=[row('MC1',20,10),row('MC15',20,25),row('MC3',20,50),...Array.from({length:11},(_,i)=>row('MC'+(i+4),150,i*20))];
 assert.deepEqual(contextualCorrection(items,questionCoverage(items,'mc',14)),{from:'MC15',to:'MC2'});
 const wrong=items.map(i=>i.id==='MC15'?row('MC15',150,25):i);
 assert.equal(contextualCorrection(wrong,questionCoverage(wrong,'mc',14)),null);
 assert.equal(contextualCorrection(items,questionCoverage(items,'mc',15)),null);
});
