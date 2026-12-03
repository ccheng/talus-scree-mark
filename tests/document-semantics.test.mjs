import test from 'node:test';import assert from 'node:assert/strict';
import {semanticTokens,reconcileDocumentSemantics,copyDocumentReferences,enrollDocumentReferences,fitDocumentTextPose} from '../app/src/document-semantics.js';
const w=(text,x,y,width=15,confidence=95)=>({text,confidence,bounds:{x,y,width,height:8}});
const row=(id,y)=>({id,kind:'mc',bounds:{x:50,y:y-4,width:65,height:8},choices:Array.from({length:4},(_,i)=>({x:55+18*i,y,radius:3,symbol:'ABCD'[i]}))});
const heading=row('false',24),real=row('MC1',44);
test('R3 general OCR heading quarantines false row but preserves true response',()=>{
 const tokens=semanticTokens([{words:[w('Multiple',48,20,35),w('Choice',85,20,30)]},{words:[w('1',31,40,6)]},{words:[w('Alice',30,5)]}]);
 const result=reconcileDocumentSemantics({components:[{id:'b',kind:'mc',bounds:{x:50,y:20,width:65,height:28},items:[heading,real]}],diagnostics:[],conflictRegions:[],status:'proposed'},tokens);
 assert.equal(result.documentSummary.withheldHeadingRows,1);assert.deepEqual(result.components[0].items.map(i=>i.id),['MC1']);assert.equal(result.conflictRegions.length,1);
 assert.equal(result.documentSummary.numberSuggestions,1);assert.equal(tokens.some(t=>t.key.includes('Alice')),false);
 const refs=enrollDocumentReferences(tokens,{width:612,height:792},result.components);assert.ok(refs.some(r=>r.key==='number:1'));assert.equal(copyDocumentReferences(refs,{width:612,height:792}).length,refs.length);
});
test('R3 OCR alone cannot suppress a corroborated numbered row or low-confidence text',()=>{
 const tokens=semanticTokens([{words:[w('Multiple',48,20,35,40),w('Choice',85,20,30)]}]);assert.equal(tokens.length,0);
 const good=semanticTokens([{words:[w('Multiple',48,20,35),w('Choice',85,20,30)]}]);
 const result=reconcileDocumentSemantics({components:[{id:'b',kind:'mc',bounds:heading.bounds,items:[heading]}],diagnostics:[{id:'b',row:'false',number:1,decision:'confirmed'}],conflictRegions:[]},good);
 assert.equal(result.components.length,1);
});
test('R3 text correspondences use independent held-out labels and reject duplicate keys',()=>{
 const points=[[60,60],[300,70],[530,90],[520,160],[310,180],[90,210],[320,280],[60,300],[520,330]];
 const documentReferences=points.map(([x,y],i)=>({key:'number:'+(i+1),bounds:{x:x-2,y:y-3,width:4,height:6}}));
 const profile={page:{width:612,height:792},documentReferences,components:[{items:[real]}]};
 const obs=points.map(([x,y],i)=>({key:'number:'+(i+1),x:x*2+12,y:y*2-18}));
 const seed=[2,0,0,0,2,0,0,0,1],fit=fitDocumentTextPose(profile,obs,seed);assert.ok(fit);assert.ok(fit.meanAfter<.01);
 assert.equal(fitDocumentTextPose(profile,[...obs,...obs],seed),null);
});

import {nrDocumentLabel} from '../app/src/document-semantics.js';
test('R3 NR identity follows the local printed label, not review order',()=>{const labels=[{key:'nr:2',bounds:{x:390,y:108,width:20,height:10}},{key:'nr:1',bounds:{x:322,y:108,width:20,height:10}}];assert.equal(nrDocumentLabel(labels,{x:315,y:145,width:54,height:135}),1);assert.equal(nrDocumentLabel(labels,{x:383,y:145,width:54,height:135}),2);assert.equal(nrDocumentLabel(labels,{x:450,y:145,width:54,height:135}),null);});

test('CP29 zero admitted NR grids: localized blocked grid seeds only labelled search regions',()=>{
 const page={width:612,height:792},labels=[1,2,3,4].map((n,i)=>({key:'nr:'+n,bounds:{x:315+68*i,y:108,width:20,height:10},confidence:95}));
 const initial={page,components:[],diagnostics:[],conflictRegions:[],status:'proposed'};
 const hints=[{x:434,y:140,width:56,height:120}];
 assert.equal(reconcileDocumentSemantics(initial,labels).conflictRegions.length,0);
 const found=reconcileDocumentSemantics(initial,labels,{nrSearchHints:hints});
 assert.equal(found.components.length,0);
 assert.deepEqual(found.conflictRegions.map(c=>c.documentLabel),['nr:1','nr:2','nr:4']);
 assert(found.conflictRegions.every(c=>c.requiresResolution&&c.recovery==='nr'));
 const duplicate=reconcileDocumentSemantics(initial,[...labels,labels[0]],{nrSearchHints:hints});
 assert(!duplicate.conflictRegions.some(c=>c.documentLabel==='nr:1'));
});
