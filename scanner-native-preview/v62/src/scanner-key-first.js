import {scannerPageFit,corroborateScannerMc} from './scanner-marked-consensus.js';
import {applyAffine} from './scanner-grid-fit.js';
const near=(p,q,t=1.5)=>Math.hypot(p.x-q.x,p.y-q.y)<=t;
const same=(r,q)=>r.points.length===q.points.length&&r.points.every((p,j)=>near(p,q.points[j]));
const usable=r=>!r.conflict&&r.header&&r.number&&r.observed>=r.points.length-1;
// The key supplies labels and search windows only. Every accepted center
// must have independent physical support in at least two student rasters.
export function guideStudents(key,samples,page,grids){
 const stats={keyRows:key.length};
 const stop=reason=>({reason,stats});
 const anchors=[];
 for(const r of key.filter(usable)){
  const prior=anchors.find(a=>a.number===r.number);
  if(prior&&!same(prior,r))return stop('competing-key');
  if(!prior)anchors.push(r);
 }
 anchors.sort((a,b)=>a.number-b.number);
 stats.anchors=anchors.length;
 if(anchors.length<4||anchors.some((a,i)=>a.number!==i+1))return stop('incomplete-key');
 const students=samples.map(s=>({...s,rows:s.rows.filter(usable)}));
 const fits=students.map(s=>scannerPageFit(anchors,s.rows,page)).filter(f=>f&&f.heldOutRms<=.85);
 stats.fits=fits.length;
 if(fits.length<2)return stop('pose-support');
 const mapped=anchors.map(r=>({...r,points:r.points.map(p=>applyAffine(fits[0].matrix,p))}));
 if(fits.some(f=>anchors.some((a,i)=>a.points.some((p,j)=>!near(applyAffine(f.matrix,p),mapped[i].points[j])))))return stop('pose-conflict');
 const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;
 const clean=[];
 for(const s of samples){
  const rows=[];
  for(const r of s.rows){
   if(r.conflict||r.observed<r.points.length-1)continue;
   const hits=mapped.filter(m=>same(m,r));
   if(hits.length>1)return stop('competing-row');
   if(!hits.length){
    const touches=grids.some(g=>r.points.some(p=>inside(p,g.bounds)));
    if(r.header||!touches&&r.number)return stop('extra-row');
    continue;
   }
   const m=hits[0];
   if(r.number&&r.number!==m.number)return stop('label-conflict');
   if(rows.some(q=>same(q,r)))return stop('duplicate-row');
   rows.push(r);
  }
  for(const m of mapped){
   if(rows.some(r=>same(r,m)))continue;
   const points=m.points.map(p=>(s.rings??[]).filter(q=>near(p,q)));
   if(points.every(a=>a.length===1))rows.push({points:points.map(a=>a[0]),number:null,observed:points.length,header:false});
  }
  clean.push({...s,rows});
 }
 const result=corroborateScannerMc(clean,page,grids);
 stats.guidedRows=result.stats.finalAccepted??result.stats.accepted;
 if(result.status!=='corroborated')return stop(result.reason);
 const items=result.blocks.flatMap(b=>b.items);
 if(items.length!==mapped.length||items.some((i,j)=>!same({points:i.choices},mapped[j])))return stop('coverage');
 return {result,stats,reason:'verified'};
}
