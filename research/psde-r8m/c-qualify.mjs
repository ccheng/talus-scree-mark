// R8m-C: qualification of shadow alternatives. No production mutation.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {toGrayImage,grayAt} from '../../app/src/omr-image.js';
import {project} from '../../app/src/projective.js';
import {fitRing,ringEvidence,distance} from '../psde-r8l/ring.mjs';
import {nrLattice} from '../psde-r8k/convention.mjs';
// Reuse the exact R8l frame proposal mechanism, isolated from its CLI loop.
const source=new URL('../psde-r8l/recover.mjs',import.meta.url);
const helper=new URL('../psde-r8l/r8m-frame-helper.mjs',import.meta.url);
const src=readFileSync(source,'utf8'),marker="const plans=JSON.parse(readFileSync(process.argv[2]";
assert.equal(src.split(marker).length,2);
writeFileSync(helper,src.split(marker)[0]+'\nexport {frameRetry,frameComplete,known,boundsOf,overlap,conflict};\n');
const {frameRetry,frameComplete,known,boundsOf,overlap,conflict}=await import(helper.href);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const pages=read(process.argv[2]),dir=resolve(process.argv[3]),res=read(resolve(dir,'residual-reconstructed.json')),plans=read(resolve(dir,'control-plan.json')),b2=read(resolve(dir,'r8m-b2-evidence.json'));
assert.equal(res.length,41);
const output=[];
for(const r of res){
 const p=pages.find(q=>q.family===r.family),plan=plans.find(q=>q.family===r.family),snapshot=JSON.stringify(r);
 const im={width:p.sourceWidth,height:p.sourceHeight,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve('tests/acceptance/m4/fixtures',p.sourceFile)],{maxBuffer:32*1024*1024}))};
 const gray=toGrayImage(im),sample=(x,y)=>{const z=project(p.matrix,x,y);return z?grayAt(gray,z.x,z.y):NaN;};
 const candidates=b2.filter(q=>q.family===r.family&&!q.baselineMapped&&q.candidate);
 const rows=[];
 for(const q of b2.filter(q=>q.family===r.family)){
  const old=r.groups[q.index],others=r.groups.filter((_,i)=>i!==q.index);
  let weak=[],strict=null,shadow=null,alternative=null,reason='no-new-alternative';
  if(!q.baselineMapped&&!q.candidate){
   const l=nrLattice(old.points);
   // Record all failed sites, including raw-ring proximity and measured
   // contrast; never lower thresholds or manufacture a missing printed ring.
   if(l)for(const t of q.recovery?.trials??[]){
    for(const [i,e] of l.expected.entries()){
     if(['measured-fit','measured-seed'].includes(t.statuses[i]))continue;
     const seed=[e.point[0],e.point[1]+t.offset*l.py,e.point[2]],fit=fitRing(sample,seed,seed,{missing:true});
     const nearest=plan.wholeRing.map(o=>({x:o.x,y:o.y,radius:o.radius,label:o.label,d:distance(seed,[o.x,o.y])})).sort((a,b)=>a.d-b.d)[0]??null;
     weak.push({offset:t.offset,index:i,column:e.column,symbol:e.symbol,seed,status:fit.status,original:ringEvidence(sample,seed),best:fit.best??null,nearest});
    }
   }
   reason='incomplete-physical-evidence';
  }
  if(!q.baselineMapped&&q.candidate){
   let g=structuredClone(q.candidate);
   assert(known(g));
   // Check against immutable baseline and every other proposed alternative.
   if(others.some(o=>conflict(g,o))||candidates.some(o=>o.index!==q.index&&conflict(g,o.candidate)))reason='competing-shadow-geometry';
   else{
    // Reuse R8l proposal unchanged. Strict arm keeps every lock; diagnostic
    // arm excludes only locks intersecting this group's original footprint
    // from frame geometry checking, never from semantic review or persistence.
    strict=frameRetry(g,gray,p.matrix,others,r.locks);
    const local=r.locks.filter(l=>overlap(l,boundsOf(old.points)));
    const otherLocks=r.locks.filter(l=>!local.includes(l));
    shadow=frameRetry(g,gray,p.matrix,others,otherLocks);
    if(strict.candidate)g=strict.candidate;
    else if(shadow.candidate)g=shadow.candidate;
    alternative=g;reason='provisional-mapping';
   }
  }
  rows.push({index:q.index,locked:q.locked,baselineMapped:q.baselineMapped,alternative,reason,weak,strictFrame:strict?.reason??null,shadowFrame:shadow?.reason??null,frameComplete:alternative?frameComplete(alternative):false,manualSemanticReviewRequired:q.locked,teacherSelectionRequired:true,automaticAcceptance:false});
 }
 // Frame proposals must not overlap any other shadow alternative.
 for(const a of rows.filter(x=>x.alternative)){
  const b=a.alternative;
  const bad=b.frames?.some(f=>f&&rows.some(o=>o.index!==a.index&&o.alternative&&(o.alternative.frames?.some(h=>h&&overlap(f,h))||o.alternative.points.some(([x,y,r])=>Math.hypot(x-Math.max(f.x,Math.min(x,f.x+f.width)),y-Math.max(f.y,Math.min(y,f.y+f.height)))<=r))));
  if(bad){a.alternative={...b,frames:[]};a.frameComplete=false;a.shadowFrame='competing-shadow-frame';}
 }
 assert.equal(JSON.stringify(r),snapshot);
 output.push({family:r.family,split:r.split,groups:r.groups,locks:r.locks,rows,baselineUnchanged:true,automaticAcceptance:false});
}
writeFileSync(resolve(dir,'r8m-c-candidates.json'),JSON.stringify(output));
console.log('R8M_C_CANDIDATES '+JSON.stringify({pages:output.length,alternatives:output.flatMap(r=>r.rows).filter(r=>r.alternative).length,completeFrames:output.flatMap(r=>r.rows).filter(r=>r.frameComplete).length}));
