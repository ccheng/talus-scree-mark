// V83.19 bounded pose initialization experiment. The existing direct fitter
// and offset recovery own correspondence qualification. Never read ink or an
// answer key, and never adapt recognition rules. Call only after those paths
// hold. Rotation is introduced only to initialize a displaced landmark grid.
import {recover} from '../v73/src/scanner-probes-v71.js';
import {applyAffine} from '../v73/src/scanner-grid-fit.js';

const compose=(a,b)=>[
 a[0]*b[0]+a[1]*b[3], a[0]*b[1]+a[1]*b[4], a[0]*b[2]+a[1]*b[5]+a[2],
 a[3]*b[0]+a[4]*b[3], a[3]*b[1]+a[4]*b[4], a[3]*b[2]+a[4]*b[5]+a[5],0,0,1
];

export function recoverRotated(layout,points){
 const sites=[...layout.mc.flat(),...layout.nr.flat()];
 if(sites.length<9||sites.length>256||!points.length)return null;
 const cx=sites.reduce((s,p)=>s+p.x,0)/sites.length,
  cy=sites.reduce((s,p)=>s+p.y,0)/sites.length;
 const radius=Math.max(...sites.map(p=>Math.hypot(p.x-cx,p.y-cy)));
 // Probe the original .025 affine cross-axis bound in increments of .005 rad
 // (about 0.29 degrees). Require >4px of differential rotation across the
 // reference extent: the original offset cluster already tolerates 4 pixels.
 if(2*radius*.025<=4)return null;
 const candidates=[];
 for(let i=-5;i<=5;i++){
  if(!i)continue;
  const t=i*.005,c=Math.cos(t),s=Math.sin(t);
  const rot=[c,-s,cx-c*cx+s*cy,s,c,cy-s*cx-c*cy,0,0,1];
  const move=row=>row.map(p=>({...p,...applyAffine(rot,p)}));
  const fit=recover({mc:layout.mc.map(move),nr:layout.nr.map(move)},points);
  if(!fit)continue;
  const [dx,dy]=fit.seed||[0,0];
  const matrix=compose(fit.matrix,compose([1,0,dx,0,1,dy,0,0,1],rot));
  // Recheck the existing register final affine gates in original coordinates;
  // an allowed initialization must not extend admissible final deformation.
  if(Math.abs(matrix[0]-1)>.025||Math.abs(matrix[4]-1)>.025||Math.abs(matrix[1])>.025||Math.abs(matrix[3])>.025)continue;
  // Recovery's original +/-34 bound applies to the original reference.
  const projected=sites.map(p=>applyAffine(matrix,p));
  if(projected.some((q,j)=>Math.max(Math.abs(q.x-sites[j].x),Math.abs(q.y-sites[j].y))>34))continue;
  const angle=Math.atan2(matrix[3]-matrix[1],matrix[0]+matrix[4]);
  if(2*radius*Math.abs(angle)<=4)continue;
  candidates.push({...fit,matrix,seed:[0,0],rotation:t,angle,projected});
 }
 if(!candidates.length)return null;
 candidates.sort((a,b)=>b.anchors-a.anchors||a.held.rms-b.held.rms);
 const best=candidates[0];
 // Distinct successfully qualified transforms have a minimum 6px separation
 // rule, matching the source offset ambiguity scale. More conservative:
 // reject any competing fully qualified transform, even if lower support.
 if(candidates.some(q=>q.projected.some((p,j)=>Math.hypot(p.x-best.projected[j].x,p.y-best.projected[j].y)>6)))return null;
 const {projected,...pose}=best;
 return pose;
}
