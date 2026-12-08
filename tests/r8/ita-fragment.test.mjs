import test from 'node:test';import assert from 'node:assert/strict';
import {prepareComponents} from '../../app/src/cp29/adapter.js';
import {fragmentProfile} from './ita-fragment-fixture.mjs';
const ids=b=>b.items.map(i=>i.id);
const map=p=>new Map(p.flatMap(b=>b.items).map(i=>[i.id,i]));
test('physical PO fragment geometry: legacy fails, ITA reassembles both columns without modifying mappings',()=>{
 const p=fragmentProfile(),before=JSON.stringify(p);
 assert.throws(()=>prepareComponents(p,{smallMc:false}),/isolated/);
 const q=prepareComponents(p,{smallMc:true});
 assert.equal(q.length,2);assert.deepEqual(q.map(ids).sort((a,b)=>a.length-b.length),[['MC10','MC11','MC12','MC13','MC14'],Array.from({length:9},(_,i)=>'MC'+(i+1))]);
 assert.deepEqual(map(q),map(p.components));assert.equal(JSON.stringify(p),before);assert(q.every(b=>!b.smallMc));
});
test('fragment grouping refuses excluded gap, insufficient peers, wrong numbering and irregular pitch',()=>{
 const p=fragmentProfile(),right=p.components.filter(b=>Number(b.items[0].id.slice(2))>=10);
 assert.throws(()=>prepareComponents({...p,components:right.slice(0,2)},{smallMc:true}),/isolated/);
 assert.throws(()=>prepareComponents({...p,exclusions:[{x:215,y:175,width:8,height:5}]},{smallMc:true}),/isolated/);
 const edit=(id,fn)=>({...p,components:p.components.map(b=>b.items[0].id===id?fn(structuredClone(b)):b)});
 assert.throws(()=>prepareComponents(edit('MC12',b=>{b.items[0].id='MC20';return b;}),{smallMc:true}),/isolated/);
 assert.throws(()=>prepareComponents(edit('MC13',b=>{b.bounds={...b.bounds,y:b.bounds.y+8};b.items[0].bounds={...b.items[0].bounds,y:b.items[0].bounds.y+8};b.items[0].choices.forEach(c=>c.y+=8);return b;}),{smallMc:true}),/isolated/);
 assert.throws(()=>prepareComponents(edit('MC12',b=>{b.bounds={...b.bounds,x:b.bounds.x+8};b.items[0].bounds={...b.items[0].bounds,x:b.items[0].bounds.x+8};b.items[0].choices.forEach(c=>c.x+=8);return b;}),{smallMc:true}),/isolated/);
});
