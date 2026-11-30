import test from 'node:test';import assert from 'node:assert/strict';
import {collectiveDigitReview} from '../app/src/psa-nr/semantic-corrective.js';
import {questionCoverage} from '../app/src/discovery-numbering.js';
import {registrationDiagnostic} from '../app/src/profile-diagnostics.js';
import {contentPoseCandidates} from '../app/src/content-registration.js';
const audit=()=>({status:'review',contradictions:[],uncertain:[17],sites:Array.from({length:40},(_,i)=>({index:i,row:Math.floor(i/4),expected:Math.floor(i/4),column:i%4,state:i===17?'uncertain':'supported'}))});
test('collective row evidence remains positional inference, never erases contradictory print',()=>{
 const a=audit(),q=collectiveDigitReview(a);assert.equal(q.sites[17].state,'missing');assert.deepEqual(q.uncertain,[]);assert.equal(a.sites[17].state,'uncertain');
 const bad={...a,contradictions:[17],status:'contradictory'};assert.equal(collectiveDigitReview(bad),bad);
 a.sites[16].state='missing';assert.equal(collectiveDigitReview(a).sites[17].collectiveEvidence,'column-completion');
 a.sites[21].state='missing';assert.equal(collectiveDigitReview(a).sites[17].state,'uncertain');
});
test('incremental NR coverage recognizes actual gaps without calling higher IDs unexpected',()=>{
 const c=questionCoverage([{id:'NR1',kind:'nr'},{id:'NR3',kind:'nr'}],'nr');assert.deepEqual(c.missing,['NR2']);assert.deepEqual(c.unexpected,[]);
});
test('registration export excludes photo pixels and answers',()=>{
 const result=registrationDiagnostic({status:'retake',reasons:['response-geometry'],items:[{answer:'private'}]}, {name:'private',page:{width:612},components:[{id:'b',items:[{id:'MC1',answer:'private'}]}]}, {width:1800,height:2400,pixels:[123]},'key');
 assert.equal(result.stage,'key');assert.deepEqual(result.sourceSize,{width:1800,height:2400});assert.ok(!JSON.stringify(result).includes('private'));assert.ok(!JSON.stringify(result).includes('pixels'));
});
test('content fit has fixed held-out sites across both response types and rejects no evidence',()=>{
 const mc=(id,x,y)=>({id,kind:'mc',items:[{kind:'mc',choices:Array.from({length:4},(_,i)=>({x:x+17*i,y,radius:3.5}))}]});
 const nr=(id,x)=>({id,kind:'nr',items:[{kind:'nr',slots:Array.from({length:4},(_,c)=>({choices:Array.from({length:10},(_,r)=>({x:x+c*14,y:155+r*11.5,radius:4.5}))}))}]});
 const profile={page:{width:612,height:792},components:[mc('a',70,100),mc('b',75,290),mc('c',210,140),nr('d',315),nr('e',490)]};
 const observed=profile.components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices))).map(p=>({x:.98*p.x+7,y:1.06*p.y-37,radius:p.radius}));
 const fits=contentPoseCandidates(profile,observed);assert.ok(fits.length);const a=fits[0].transform;assert.ok(Math.abs(a[0]-.98)<.006);assert.ok(Math.abs(a[4]-1.06)<.006);assert.ok(Math.abs(a[2]-7)<1);assert.ok(Math.abs(a[5]+37)<1);assert.ok(fits[0].witnesses.heldOut>=12);assert.deepEqual(contentPoseCandidates(profile,[]),[]);
});
