import test from 'node:test';import assert from 'node:assert/strict';
import {provisionalKeyRegions} from '../app/src/markerless-registration.js';
import {corroborateDocumentPose} from '../app/src/document-semantics.js';
const components=[...Array.from({length:14},(_,i)=>({id:'mc'+i,kind:'mc',items:[{id:'MC'+(i+1),kind:'mc'}]})),...Array.from({length:4},(_,i)=>({id:'nr'+i,kind:'nr',items:[{id:'NR'+(i+1),kind:'nr'}]}))];
const profile={components,page:{width:612,height:792}};
const blocks=components.map((b,i)=>({id:b.id,verified:i!==16,extraRows:0,relocatedChoices:0,spacingMismatch:false,missingRows:i===16?2:0,missingSlots:i===16?2:0}));
const geometry={blocks,supported:203,checked:224};
const identity={status:'incompatible',agreed:34,conflicts:4,unassignedConflicts:Array.from({length:4},()=>({x:1,y:1})),regions:components.map(b=>({ids:[b.id],agreement:2,conflicts:0}))};
const semantic={status:'unavailable',blocks:[]};
const text={status:'corroborated',regions:components.map(b=>({id:b.id,agreement:1,conflicts:0}))};
test('R5 P7-shaped evidence admits only verified regions for teacher key review',()=>{
 const r=provisionalKeyRegions(profile,geometry,identity,semantic,text,true);
 assert.equal(r.ids.length,17);assert.ok(!r.ids.includes('nr2'));
});
test('R5 missing OCR, local contradiction, or structural alias never admits proposals',()=>{
 assert.equal(provisionalKeyRegions(profile,geometry,identity,semantic,text,false).ids.length,0);
 assert.equal(provisionalKeyRegions(profile,geometry,identity,semantic,{...text,status:'incompatible'},true).ids.length,0);
 assert.equal(provisionalKeyRegions(profile,geometry,{...identity,regions:[{ids:['mc0'],agreement:2,conflicts:1}]},semantic,text,true).ids.length,0);
 assert.equal(provisionalKeyRegions(profile,{...geometry,blocks:blocks.map(b=>b.id==='nr2'?{...b,extraRows:1}:b)},identity,semantic,text,true).ids.length,0);
 assert.equal(provisionalKeyRegions(profile,geometry,identity,{status:'incompatible'},text,true).ids.length,0);
});
test('R5 independently observed unique question labels corroborate selected pose; displaced label rejects',()=>{
 const refs=Array.from({length:8},(_,i)=>({key:'number:'+(i+1),bounds:{x:50+(i%2)*200,y:60+i*20,width:8,height:8}}));
 const p={...profile,documentReferences:refs};const pose={pageToSource:[2,0,0,0,2,0,0,0,1]};
 const evidence=refs.map(r=>({key:r.key,x:2*(r.bounds.x+4),y:2*(r.bounds.y+4)}));
 assert.equal(corroborateDocumentPose(p,evidence,pose).status,'corroborated');
 assert.equal(corroborateDocumentPose(p,evidence.map((e,i)=>i===1?{...e,y:e.y+40}:e),pose).status,'incompatible');
 assert.equal(corroborateDocumentPose(p,[...evidence,...evidence],pose).status,'insufficient');
});

import {displacedNrRows} from '../app/src/markerless-registration.js';
test('R5 displaced row is positive contradictory evidence; erased row is not',()=>{
 const slots=Array.from({length:4},(_,i)=>({choices:Array.from({length:10},(_,j)=>({x:100+i*14,y:100+j*12,radius:4,symbol:String(j)}))}));
 const block={items:[{id:'NR3',slots}]};
 const original=slots.flatMap(s=>s.choices);
 const weak=c=>c.symbol==='4';
 const missing=original.filter(c=>!weak(c));
 const shifted=original.map(c=>weak(c)?{...c,y:c.y+6}:c);
 const support=()=>10;
 assert.equal(displacedNrRows(block,missing,weak,support).length,0);
 assert.equal(displacedNrRows(block,shifted,weak,support).length,1);
 assert.equal(displacedNrRows(block,[...missing,shifted.find(c=>weak(c))],weak,support).length,0);
});
