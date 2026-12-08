import test from 'node:test';import assert from 'node:assert/strict';
import {reconcileITA,requestsFor,equivalentMC,nrRow,readLabel} from '../../app/src/ocr/ita.js';
const b=(x,y,width,height)=>({x,y,width,height});
const p=(x,y,s)=>({x,y,radius:3,symbol:s,provenance:'observed'});
const row=(id,y)=>({id,kind:'mc',bounds:b(97,y-3,42,6),choices:[...'ABCD'].map((s,j)=>p(100+j*12,y,s))});
const alt=(id,i)=>({id,kind:'mc',bounds:i.bounds,mapping:{kind:1,points:i.choices.map(c=>[c.x,c.y,c.radius]),symbols:[...'ABCD']}});
const mc=row('MC12',20),same=alt('same',mc);
const nr={id:'NR1',kind:'nr',bounds:b(97,47,42,114),slots:Array.from({length:4},(_,j)=>({choices:[...(j===1||j===2?'.':'')+'0123456789'].map(s=>p(100+j*12,s==='.'?48:60+Number(s)*10,s))}))};
const nrAlt=alt('nr-slice',row('false',100));
const blocks=[{id:'m',kind:'mc',items:[mc]},{id:'n',kind:'nr',items:[nr]}];
test('suppress measured NR slices but retain equivalent MC until final verification',()=>{const q=reconcileITA({blocks,alternatives:[same,nrAlt]});assert.deepEqual(q.alternatives,[same]);assert.deepEqual(q.audit.map(a=>a.decision),['equivalent-mc-pending-verification','nr-grid-sites']);});
test('preserve material changes, locks and candidates outside measured NR',()=>{const moved=structuredClone(same);moved.mapping.points[0][0]+=.8;assert(!equivalentMC(moved,mc));assert.equal(reconcileITA({blocks,alternatives:[moved,nrAlt],locks:[{bounds:nr.bounds}]}).alternatives.length,2);assert(!nrRow(alt('other',row('MC7',190)),blocks,[]));});
test('confident printed number prefilled, conflicting labels not dismissed, no identity mutation',()=>{const reads=[{id:'alt:same',role:'label',region:b(60,10,30,20),text:[{string:'13',score:.99,bbox:[0,0,1000,1000]}]}];const q=reconcileITA({blocks,alternatives:[same],reads});assert.equal(q.labels.same.key,'number:13');assert.equal(q.alternatives.length,1);assert.equal(mc.id,'MC12');assert.equal(readLabel([...reads,...reads],'alt:same','mc'),null);});
test('label crops outside bubbles; MC letters optional; digits alone cannot suppress',()=>{const a=alt('other',row('MC7',190));const req=requestsFor(blocks,[a],{width:612,height:792});assert(req.find(r=>r.id==='item:m:MC12').region.x+req.find(r=>r.id==='item:m:MC12').region.width<97);const reads=Array.from({length:4},(_,j)=>({id:'alt:other',role:'site:'+j,text:[{string:'4',score:.99}]}));assert.equal(reconcileITA({blocks,alternatives:[a],reads}).alternatives.length,1);});

import {eligibleMcRepair,independentNumber,allRingsVerified} from '../../app/src/ocr/ita.js';
test('automatic provisional completion requires independent label, same choice symbols, peers and no conflict',()=>{
 const short={...mc,choices:mc.choices.slice(0,3)},a=alt('repair',mc),token={key:'number:12',bounds:b(60,15,12,10),confidence:99};
 const input={alternative:a,blocks:[{id:'m',items:[short,row('MC10',180),row('MC11',200)]}],kept:new Set(),locks:[],conflicts:[],token,documentTokens:[{...token,confidence:90}],expected:14};
 assert(eligibleMcRepair(input));
 assert.equal(eligibleMcRepair({...input,documentTokens:[]}),null);
 assert.equal(eligibleMcRepair({...input,kept:new Set(['m'])}),null);
 assert.equal(eligibleMcRepair({...input,conflicts:[{bounds:mc.bounds,requiresResolution:true}]}),null);
 assert.equal(eligibleMcRepair({...input,expected:10}),null);
 assert.equal(eligibleMcRepair({...input,documentTokens:[{...token,key:'number:13'}]}),null);
 assert(!independentNumber(token,[{...token,bounds:b(600,15,12,10)}]));
});
test('physical gate requires every ring and no suspect position',()=>{
 const w={verified:true,inFrame:true,checked:4,supported:4,sites:Array.from({length:4},()=>({weak:false,spacingSuspect:false,radius:3,displacement:.2}))};
 assert(allRingsVerified(w));assert(!allRingsVerified({...w,supported:3}));assert(!allRingsVerified({...w,sites:[]}));assert(!allRingsVerified({...w,sites:w.sites.map(s=>({...s,displacement:2}))}));
});

test('Tiny-derived reference cannot corroborate itself',()=>{
 const t={key:'number:12',bounds:b(60,15,12,10),confidence:99};
 assert(!independentNumber(t,[{...t,itaDerived:true}]));
 assert(independentNumber(t,[{...t,itaDerived:true},{...t,confidence:92}]));
 assert(!independentNumber(t,[{...t,itaDerived:true},{...t,key:'number:13',confidence:92}]));
});

import {classifyRefinement} from '../../app/src/ocr/ita.js';
test('only same witnessed sites become optional; keep alternatives available without clearing any gate',()=>{
 const a=structuredClone(same);a.mapping.points[0][0]+=.8;
 const w={verified:true,inFrame:true,sites:mc.choices.map(c=>({item:mc.id,radius:c.radius,weak:false,spacingSuspect:false,displacement:.2}))};
 const input={alternative:a,blocks,witness:w};
 assert(classifyRefinement(input).optional);
 assert(!classifyRefinement({...input,locks:[{bounds:mc.bounds}]}).optional);
 assert(!classifyRefinement({...input,conflicts:[{bounds:mc.bounds,requiresResolution:true}]}).optional);
 assert(!classifyRefinement({...input,token:{key:'number:13'}}).optional);
 assert(!classifyRefinement({...input,witness:{...w,sites:w.sites.slice(1)}}).optional);
 const different=structuredClone(a);different.mapping.points[0][0]+=2;assert(!classifyRefinement({...input,alternative:different}).optional);
 assert(!classifyRefinement({...input,blocks:[{id:'m',items:[{...mc,choices:mc.choices.slice(0,3)}]}]}).optional);
 assert.equal(mc.choices[0].x,100);
});

test('same-site NR alternatives retain writing-frame review',()=>{assert.equal(classifyRefinement({alternative:{...same,kind:'nr'},blocks}).reason,'nr-frame-review');});
