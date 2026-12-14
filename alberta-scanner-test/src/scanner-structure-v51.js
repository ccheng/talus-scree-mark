// Portrait discovery only. Work in the original reference frame, before
// any question numbering, review decisions or ink measurements.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;
const count=(s,k)=>{s[k]=(s[k]??0)+1;};

// A second model is only available for fully witnessed grids. Predict
// each digit independently from its two vertical neighbours, extrapolating
// at the ends. Test lateral spacing and row straightness separately.
// This permits smooth scan curvature without accepting isolated row jumps.
export function localLattice(block,seen,stats){
 const slots=block.items[0].slots;
 if(!slots.every(s=>s.choices.every(c=>seen.has(c))))return false;
 const cols=slots.map(s=>s.choices.filter(c=>c.symbol!=='.'));
 const steps=cols.flatMap(col=>col.slice(1).map((p,i)=>p.y-col[i].y));
 const dy=median(steps);
 const dx=median(cols.slice(1).flatMap((col,j)=>col.map((p,i)=>p.x-cols[j][i].x)));
 if(!(dy>0&&dx>0))return false;
 let squared=0;
 for(const [j,col] of cols.entries()){
  for(const [i,p] of col.entries()){
   const a=col[i===0?1:i===9?8:i-1],b=col[i===0?2:i===9?7:i+1];
   const edge=i===0||i===9;
   const predicted=edge?{x:2*a.x-b.x,y:2*a.y-b.y}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   const err=dist(predicted,p)/(edge?2:1);
   if(err>Math.min(.145*dy,.48*p.radius)){count(stats,'rowJump');return false;}
   squared+=err*err;
   if(i&&(Math.abs(p.y-a.y-dy)>.16*dy||Math.abs(p.x-a.x)>.16*dy)){
    count(stats,'columnPitch');return false;
   }
   if(j){
    const left=cols[j-1][i];
    if(Math.abs(p.x-left.x-dx)>.15*dx||Math.abs(p.y-left.y)>.16*dy){
     count(stats,'rowPitch');return false;
    }
   }
  }
  if(j===1||j===2){
   const dot=slots[j].choices[0];
   if(Math.abs(dot.x-col[0].x)>.17*dx||Math.abs(col[0].y-dot.y-dy)>.32*dy){
    count(stats,'decimalOffset');return false;
   }
  }
 }
 if(Math.sqrt(squared/40)>.085*dy){count(stats,'localResidual');return false;}
 count(stats,'localFits');return true;
}

// Header-backed rows that recur on independent sheets and form consecutive
// runs establish the MC columns. Never assume a particular question count.
const compatible=(r,q)=>r.points.length===q.points.length&&r.points.every((p,i)=>dist(p,q.points[i])<=1.5);
const lane=(r,q)=>r.points.length===q.points.length&&r.points.every((p,i)=>Math.abs(p.x-q.points[i].x)<=2);
export function separateStructures(samples,qualified,stats){
 const grids=qualified.map(b=>b.items[0].slots.flatMap(s=>s.choices));
 const anchors=[];
 for(const s of samples)for(const r of s.rows){
  if(!r.header||!r.number||r.conflict||r.observed<r.points.length-1||
    qualified.some(b=>r.points.some(p=>inside(p,b.bounds))))continue;
  let a=anchors.find(a=>a.r.number===r.number&&compatible(a.r,r));
  if(!a){a={r,pages:new Set()};anchors.push(a);}
  a.pages.add(s.index);
 }
 const stable=anchors.filter(a=>a.pages.size>=3).map(a=>a.r);
 const runs=stable.filter(r=>stable.some(q=>lane(r,q)&&Math.abs(r.number-q.number)===1&&
  (r.points[0].y-q.points[0].y)*(r.number-q.number)>0));
 stats.headerClusters=stable.length;stats.sequenceRows=runs.length;
 return samples.map(s=>({...s,rows:s.rows.filter(r=>{
  if(r.conflict||r.observed<r.points.length-1)return true;
  const partial=qualified.some(b=>r.points.some(p=>inside(p,b.bounds))&&!r.points.every(p=>inside(p,b.bounds)));
  if(partial)count(stats,'partialCandidates');
  const anchored=r.header||runs.some(q=>lane(q,r));
  if(!anchored){
   // Count only actual circles assigned to distinct sites on a single
   // digit row. Bounds intersection alone is never a reason to discard.
   for(const grid of grids){
    const matched=new Set();
    for(const p of r.points){
     if(!(p.radius>0))continue;
     const hits=grid.filter(c=>dist(p,c)<=Math.min(2,c.radius*.60));
     if(hits.length===1)matched.add(hits[0]);
    }
    if(matched.size>=2&&new Set([...matched].map(c=>c.symbol)).size===1){
     count(stats,'nrAliases');return false;
    }
   }
   // Suppress shifted windows on a confirmed MC line only when the
   // alternative contributes no independently observed circle.
   if(runs.some(q=>q.number===r.number&&!compatible(q,r)&&
     r.points.filter(p=>p.radius>0).every(p=>q.points.some(c=>dist(p,c)<=1.5)))){
    count(stats,'mcAliases');return false;
   }
  }
  if(partial)count(stats,'unresolvedOverlap');
  return true;
 })}));
}
