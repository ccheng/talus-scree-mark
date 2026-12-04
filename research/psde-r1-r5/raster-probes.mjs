// Reuse frozen CP28 photographic-style synthetic fixtures. No private photos.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {toGrayImage,grayAt} from '../../app/src/omr-image.js';
import {project} from '../../app/src/projective.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {refineRingSet} from '../../app/src/nr-metrology.js';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {fitJoint} from './joint-ring-fit.mjs';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const folder=resolve('tests/acceptance/m4/fixtures');
const fixtures=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'),'utf8')).filter(f=>/^fresh-[123]$/.test(f.family));
assert.equal(fixtures.length,3);
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function image(f){
 const data=execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024});
 return toGrayImage({width:f.width,height:f.height,pixels:new Uint8ClampedArray(data)});
}
const errors=(q,t)=>({center:dist(q,t),radius:Math.abs(q.radius-t.radius),relativeRadius:Math.abs(q.radius-t.radius)/t.radius});
const configs=[{name:'control',offset:0,ratio:1,provenance:'observed'},{name:'observed-misfit',offset:.32,ratio:.62,provenance:'observed'},{name:'inferred-misfit',offset:.32,ratio:.62,provenance:'inferred'},{name:'beyond-cap',offset:.46,ratio:.57,provenance:'inferred'}];
const ring=[],frames=[];
function robustFrames(gray,components,matrix){
 const proxy=structuredClone(components);
 const unsupported=[];
 for(const b of proxy.filter(b=>b.kind==='nr'))for(const item of b.items){
  const projected=item.slots.map(s=>({x:med(s.choices.map(c=>c.x)),s}));
  if(projected.some(({x,s})=>s.choices.filter(c=>Math.abs(c.x-x)<=1.1).length<Math.ceil(.8*s.choices.length))){unsupported.push(item.id);continue;}
  for(const {x,s} of projected)for(const c of s.choices)c.x=x;
 }
 const registration={status:'registered',pageToSource:matrix};
 const found=proposeHandwritingBoxes(gray,{page,components:proxy},registration,{extendedFrame:true});
 let boxes={};const statuses=[];
 for(const i of found.items){
  if(unsupported.includes(i.id)||i.status!=='proposed'){statuses.push({id:i.id,status:'unavailable',reason:unsupported.includes(i.id)?'insufficient-axis-support':i.reason});continue;}
  const raw=Object.fromEntries(i.boxes.map(b=>[b.id,{x:b.x+.35,y:b.y+.35,width:b.width-.7,height:b.height-.7}]));
  try{boxes=validatedWritingBoxes({...boxes,...raw},page,components);statuses.push({id:i.id,status:'review-only'});}catch(e){statuses.push({id:i.id,status:'unavailable',reason:e.message});}
 }
 return {statuses,boxes};
}
function frameCase(family,label,gray,components,matrix){
 const baseline=proposeHandwritingBoxes(gray,{page,components},{status:'registered',pageToSource:matrix},{extendedFrame:true});
 const candidate=robustFrames(gray,components,matrix);
 frames.push({family,label,baseline:baseline.items.map(i=>({id:i.id,status:i.status,reason:i.reason})),candidate});
}
for(const fixture of fixtures){
 const gray=image(fixture.blank),matrix=pageTransform(page,fixture.blank.corners);
 assert(matrix);
 const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN};
 for(const b of fixture.components.filter(b=>b.kind==='nr'))for(const item of b.items){
  const original=item.slots.flatMap((s,column)=>s.choices.map(c=>({...c,column})));
  assert.equal(original.length,42);
  for(const config of configs){
   const seeds=original.map(c=>{
    if(c.symbol!=='1')return {...c,provenance:'observed'};
    const peer=item.slots[c.column].choices.filter(q=>/^[2-9]$/.test(q.symbol));
    const pitch=med(peer.slice(1).map((q,i)=>dist(q,peer[i])));
    return {...c,x:c.x+config.offset*pitch*(c.column%2?-1:1),radius:c.radius*config.ratio,provenance:config.provenance};
   });
   const old=refineRingSet(sample,seeds,item.bounds,c=>c.provenance==='inferred');
   for(const [i,t] of original.entries())if(t.symbol==='1'){
    // No oracle glyph channel: isolate measured ring + peer geometry first.
    const q=fitJoint(sample,seeds[i],seeds,item.bounds);
    ring.push({family:fixture.family,item:item.id,column:t.column,config:config.name,seed:errors(seeds[i],t),baseline:errors(old[i],t),candidate:q.status==='review'?errors(q,t):null,proposal:q});
   }
  }
 }
 const baselineComponents=fixture.components;
 frameCase(fixture.family,'truth-grid',gray,baselineComponents,matrix);
 for(const shift of [2,4,7]){
  const perturbed=structuredClone(baselineComponents);
  for(const b of perturbed.filter(b=>b.kind==='nr'))for(const i of b.items)for(const s of i.slots){const c=s.choices.find(c=>c.symbol==='1');c.x+=shift;}
  frameCase(fixture.family,'digit1-x+'+shift,gray,perturbed,matrix);
 }
 const missing=fixture.cases.find(c=>c.name==='missing-header');
 if(missing)frameCase(fixture.family,'missing-header',image(missing),baselineComponents,pageTransform(page,missing.corners));
}
const stats=xs=>({n:xs.length,mean:xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null,p95:xs.length?[...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*.95)-1]:null,max:xs.length?Math.max(...xs):null});
const summaries=configs.map(c=>{
 const rows=ring.filter(r=>r.config===c.name),admitted=rows.filter(r=>r.candidate);
 return {config:c.name,n:rows.length,proposed:admitted.length,
  baselineCenter:stats(rows.map(r=>r.baseline.center)),baselineRadius:stats(rows.map(r=>r.baseline.radius)),
  candidateCenter:stats(admitted.map(r=>r.candidate.center)),candidateRadius:stats(admitted.map(r=>r.candidate.radius)),
  matchedBaselineCenter:stats(admitted.map(r=>r.baseline.center)),
  worseCenter:admitted.filter(r=>r.candidate.center>r.baseline.center+.5).length,
  accurateBaseline:rows.filter(r=>r.baseline.center<=1.2&&r.baseline.relativeRadius<=.30).length,
  accurateCandidate:admitted.filter(r=>r.candidate.center<=1.2&&r.candidate.relativeRadius<=.30).length};
});
const frameSummary=frames.map(f=>({family:f.family,label:f.label,baseline:f.baseline.filter(i=>i.status==='proposed').length,candidate:f.candidate.statuses.filter(i=>i.status==='review-only').length,missingHeaderNR1:f.label==='missing-header'?f.candidate.statuses.find(i=>i.id==='NR1'):undefined}));
const report={scope:'Frozen synthetic photographic fixtures, truth pose and oracle neighboring sites. Not independent real-photo qualification.',ring,summaries,frames,frameSummary};
writeFileSync(process.argv[2]??'raster-probes.json',JSON.stringify(report,null,2));
console.log('R1_R2_RASTER '+JSON.stringify(summaries));
console.log('R3_RASTER '+JSON.stringify(frameSummary));
assert(frameSummary.filter(f=>f.label==='missing-header').every(f=>f.missingHeaderNR1?.status==='unavailable'),'Missing writing frame admitted');
