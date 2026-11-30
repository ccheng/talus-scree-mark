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

import {normalizeGlyph} from '../app/src/psa-nr/semantic-lattice.js';
test('SGI: actual local peer raster supports the matching glyph but not another digit',()=>{
 // Controlled bitmap glyph fixture isolates descriptor and bank admission from
 // bundled OCR error; no reference data are injected into the similarity score.
 const fonts=[
 '01110/10001/10011/10101/11001/10001/01110',
 '00100/01100/00100/00100/00100/00100/01110',
 '01110/10001/00001/00010/00100/01000/11111',
 '11110/00001/00001/01110/00001/00001/11110',
 '00010/00110/01010/10010/11111/00010/00010',
 '11111/10000/10000/11110/00001/00001/11110',
 '01110/10000/10000/11110/10001/10001/01110',
 '11111/00001/00010/00100/01000/01000/01000',
 '01110/10001/10001/01110/10001/10001/01110',
 '01110/10001/10001/01111/00001/00001/01110'
 ].map(s=>s.split('/'));
 const glyph=(d)=>{const p=[];for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(fonts[d][y][x]==='1')for(let j=0;j<2;j++)for(let i=0;i<2;i++)p.push([x*2+i,y*2+j]);return p;};
 const templates=fonts.map((_,d)=>{const p=glyph(d),x=Math.min(...p.map(q=>q[0])),y=Math.min(...p.map(q=>q[1])),w=Math.max(...p.map(q=>q[0]))-x+1,h=Math.max(...p.map(q=>q[1]))-y+1,m=new Uint8Array(w*h);for(const q of p)m[(q[1]-y)*w+q[0]-x]=1;return normalizeGlyph(m,w,h,w/h,24);});
 const classify=(m,w,h,aspect)=>{const v=normalizeGlyph(m,w,h,aspect,24),scores=templates.map(a=>a.reduce((n,x,i)=>n+(x-v[i])**2,0)),d=scores.indexOf(Math.min(...scores));return {digit:d,cnn:d,distance:.2,margin:.5,cnnMargin:1};};
 const width=160,height=400,cells=Array.from({length:40},(_,i)=>({x:20+(i%4)*40,y:20+Math.floor(i/4)*40,digit:Math.floor(i/4),radius:13}));
 const render=(replace={})=>{const pixels=new Uint8Array(width*height).fill(235);for(const [i,c] of cells.entries())for(const [x,y] of glyph(replace[i]??c.digit))pixels[(c.y+y-7)*width+c.x+x-5]=25;return pixels;};
 const peer={pixels:render(),width,height,cells};
 const a=mk([30,31],[26,27]);a.sites=a.sites.map((s,i)=>({...s,center:[cells[i].x,cells[i].y]}));
 const grid={pitch:[40,40]};
 const match=peerGlyphEvidence(render(),width,height,grid,a,classify,[peer]);
 assert.ok(match[30]?.matched&&match[31]?.matched,JSON.stringify(match));
 assert.equal(collectiveDigitReview(a,match).uncertain.length,0);
 const wrong=peerGlyphEvidence(render({30:3}),width,height,grid,a,classify,[peer]);
 assert.equal(wrong[30],undefined);assert.ok(wrong[31]?.matched);
 const mislabeled={...peer,cells:cells.map(c=>({...c,digit:(c.digit+1)%10}))};
 assert.deepEqual(peerGlyphEvidence(render(),width,height,grid,a,classify,[mislabeled]),{});
});
