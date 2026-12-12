import {toGrayImage,grayAt} from './omr-image.js';
import {pageTransform} from './markerless-registration.js';
import {project} from './projective.js';
import {applyAffine} from './scanner-grid-fit.js';
const angles=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:NaN;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Search for a measured circular outer edge in a small neighbourhood.
// Both solid marks and empty rings have an outer dark-to-light edge.
export function findLocalRing(sample,expected,radius){
 if(!Number.isFinite(radius)||radius<1.3||radius>10||![expected.x,expected.y].every(Number.isFinite))return null;
 const step=Math.min(.35,radius*.11),limit=Math.min(1.2,radius*.42),offsets=[0];
 for(let d=step;d<=limit+.00001;d+=step)offsets.push(-d,d);
 const candidates=[];
 for(const dx of offsets)for(const dy of offsets){
  if(Math.hypot(dx,dy)>limit)continue;
  const x=expected.x+dx,y=expected.y+dy,edges=[],quadrants=[0,0,0,0];let contrast=0;
  for(const [i,[u,v]] of angles.entries()){
   const read=k=>sample(x+k*radius*u,y+k*radius*v);
   if(!(read(1.65)>=175))continue;
   let best=null;
   for(let k=.7;k<=1.3501;k+=.05){
    const inner=read(k-.07),outer=read(k+.07),gap=outer-inner;
    if(Number.isFinite(gap)&&inner<=150&&outer>=175&&gap>=65&&(!best||gap>best.gap||gap===best.gap&&k>best.k))best={k,gap};
   }
   if(best){edges.push(best.k);contrast+=Math.min(200,best.gap)/200;quadrants[Math.floor(i/6)]++;}
  }
  if(edges.length<20||quadrants.some(n=>n<4))continue;
  const r=median(edges),rms=Math.sqrt(edges.reduce((sum,k)=>sum+(k-r)**2,0)/edges.length);
  if(r<.8||r>1.3||rms>.12)continue;
  candidates.push({x,y,radius:r*radius,score:contrast/24-3*rms-.02*Math.hypot(dx,dy)/limit});
 }
 candidates.sort((a,b)=>b.score-a.score);
 const best=candidates[0];
 if(!best||candidates.some(q=>dist(q,best)>.8&&q.score>=best.score-.045))return null;
 return {x:best.x,y:best.y,radius:best.radius};
}
export async function searchUnresolvedScannerRings(pdf,aligned,consensus,signal,diagnostics){
 const targets=[];
 for(const c of consensus.pending??[]){
  const points=c.seed.points,pitch=median(points.slice(1).map((p,j)=>p.x-points[j].x));
  const nearby=consensus.items.filter(i=>i.choices.length===points.length&&i.choices.every((p,j)=>Math.abs(p.x-points[j].x)<Math.min(1.8,.15*pitch)));
  const radius=median(nearby.flatMap(i=>i.choices.map(p=>p.radius)));
  if(!Number.isFinite(radius))continue;
  for(const p of points){
   if(aligned.filter(s=>s.rings?.some(q=>dist(p,q)<=1.5&&Math.abs(q.radius-radius)<=.3*radius)).length>=2)continue;
   targets.push({point:p,radius});
  }
 }
 const stats={sites:targets.length,pages:0,measured:0};
 if(!targets.length||targets.length>24){diagnostics?.targetSearch(stats);return aligned;}
 const result=[];
 for(const s of aligned){
  signal.throwIfAborted();const image=await pdf.render(s.index),gray=toGrayImage(image),pose=pageTransform(image.pdfPage,image.pdfCorners);
  if(!pose){result.push(s);continue;}
  stats.pages++;
  const rings=[...(s.rings??[])];
  const sample=(x,y)=>{const p=applyAffine(s.matrix,{x,y}),q=project(pose,p.x,p.y);return q?grayAt(gray,q.x,q.y):NaN;};
  for(const t of targets){
   if(rings.some(q=>dist(t.point,q)<=1.5&&Math.abs(q.radius-t.radius)<=.3*t.radius))continue;
   const ring=findLocalRing(sample,t.point,t.radius);
   if(ring&&!consensus.items.some(i=>i.choices.some(p=>dist(p,ring)<p.radius))){rings.push(ring);stats.measured++;}
  }
  result.push({...s,rings});
 }
 diagnostics?.targetSearch(stats);return result;
}
