// Old semantic evidence is pose-bound. Carry physical areas, not old digit claims.
import {project,invertProjective} from './projective.js';
export function reprojectWarningRegions(regions,oldPose,newPose,page){
 const inverse=newPose&&invertProjective(newPose);
 return regions.map(r=>{
  if(r.unlocalized||!oldPose||!inverse)return {bounds:{x:0,y:0,width:page.width,height:page.height},unlocalized:true};
  const b=r.bounds;
  const corners=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.height],[b.x,b.y+b.height]].map(([x,y])=>{const p=project(oldPose,x,y);return p&&project(inverse,p.x,p.y)});
  if(corners.some(p=>!p))return {bounds:{x:0,y:0,width:page.width,height:page.height},unlocalized:true};
  const x=Math.max(0,Math.min(...corners.map(p=>p.x))),y=Math.max(0,Math.min(...corners.map(p=>p.y))),right=Math.min(page.width,Math.max(...corners.map(p=>p.x))),bottom=Math.min(page.height,Math.max(...corners.map(p=>p.y)));
  if(right-x<2||bottom-y<2)return {bounds:{x:0,y:0,width:page.width,height:page.height},unlocalized:true};
  return {bounds:{x,y,width:right-x,height:bottom-y}};
 });
}
function sameArea(a,b){
 const x=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)),y=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
 return x*y>=.55*Math.max(a.width*a.height,b.width*b.height);
}
export function reconcileCornerWarnings(regions,locks,conflicts,blocks){
 const next=[...conflicts],review=new Set();
 for(const region of regions){
  const b=region.bounds;
  if(!region.unlocalized&&locks.some(l=>!l.reviewed&&!l.omitted&&sameArea(l.bounds,b)))continue;
  const match=!region.unlocalized&&next.find(c=>c.requiresResolution&&!c.unlocalized&&sameArea(c.bounds,b));
  if(match){const i=next.indexOf(match);next[i]={...match,poseRecheck:true};continue;}
  const mapped=!region.unlocalized&&blocks.find(c=>c.kind==='nr'&&sameArea(c.bounds,b));
  if(mapped)review.add(mapped.id);
  // Keep a visible, explicitly resolvable guard even if discovery missed the region.
  next.push({...region,requiresResolution:true,recovery:'nr',poseRecheck:true,reason:'Recheck the previously disputed NR region after correcting page corners. Confirm its printed mapping, or explicitly omit it.'});
 }
 return {conflicts:next,review:[...review]};
}
