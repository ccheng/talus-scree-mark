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

import {printedIdentityClaims} from '../../app/src/ocr/ita.js';
import {planDiscoveryIds} from '../../app/src/discovery-numbering.js';
test('dual OCR may allocate an otherwise unclaimed draft ID but never override native claims',()=>{
 const item={...mc,id:'raw-row'},blocks=[{id:'raw-block',kind:'mc',items:[item]}],region=b(65,15,30,10);
 const reads=[{id:'item:raw-block:raw-row',role:'label',region,text:[{string:'12',score:.99,bbox:[100,100,300,900]}]}];
 const token=readLabel(reads,'item:raw-block:raw-row','mc'),input={blocks,reads,documentTokens:[token],expected:{mc:14,nr:0}};
 const q=printedIdentityClaims(input);assert.equal(q.claims.length,1,JSON.stringify(q));
 const plan=planDiscoveryIds([],blocks,[],[],[],q.claims).get('raw-block').get('raw-row');
 assert.equal(plan.id,'MC12');assert.equal(plan.reason,'unverified');
 assert.equal(printedIdentityClaims({...input,documentTokens:[{...token,itaDerived:true}]}).claims.length,0);
 assert.equal(printedIdentityClaims({...input,diagnostics:[{id:'raw-block',row:'raw-row',number:11,decision:'confirmed'}]}).claims.length,0);
 assert.equal(printedIdentityClaims({...input,diagnostics:[{id:'elsewhere',row:'other',number:12,decision:'confirmed'}]}).claims.length,0);
 assert.equal(printedIdentityClaims({...input,expected:{mc:8,nr:0}}).claims.length,0);
 assert.equal(printedIdentityClaims({...input,locks:[{bounds:item.bounds}]}).claims.length,0);
 assert.equal(printedIdentityClaims({...input,kept:[{items:[mc]}]}).claims.length,0);
});

import {completeMcLabelHypothesis} from '../../app/src/ocr/ita.js';
test('complete printed MC inventory reserves real IDs before surplus rows without removing them',()=>{
 const items=[row('raw0',10),row('raw1',30),row('raw2',50),row('raw3',70)];
 const blocks=[{id:'raw',kind:'mc',items}],reads=[1,2,3].map((n,j)=>({id:'item:raw:raw'+(j+1),role:'label',region:b(65,25+j*20,30,10),text:[{string:String(n),score:.99,bbox:[100,100,300,900]}]}));
 const witnesses=items.slice(1).map(i=>({block:'raw',row:i.id,witness:{verified:true,inFrame:true,checked:4,supported:4,sites:i.choices.map(c=>({radius:c.radius,weak:false,spacingSuspect:false,displacement:.1}))}}));
 const input={blocks,reads,expected:3,witnesses};
 const h=completeMcLabelHypothesis(input);assert.equal(h.claims.length,3,JSON.stringify(h));
 const plan=planDiscoveryIds([],blocks,[],[],[],h.claims).get('raw');
 assert.deepEqual(items.map(i=>plan.get(i.id).id),['MC4','MC1','MC2','MC3']);
 assert(items.every(i=>plan.get(i.id).reason==='unverified'));
 assert.equal(completeMcLabelHypothesis({...input,reads:reads.slice(0,2)}).claims.length,0);
 assert.equal(completeMcLabelHypothesis({...input,witnesses:witnesses.slice(1)}).claims.length,0);
 assert.equal(completeMcLabelHypothesis({...input,diagnostics:[{id:'raw',row:'raw1',decision:'confirmed',number:2}]}).claims.length,0);
 assert.equal(completeMcLabelHypothesis({...input,locks:[{bounds:items[1].bounds}]}).claims.length,0);
 assert.equal(completeMcLabelHypothesis({...input,reads:reads.map((r,j)=>j===2?{...r,text:[{...r.text[0],string:'2'}]}:r)}).claims.length,0);
 assert.equal(blocks[0].items.length,4);
});

import {planSurplusMcRemoval} from '../../app/src/ocr/ita.js';
test('explicit surplus removal preserves valid rows in a mixed block and adjacent NR',()=>{
 const a=row('MC1',10),b=row('MC2',30),c=row('MC3',50),d=row('MC4',70);
 const block={id:'mix',kind:'mc',bounds:{x:97,y:7,width:42,height:66},items:[c,a,b]},other={id:'extra',kind:'mc',bounds:d.bounds,items:[d]},nrBlock={id:'nr',kind:'nr',bounds:nr.bounds,items:[nr]};
 const blocks=[block,other,nrBlock],authorized=[{id:c.id,block:block.id,binding:JSON.stringify(c)},{id:d.id,block:other.id,binding:JSON.stringify(d)}];
 const input={blocks,kept:new Set(),expected:2,authorized,selected:['MC3','MC4']};
 const p=planSurplusMcRemoval(input);assert.deepEqual(p.next[0].items,[a,b]);assert.equal(p.next[1],nrBlock);assert.equal(p.next.length,2);assert.equal(block.items.length,3);
 assert.throws(()=>planSurplusMcRemoval({...input,selected:['MC1']}));assert.throws(()=>planSurplusMcRemoval({...input,kept:new Set(['mix'])}));
 assert.throws(()=>planSurplusMcRemoval({...input,expected:3}));assert.throws(()=>planSurplusMcRemoval({...input,authorized:[]}));assert.throws(()=>planSurplusMcRemoval({...input,selected:[]}));
 const partial=planSurplusMcRemoval({...input,selected:['MC4']});assert.equal(partial.next[0],block);
});

