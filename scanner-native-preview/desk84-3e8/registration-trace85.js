// V84.3e.7: pinned V83.19f fit/recovery, with a reference-aware surplus
// veto. This is the single authoritative path for qualified template layouts.
// Fit sites and expected reference sites are deliberately separate. Every
// initialization transforms both in the same frame; only fit sites fit the pose.
// The shared V73 scanner and older workflows remain untouched.
import {rowCandidates,allSites} from '../v73/src/scanner-collective.js'
import {applyAffine,fitGridAffine} from '../v73/src/scanner-grid-fit.js'
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const groups=l=>[...l.mc,...l.nr]
function nearest(points,p,t){let best=null;for(const q of points){if(Math.abs(q.x-p.x)>t||Math.abs(q.y-p.y)>t)continue;const d=dist(p,q);if(d<t){best=q;t=d}}return best}
function transform(layout,f){return {mc:layout.mc.map(r=>r.map(f)),nr:layout.nr.map(r=>r.map(f))}}
export function tracedRegister(layout,points,trace={},reference){
 const reject=gate=>{trace.gate=gate;return null}
 if(!layout||!points.length)return reject('no landmarks');
 const rows=groups(layout),sites=rows.flat(),pairs=[],used=new Set();
 let sparse=0;
 if(!sites.length)return reject('no sites');
 const r=med(sites.map(p=>p.radius));
 for(const [i,row] of rows.entries()){
  let count=0;
  for(const p of row){
   const q=nearest(points,p,1.32*r);
   if(!q||used.has(q)||Math.abs(q.radius-p.radius)>.42*p.radius)continue;
   used.add(q);count++;
   pairs.push({row:String(i),from:p,to:q});
  }
  if(count<row.length*.55&&(row.length>5||++sparse>1)){trace.row=i+1;trace.support=count;trace.selected=row.length;return reject('initial row support');}
 }
 trace.pairs=pairs.length;trace.selected=sites.length;if(pairs.length<.87*sites.length)return reject('initial overall support');
 const fit=fitGridAffine(pairs,{tolerance:.43*r});
 trace.fitStatus=fit.status;
 if(fit.status!=='fit')return reject('affine fit '+fit.status);
 trace.matrix=fit.matrix.slice();trace.rms=fit.heldOut.rms;trace.inliers=fit.inliers;
 if(fit.heldOut.rms>.29*r)return reject('held residual');
 if(fit.inliers<.93*pairs.length)return reject('affine inlier support');
 const m=fit.matrix;
 if(Math.abs(m[0]-1)>.025||Math.abs(m[4]-1)>.025||Math.abs(m[1])>.025||Math.abs(m[3])>.025)return reject('affine bounds');
 // Only unexplained rows may constitute positive evidence of a different
 // form. Use the complete paired reference, including non-fit/name sites.
 // The existing row, radius, and pair gates are unchanged. The optional
 // selected-only default exists for isolated historical fitter tests.
 const expected=reference??sites;
 const candidates=rowCandidates(points);
 // An unmatched-selected row can still be explained by expected geometry.
 // Keep the original "all circles unmatched" condition and pair criterion.
 const extra=candidates.filter(row=>row.points.every(p=>!nearest(expected,applyAffineInverse(m,p),r)));
 trace.surplusRows=extra.length;
 trace.referenceExplainedRows=candidates.filter(row=>row.points.every(p=>!nearest(sites,applyAffineInverse(m,p),r))).length-extra.length;
 if(extra.some((q,i)=>extra.slice(i+1).some(t=>{
  if(!(Math.abs(t.x-q.x)<r&&Math.abs(t.y-q.y)>2*r))return false;
  // Capture only the first pair satisfying the original short-circuit predicate.
  const witness=row=>({x:row.x,y:row.y,points:row.points.map(p=>{
   const inverse=applyAffineInverse(m,p);
   return {x:p.x,y:p.y,radius:p.radius,inverse,selectedDistance:Math.min(...sites.map(s=>dist(s,inverse)))}
  })});
  trace.extraLane={orientation:'horizontal rows, vertically separated',frame:'student raster / fitter input',candidateRows:extra.length,tolerance:r,rows:[witness(q),witness(t)]};
  return true;
 })))return reject('extra response lane');
 const projected=transform(layout,p=>{
  const v=applyAffine(m,p),q=nearest(points,v,.45*r);
  return q&&Math.abs(q.radius-p.radius)<.38*p.radius?{...q,projected:false}:{...v,radius:p.radius,projected:true};
 });
 trace.gate='passed';trace.postRows=groups(projected).map(row=>({selected:row.length,support:row.filter(p=>!p.projected).length}));
 return {layout:projected,held:fit.heldOut,anchors:pairs.length,matrix:m,sparse};
}
function applyAffineInverse(m,p){
 const x=p.x-m[2],y=p.y-m[5],d=m[0]*m[4]-m[1]*m[3];
 return {x:(m[4]*x-m[1]*y)/d,y:(m[0]*y-m[3]*x)/d};
}
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
export function tracedRecover(l,pts,trace={},reference){
 const reject=gate=>{trace.gate=gate;return null}
 const sites=allSites(l),pairs=[];
 for(const a of sites)for(const b of pts){
  const x=b.x-a.x,y=b.y-a.y;
  if(Math.max(Math.abs(x),Math.abs(y))<=34&&Math.abs(a.radius-b.radius)<=3)pairs.push({x,y,a,b});
 }
 // Cluster offsets within four pixels, then refine from unique correspondences.
 const modes=[];
 for(const p of pairs){
  if(modes.some(m=>Math.hypot(m.x-p.x,m.y-p.y)<1))continue;
  const q=pairs.filter(t=>Math.hypot(t.x-p.x,t.y-p.y)<=4);
  if(new Set(q.map(t=>t.a)).size<.60*sites.length||new Set(q.map(t=>t.b)).size<.60*sites.length)continue;
  modes.push({x:median(q.map(t=>t.x)),y:median(q.map(t=>t.y)),n:q.length});
 }
 modes.sort((a,b)=>b.n-a.n);
 const best=modes[0];
 trace.modes=modes.length;if(!best)return reject('no offset consensus');
 trace.seed=[best.x,best.y];trace.cluster=best.n;
 if(modes.some(m=>m.n>=.8*best.n&&Math.hypot(m.x-best.x,m.y-best.y)>6))return reject('ambiguous offset');
 const move=row=>row.map(p=>({...p,x:p.x+best.x,y:p.y+best.y}));
 trace.inner={};const fit=tracedRegister({mc:l.mc.map(move),nr:l.nr.map(move)},pts,trace.inner,reference?.map(p=>({...p,x:p.x+best.x,y:p.y+best.y})));
 if(!fit)return reject('offset affine rejected');
 // Translations accepted only with local support across each block.
 const bad=[...fit.layout.mc,...fit.layout.nr].findIndex(row=>row.filter(p=>!p.projected).length<row.length*.6);
 if(bad>=0){trace.row=bad+1;trace.support=trace.inner.postRows[bad].support;trace.selected=trace.inner.postRows[bad].selected;return reject('post-fit row support');}
 trace.gate='passed';
 return {...fit,seed:[best.x,best.y]};
}
const compose=(a,b)=>[
 a[0]*b[0]+a[1]*b[3], a[0]*b[1]+a[1]*b[4], a[0]*b[2]+a[1]*b[5]+a[2],
 a[3]*b[0]+a[4]*b[3], a[3]*b[1]+a[4]*b[4], a[3]*b[2]+a[4]*b[5]+a[5],0,0,1
];

