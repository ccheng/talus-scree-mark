// Diagnostic replay, NOT a product classifier. No model invocation or training.
// Identical ring detections; compare unrestricted crop with VLM-filtered ROI subsets.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {ellipseCandidates} from '../../app/src/psa-nr/pixels.js';
const folder=resolve(process.argv[2]),cases=JSON.parse(readFileSync(resolve(folder,'cases.json')));
const replay=JSON.parse(readFileSync(new URL('./hybrid-florence-frozen.json',import.meta.url)));
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0;};
const area=a=>Math.max(0,a[2]-a[0])*Math.max(0,a[3]-a[1]);
const iou=(a,b)=>{const i=area([Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]);return i/Math.max(1,area(a)+area(b)-i);};
function bounds(p){return [Math.min(...p.map(v=>v.x-v.r)),Math.min(...p.map(v=>v.y-v.r)),Math.max(...p.map(v=>v.x+v.r)),Math.max(...p.map(v=>v.y+v.r))];}
function cluster(vals,tol){
 const out=[];for(const v of [...vals].sort((a,b)=>a-b)){let q=out.at(-1);if(!q||Math.abs(v-med(q))>tol){q=[];out.push(q);}q.push(v);}
 return out.map(med);
}
function gridAxis(vals,n,r){
 const axes=cluster(vals,.7*r),pitchMin=2.0*r,pitchMax=8*r,proposals=[];
 for(let a=0;a<axes.length;a++)for(let b=a+1;b<axes.length;b++)for(let gap=1;gap<=Math.min(n-1,3);gap++){
  const pitch=(axes[b]-axes[a])/gap;if(pitch<pitchMin||pitch>pitchMax)continue;
  for(let offset=0;offset<=n-gap-1;offset++){
   const origin=axes[a]-offset*pitch,sites=Array.from({length:n},(_,i)=>origin+i*pitch);
   const supported=sites.filter(x=>axes.some(y=>Math.abs(x-y)<=.85*r)).length;
   if(supported>=Math.ceil(.8*n))proposals.push({sites,pitch,supported});
  }
 }
 proposals.sort((a,b)=>b.supported-a.supported);
 const out=[];for(const p of proposals){if(!out.some(q=>Math.abs(q.sites[0]-p.sites[0])<r&&Math.abs(q.pitch-p.pitch)<r/n))out.push(p);if(out.length>=20)break;}
 return out;
}
function fit(points){
 if(points.length<4)return null;
 const r=med(points.map(p=>p.r));if(r<=0)return null;
 // Geometry-only deskew: nearest plausible horizontally/vertically adjacent pairs.
 const hs=[],vs=[];
 for(const a of points)for(const b of points){const dx=b.x-a.x,dy=b.y-a.y;if(dx>=2*r&&dx<=7*r&&Math.abs(dy)<.22*dx)hs.push(dy/dx);if(dy>=2*r&&dy<=7*r&&Math.abs(dx)<.22*dy)vs.push(dx/dy);}
 const h=med(hs),v=med(vs),p=points.map(q=>({...q,u:q.x-v*q.y,w:q.y-h*q.x}));
 const candidates=[];
 // NR: a 4-by-10 lattice (at least 32 observed, at least 3 sites in each of 8 rows).
 // Extra decimal row and writing boxes are not required in this diagnostic.
 if(p.length>=32){
  for(const x of gridAxis(p.map(q=>q.u),4,r))for(const y of gridAxis(p.map(q=>q.w),10,r)){
   const used=new Set(),rowCounts=[];
   for(const yy of y.sites){let count=0;for(const xx of x.sites){
    let best=-1,d=.95*r;
    for(let k=0;k<p.length;k++){if(used.has(k))continue;const dd=Math.hypot(p[k].u-xx,p[k].w-yy);if(dd<d){best=k;d=dd;}}
    if(best>=0){used.add(best);count++;}
   }rowCounts.push(count);}
   if(used.size>=32&&rowCounts.filter(c=>c>=3).length>=8){
    const q=[...used].map(k=>p[k]);candidates.push({kind:'NR',box:bounds(q),support:q.length,quality:q.length/40});
   }
  }
 }
 if(candidates.length)return candidates.sort((a,b)=>b.quality-a.quality)[0];
 // MC: one regularly spaced 4- or 5-site row. Refuse multiple supported rows.
 const rows=cluster(p.map(q=>q.w),.8*r).map(w=>p.filter(q=>Math.abs(q.w-w)<=.85*r));
 const good=[];
 for(const row of rows){if(row.length<4||row.length>7)continue;for(const n of [5,4]){
  for(const ax of gridAxis(row.map(q=>q.u),n,r)){
   if(ax.supported!==n)continue;
   const used=new Set();
   for(const x of ax.sites){const near=row.map((p,i)=>({i,d:Math.abs(p.u-x)})).filter(t=>!used.has(t.i)&&t.d<.75*r).sort((a,b)=>a.d-b.d)[0];if(near)used.add(near.i);}
   if(used.size===n){const q=[...used].map(i=>row[i]);good.push({kind:'MC',box:bounds(q),support:n,quality:1,row:med(q.map(t=>t.w))});}
  }
 }}
 if(cluster(good.map(q=>q.row),1.5*r).length!==1)return null;
 return good.sort((a,b)=>b.support-a.support)[0]??null;
}
function evalOne(p,c){
 if(!p)return {proposal:null,correct:c.expected.length===0,matched:0,falseProposal:0};
 const q=Math.max(0,...c.expected.filter(t=>t.kind===p.kind).map(t=>iou(t.box,p.box)));
 return {proposal:p,correct:c.expected.length===1&&q>=.5,matched:q>=.5?1:0,falseProposal:q>=.5?0:1,bestIoU:q};
}
const results=[];
for(const c of cases){
 const f=replay.rows.find(x=>x.id===c.id);if(!f)throw Error('Replay fixture mismatch '+c.id);
 const pixels=new Uint8Array(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("L").tobytes())',resolve(folder,c.file)],{maxBuffer:8*1024*1024}));
 // Fixed broad bounds for the specific pixel scales in the frozen corpus.
 // Do not set radius limits from ground-truth or from VLM class.
 let points=ellipseCandidates(pixels,c.width,c.height,false,1550).map(([x,y,rx,ry])=>({x,y,r:(rx+ry)/2,round:Math.min(rx,ry)/Math.max(rx,ry)})).filter(p=>p.r>=3&&p.r<=20&&p.round>=.67);
 const baseline=fit(points);
 // Treat Florence's MC/NR outputs as untyped, remove almost-identical ROIs.
 const rois=[];for(const p of f.regions.filter(q=>q.kind!=='untyped')){
  if(area(p.box)<=0||rois.some(q=>iou(q,p.box)>=.85))continue;rois.push(p.box);
 }
 const proposals=rois.map(box=>fit(points.filter(p=>p.x>=box[0]-.5*p.r&&p.x<=box[2]+.5*p.r&&p.y>=box[1]-.5*p.r&&p.y<=box[3]+.5*p.r))).filter(Boolean);
 const unique=[];for(const p of proposals.sort((a,b)=>b.support-a.support||b.quality-a.quality)){if(!unique.some(q=>q.kind===p.kind&&iou(q.box,p.box)>=.7))unique.push(p);}
 // Abstain on competing distinct structures. Baseline cannot be overwritten.
 const guided=unique.length===1?unique[0]:null;
 const hybrid=baseline??guided;
 const row={id:c.id,arm:c.arm,expected:c.expected.length,partial:c.partial,ringCandidates:points.length,roiCount:rois.length,uniqueGuided:unique.length,baseline:evalOne(baseline,c),guided:evalOne(guided,c),hybrid:evalOne(hybrid,c),nativePrior:c.native?.kind??null};
 results.push(row);console.log('R7_HYBRID_CASE '+JSON.stringify(row));
}
const totals=Object.fromEntries(['baseline','guided','hybrid'].map(k=>[k,{matched:results.reduce((s,r)=>s+r[k].matched,0),falseProposals:results.reduce((s,r)=>s+r[k].falseProposal,0),correct:results.filter(r=>r[k].correct).length}]));
const summary={scope:'Retrospective diagnostic on frozen 12 crops, not independent validation; geometric verifier designed after inspecting prior results',total:results.length,expected:results.reduce((s,r)=>s+r.expected,0),totals,results};
console.log('R7_HYBRID_TOTAL '+JSON.stringify(totals));writeFileSync(process.argv[3],JSON.stringify(summary,null,2));
