import test from 'node:test';
import assert from 'node:assert/strict';
import {collectiveDigitReview,peerGlyphEvidence} from '../app/src/psa-nr/semantic-corrective.js';
import {refinePartialRow} from '../app/src/psa-mc/structure.js';
const mk=(weak=[],missing=[],conflict=[])=>({status:conflict.length?'contradictory':'review',contradictions:conflict,uncertain:weak,sites:Array.from({length:40},(_,i)=>({index:i,row:Math.floor(i/4),expected:Math.floor(i/4),column:i%4,state:conflict.includes(i)?'contradictory':weak.includes(i)?'uncertain':missing.includes(i)?'missing':'supported'}))});
test('SGI: 39 direct NR observations need zero extra digit interventions; contradiction still needs review',()=>{
 const a=mk([31]),q=collectiveDigitReview(a);
 assert.deepEqual(q.uncertain,[]);assert.equal(q.sites[31].identityInferred,true);assert.equal(q.sites[31].collectiveEvidence,'row-consensus');
 assert.equal(a.sites[31].state,'uncertain');assert.equal(q.sites.filter(s=>s.state==='supported').length,39);
 const conflict=mk([31],[],[30]);assert.equal(collectiveDigitReview(conflict),conflict);
});
test('SGI: column uniqueness resolves two uncertain same-row digits without circular evidence',()=>{
 const q=collectiveDigitReview(mk([30,31]));
 assert.deepEqual(q.uncertain,[]);assert.equal(q.sites[30].collectiveEvidence,'column-completion');assert.equal(q.sites[31].collectiveEvidence,'column-completion');
 const weak=mk([30,31],[26,27]);assert.deepEqual(collectiveDigitReview(weak).uncertain,[30,31]);
});
test('SGI: cross-grid match can corroborate ambiguity, but cannot clear conflicting or weakly supported grids',()=>{
 const a=mk([30,31],[26,27]),e={30:{matched:true,expectedDistance:.08,rivalDistance:.24,referenceCount:3}};
 const q=collectiveDigitReview(a,e);assert.equal(q.sites[30].collectiveEvidence,'cross-grid-glyph');assert.deepEqual(q.uncertain,[31]);
 const conflict=mk([30],[],[31]);assert.equal(collectiveDigitReview(conflict,e),conflict);
 const noReference=peerGlyphEvidence(new Uint8Array(100),10,10,{pitch:[10,10]},a,()=>null,[]);assert.deepEqual(noReference,{});
});
test('SGI: four-choice row recovers only the missing site; observed geometry and identity are preserved',()=>{
 const row={number:1,points:[[10,11],[30,12],[50,13],[69,15]],observed:[true,true,true,false],decision:'review'};
 const observed=row.points.slice(0,3).map(p=>[...p,4]);
 const a=refinePartialRow(row,observed);assert.deepEqual(a.points[3],[70,14]);assert.deepEqual(a.points.slice(0,3),row.points.slice(0,3));assert.equal(a.number,1);assert.equal(a.observed[3],false);
 const b=refinePartialRow(row,[...observed,[70.5,14.2,4]]);assert.deepEqual(b.points[3],[70.5,14.2]);assert.equal(b.observed[3],true);
 assert.equal(refinePartialRow(row,[...observed,[70,14,4],[71,14,4]]),row);
 assert.equal(refinePartialRow({...row,arbitration:'unresolved'},observed).structuredRecovery,undefined);
});