export function tracedRotation(layout,points,trace={},reference){
 const reject=gate=>{trace.gate=gate;return null}
 const sites=[...layout.mc.flat(),...layout.nr.flat()];
 if(sites.length<9||sites.length>256||!points.length)return reject('rotation evidence bounds');
 const cx=sites.reduce((s,p)=>s+p.x,0)/sites.length,
  cy=sites.reduce((s,p)=>s+p.y,0)/sites.length;
 const radius=Math.max(...sites.map(p=>Math.hypot(p.x-cx,p.y-cy)));
 // Probe the original .025 affine cross-axis bound in increments of .005 rad
 // (about 0.29 degrees). Require >4px of differential rotation across the
 // reference extent: the original offset cluster already tolerates 4 pixels.
 if(2*radius*.025<=4)return reject('rotation extent');
 trace.probes=[];
 const candidates=[];
 for(let i=-5;i<=5;i++){
  if(!i)continue;
  const t=i*.005,c=Math.cos(t),s=Math.sin(t);
  const rot=[c,-s,cx-c*cx+s*cy,s,c,cy-s*cx-c*cy,0,0,1];
  const move=row=>row.map(p=>({...p,...applyAffine(rot,p)}));
  const probe={angle:t,rotationMatrix:rot,offset:{}};trace.probes.push(probe);
  const fit=tracedRecover({mc:layout.mc.map(move),nr:layout.nr.map(move)},points,probe.offset,reference?.map(p=>({...p,...applyAffine(rot,p)})));
  if(!fit){probe.gate='rotation offset rejected';continue;}
  const [dx,dy]=fit.seed||[0,0];
  const matrix=compose(fit.matrix,compose([1,0,dx,0,1,dy,0,0,1],rot));
  // Recheck the existing register final affine gates in original coordinates;
  // an allowed initialization must not extend admissible final deformation.
  probe.matrix=matrix;if(Math.abs(matrix[0]-1)>.025||Math.abs(matrix[4]-1)>.025||Math.abs(matrix[1])>.025||Math.abs(matrix[3])>.025){probe.gate='affine bounds';continue;}
  // Recovery's original +/-34 bound applies to the original reference.
  const projected=sites.map(p=>applyAffine(matrix,p));
  if(projected.some((q,j)=>Math.max(Math.abs(q.x-sites[j].x),Math.abs(q.y-sites[j].y))>34)){probe.gate='displacement bound';continue;}
  const angle=Math.atan2(matrix[3]-matrix[1],matrix[0]+matrix[4]);
  if(2*radius*Math.abs(angle)<=4){probe.gate='rotation too small';continue;}
  probe.gate='passed';
  candidates.push({...fit,matrix,seed:[0,0],rotation:t,angle,projected});
 }
 if(!candidates.length)return reject('no qualified rotation');
 candidates.sort((a,b)=>b.anchors-a.anchors||a.held.rms-b.held.rms);
 const best=candidates[0];
 // Distinct successfully qualified transforms have a minimum 6px separation
 // rule, matching the source offset ambiguity scale. More conservative:
 // reject any competing fully qualified transform, even if lower support.
 if(candidates.some(q=>q.projected.some((p,j)=>Math.hypot(p.x-best.projected[j].x,p.y-best.projected[j].y)>6)))return reject('ambiguous rotation');
 trace.gate='passed';
 const {projected,...pose}=best;
 return pose;
}

// The very same executions provide the decision and local diagnostics.
// No shadow replay and no duplicate fitting; diagnostics are actual outcomes.
export function registrationStages(layout,points,reference){
 const direct={},offset={},rotation={}
 const a=tracedRegister(layout,points,direct,reference)
 const b=a?null:tracedRecover(layout,points,offset,reference)
 if(a)offset.gate='not attempted'
 const c=a||b?null:tracedRotation(layout,points,rotation,reference)
 if(a||b)rotation.gate='not attempted'
 return {direct:a,offset:b,rotated:c,details:{verified:true,direct,offset,rotation}}
}
export function offsetMatrix(t){
 if(!t?.inner?.matrix||!t.seed)return null
 const [x,y]=t.seed
 return compose(t.inner.matrix,[1,0,x,0,1,y,0,0,1])
}
export function probeMatrix(p){return p.matrix|| (offsetMatrix(p.offset)&&compose(offsetMatrix(p.offset),p.rotationMatrix))}