import {rectangularNrSearch} from '../../app/src/ocr/ita.js';
test('three NR corners predict only a bounded fourth search region',()=>{
 const grid=(id,x,y)=>({id,kind:'nr',bounds:b(x,y,70,140),items:[{...nr,id}]});
 const blocks=[grid('n2',430,150),grid('n3',270,420),grid('n4',430,420)];
 const input={blocks,page:{width:612,height:792},expected:4};
 const q=rectangularNrSearch(input);
 assert.equal(q.windows.length,1,JSON.stringify(q));assert.deepEqual(q.windows[0],b(260,140,90,160));
 assert.equal(rectangularNrSearch({...input,expected:5}).windows.length,0);
 assert.equal(rectangularNrSearch({...input,blocks:blocks.slice(1)}).windows.length,0);
 assert.equal(rectangularNrSearch({...input,exclusions:[b(270,150,20,20)]}).blocked.length,1);
 assert.equal(rectangularNrSearch({...input,locks:[{bounds:b(270,150,20,20)}]}).blocked.length,1);
 assert.equal(rectangularNrSearch({...input,conflicts:[{bounds:b(270,150,20,20),requiresResolution:true}]}).blocked.length,1);
 assert.equal(rectangularNrSearch({...input,blocks:[...blocks,{kind:'mc',bounds:b(280,160,20,10),items:[mc]}]}).blocked.length,1);
 assert.equal(rectangularNrSearch({...input,blocks:[...blocks,grid('n1',270,150)]}).windows.length,0);
});

test('NR heading variants are one reader; duplicate physical label allowed, conflicting labels refused',()=>{
 const region=b(200,100,90,50),text=[{string:'NR2',score:.96,bbox:[100,100,300,300]}];
 const a={id:'n',role:'label',region,text},same={...a,role:'label-upper'};
 assert.equal(readLabel([a,same],'n','nr').key,'nr:2');
 assert.equal(readLabel([same],'n','nr').key,'nr:2');
 assert.equal(readLabel([a,{...same,text:[{...text[0],string:'NR3'}]}],'n','nr'),null);
 assert.equal(readLabel([a,{...same,region:b(200,125,90,50)}],'n','nr'),null);
});
import {nrWarningDiagnosticWindow} from '../../app/src/ocr/ita.js';
test('warning-region rerun is diagnostic only and never crosses mapped blocks or exclusions',()=>{
 const region=b(260,140,90,160),warning={type:'printed-lock',bounds:b(270,150,70,140)};
 const q={windows:[],blocked:[{bounds:region,details:[warning]}]},page={width:612,height:792};
 assert.equal(nrWarningDiagnosticWindow(q,page,[]).diagnosticOnly,true);
 assert.equal(nrWarningDiagnosticWindow(q,page,[],[region]),null);
 assert.equal(nrWarningDiagnosticWindow(q,page,[{bounds:region}]),null);
 assert.equal(nrWarningDiagnosticWindow({...q,blocked:[{bounds:region,details:[warning,warning]}]},page,[]),null);
 assert.equal(nrWarningDiagnosticWindow({...q,blocked:[{bounds:region,details:[{...warning,type:'exclusion'}]}]},page,[]),null);
});

import {reopenNrAfterSurplusRemoval} from '../../app/src/ocr/ita.js';
test('removed false MC interpretation reopens only its own NR warning, never clears it',()=>{
 const region=b(260,140,90,160),candidate={bounds:region,nrMcOverlap:true,requiresResolution:true,reason:'The PSA NR grid overlaps another interpretation'};
 const other={bounds:b(400,140,90,160),requiresResolution:true,nrMcOverlap:true};
 const input={conflicts:[candidate,other],removed:[{bounds:b(270,150,40,10)}],blocks:[],page:{width:612,height:792}};
 const p=reopenNrAfterSurplusRemoval(input);assert.equal(p.reopened.length,1);assert.deepEqual(p.conflicts[0],{...candidate,recovery:'nr',reopenedAfterMcRemoval:true});assert.equal(p.conflicts[1],other);assert.equal(candidate.recovery,undefined);
 for(const extra of [{locks:[{bounds:region}]},{exclusions:[region]},{blocks:[{bounds:region}]},{removed:[]},{conflicts:[{...candidate,nrMcOverlap:false}]},{conflicts:[{...candidate,semanticBlocked:{hard:true}}]},{conflicts:[candidate,{bounds:region,requiresResolution:true}]}])assert.equal(reopenNrAfterSurplusRemoval({...input,...extra}).reopened.length,0);
});

import {reopenedNrSearchWindow} from '../../app/src/ocr/ita.js';
test('expanded live recovery requires exact reopened warning and no other obstacle',()=>{
 const grid=(id,x,y)=>({id,kind:'nr',bounds:b(x,y,70,140),items:[{...nr,id}]});
 const blocks=[grid('n2',430,150),grid('n3',270,420),grid('n4',430,420)];
 const candidate={bounds:b(270,150,70,140),requiresResolution:true,recovery:'nr',nrMcOverlap:true,reopenedAfterMcRemoval:true};
 const input={candidate,blocks,page:{width:612,height:792},expected:4,conflicts:[candidate]};
 assert.deepEqual(reopenedNrSearchWindow(input),b(254,110,102,196));
 assert.equal(reopenedNrSearchWindow({...input,conflicts:[]}),null);
 assert.equal(reopenedNrSearchWindow({...input,locks:[{bounds:b(255,112,3,5)}]}),null);
 assert.equal(reopenedNrSearchWindow({...input,exclusions:[b(255,112,3,5)]}),null);
 assert.equal(reopenedNrSearchWindow({...input,conflicts:[candidate,{bounds:b(255,112,3,5),requiresResolution:true}]}),null);
});
