import {fitGridAffine,applyAffine} from '../scanner-grid-fit.js';
import {sample,ncc} from './geometry.js';

// Called only after ordinary print matching has failed. The disputed patch
// and overlapping patches cannot contribute to the registration model.
export function inspectPrint(rows,tiles,photo){
 const bad=rows.filter(r=>r.state!=='matched');
 const stats={examined:1,missing:bad.filter(r=>r.state==='missing').length};
 if(!bad.length)return {stats};
 const span=(a,k)=>Math.max(...a.map(r=>r[k]))-Math.min(...a.map(r=>r[k]));
 const distributed=span(bad,'x')>192||span(bad,'y')>96;
 stats[distributed?'distributed':'localized']=1;
 const good=rows.filter(r=>r.state==='matched'&&r.ncc>=.83&&
  !bad.some(t=>Math.abs(t.x-r.x)<96&&Math.abs(t.y-r.y)<48)).sort((a,b)=>a.band-b.band||a.x-b.x);
 const sites=good.length<=96?good:Array.from({length:96},(_,i)=>good[Math.round(i*(good.length-1)/95)]);
 stats.landmarks=sites.length;
 if(sites.length<12||new Set(sites.map(r=>r.band)).size<4||
    span(sites,'x')<photo.width*.25||span(sites,'y')<photo.height*.25)
  return {stats:{...stats,sparse:1}};
 const fit=fitGridAffine(sites.map(({x,y,dx,dy,band})=>({row:String(band),from:{x,y},to:{x:x+dx,y:y+dy}})),{tolerance:1.5});
 if(fit.status!=='fit')return {stats:{...stats,inconsistent:1}};
 const m=fit.matrix;
 stats.held=fit.heldOut.total;stats.supported=fit.heldOut.supported;
 stats.rmsMilliPixels=Math.round(1000*fit.heldOut.rms);
 stats.outliers=fit.total-fit.inliers;
 if(fit.heldOut.rms>1||fit.heldOut.supported<.9*fit.heldOut.total||
   Math.max(Math.abs(m[0]-1),Math.abs(m[4]-1),Math.abs(m[1]),Math.abs(m[3]))>.025)
  return {stats:{...stats,uncertain:1}};
 stats.stable=1;
 // Only one local conflict is eligible for a fresh correlation test.
 // Never erase a missing patch or distributed identity disagreement.
 if(bad.length!==1||stats.missing)return {stats};
 const t=bad[0],index=rows.indexOf(t),tile=tiles[index];
 const near=sites.filter(r=>Math.hypot(r.x-t.x,r.y-t.y)<384);
 const bracket=k=>near.some(r=>r[k]<t[k])&&near.some(r=>r[k]>t[k]);
 if(near.length<4||!['x','y'].every(bracket)){
  stats.edge=1;
  // Boundary extrapolation needs support on the other axis and a
  // second, local estimate agreeing with the distributed prediction.
  const q=applyAffine(m,t);
  const support=near.filter(r=>Math.hypot(r.dx-(q.x-t.x),r.dy-(q.y-t.y))<=1.25);
  const weak=!['x','y'].some(bracket)||support.length<5||support.length<.85*near.length||
    new Set(support.map(r=>r.band)).size<2||!support.some(r=>Math.hypot(r.x-t.x,r.y-t.y)<=192)||
    fit.heldOut.rms>.8||fit.heldOut.supported!==fit.heldOut.total;
  if(weak){
   const region=good.filter(r=>Math.hypot(r.x-t.x,r.y-t.y)<560).slice(0,128);
   if(region.length<12||new Set(region.map(r=>r.band)).size<4||
      !region.some(r=>Math.hypot(r.x-t.x,r.y-t.y)<=240))return {stats};
   const local=fitGridAffine(region.map(r=>({row:String(r.band),from:r,to:{x:r.x+r.dx,y:r.y+r.dy}})),{tolerance:1});
   if(local.status!=='fit'||local.heldOut.supported!==local.heldOut.total||local.heldOut.rms>.65||
      local.inliers<.95*region.length||region.length===sites.length)return {stats};
   const b=applyAffine(local.matrix,t);
   if(Math.hypot(q.x-b.x,q.y-b.y)>.65)return {stats};
   stats.regionalAgreement=1;
  }
  stats.edgeSupported=1;
 }
 const values=[];
 for(let j=-tile.h/2;j<tile.h/2;j+=3)for(let i=-tile.w/2;i<tile.w/2;i+=3){
  const p=applyAffine(m,{x:t.x+i,y:t.y+j});
  values.push(sample(photo,p.x,p.y));
 }
 const score=ncc(tile.samples,values),ink=values.filter(v=>v<.65).length/values.length;
 const shared=values.filter((v,i)=>v<.65&&tile.samples[i]<.65).length/values.length;
 const q=applyAffine(m,t),dx=q.x-t.x,dy=q.y-t.y;
 if(score>=(stats.regionalAgreement ? .9 : stats.edge ? .83 : .72)&&ink>=.3*tile.ink&&Math.hypot(dx,dy)<=12){
  stats.rematched=1;
  return {stats,index,match:{...t,state:'matched',dx,dy,ncc:score,ink}};
 }
 stats[shared>=.8*tile.ink&&ink>=1.25*tile.ink?'addedInk':
  shared>=.8*ink&&ink<=.75*tile.ink?'lostInk':'unexplained']=1;
 return {stats};
}
