// Research-only pose recovery, no semantic/recognition threshold changes.
// Fit smooth deformation exclusively from print patches; rings are independent witnesses.
import {project} from '../../../app/src/projective.js';
import {toGrayImage,grayAt} from '../../../app/src/omr-image.js';
import * as E from '../../../app/src/cp29/geometry.js';
const S=2.5,W=1530,H=1980,mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);
const rms=a=>Math.sqrt(mean(a.map(v=>v*v))),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const span=(a,k)=>Math.max(...a.map(q=>q[k]))-Math.min(...a.map(q=>q[k]));
function raster(image,m){
 const g=toGrayImage(image),pixels=new Float32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=project(m,x/S,y/S),v=q?grayAt(g,q.x,q.y):NaN;pixels[y*W+x]=Number.isFinite(v)?v/255:1;}
 return {width:W,height:H,pixels};
}
function patchList(model,landmarks){
 const out=model.tiles.map((t,i)=>{const offsets=[];for(let j=-t.h/2;j<t.h/2;j+=3)for(let k=-t.w/2;k<t.w/2;k+=3)offsets.push([k,j]);return {x:t.x,y:t.y,w:t.w,h:t.h,offsets,samples:t.samples,source:'print-tile',id:'tile-'+i};});
 for(const t of landmarks.landmarks)out.push({x:t.x*S,y:t.y*S,w:(Math.max(...t.offsets.map(q=>q[0]))-Math.min(...t.offsets.map(q=>q[0])))*S,h:(Math.max(...t.offsets.map(q=>q[1]))-Math.min(...t.offsets.map(q=>q[1])))*S,offsets:t.offsets.map(([x,y])=>[x*S,y*S]),samples:t.samples,source:'confirmed-label',id:t.id});
 // Prefer compact nonoverlapping text labels. Disjoint patch support reduces
 // the chance that heldout evidence reuses fitted pixels.
 const kept=[];for(const t of out.sort((a,b)=>Number(b.source==='confirmed-label')-Number(a.source==='confirmed-label')||a.y-b.y||a.x-b.x)){
  if(kept.some(q=>Math.abs(t.x-q.x)<(t.w+q.w)/2+10&&Math.abs(t.y-q.y)<(t.h+q.h)/2+10))continue;
  kept.push(t);if(kept.length===100)break;
 }
 return kept;
}
function match(p,t){
 const score=(dx,dy)=>E.ncc(t.samples,t.offsets.map(([x,y])=>E.sample(p,t.x+x+dx,t.y+y+dy)));
 const trials=[];for(let dy=-15;dy<=15;dy+=2.5)for(let dx=-15;dx<=15;dx+=2.5)trials.push({dx,dy,s:score(dx,dy)});
 trials.sort((a,b)=>b.s-a.s);const coarse=trials[0],fine=[];
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)fine.push({dx:coarse.dx+dx,dy:coarse.dy+dy,s:score(coarse.dx+dx,coarse.dy+dy)});
 fine.sort((a,b)=>b.s-a.s);const best=fine[0],rival=trials.find(q=>Math.hypot(q.dx-best.dx,q.dy-best.dy)>=6);
 if(best.s<.72||best.s-(rival?.s??-1)<.07||Math.abs(best.dx)>14||Math.abs(best.dy)>14)return null;
 return {...best,x:t.x,y:t.y,id:t.id,source:t.source,zero:score(0,0)};
}
function solve(a,b){
 const n=b.length,m=a.map((r,i)=>[...r,b[i]]);
 for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;[m[i],m[p]]=[m[p],m[i]];
  if(Math.abs(m[i][i])<1e-9)return null;const d=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=d;
  for(let j=0;j<n;j++)if(j!==i){const w=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=w*m[i][k]}
 }
 return m.map(r=>r[n]);
}
const basis=(x,y)=>{const u=2*x/W-1,v=2*y/H-1;return [1,u,v,u*u,u*v,v*v]};
function field(fit){
 const n=6,a=Array.from({length:n},()=>Array(n).fill(0)),bx=Array(n).fill(0),by=Array(n).fill(0);
 for(const p of fit){const f=basis(p.x,p.y),w=p.s*p.s;for(let i=0;i<n;i++){bx[i]+=w*f[i]*p.dx;by[i]+=w*f[i]*p.dy;for(let j=0;j<n;j++)a[i][j]+=w*f[i]*f[j]}}
 for(let i=1;i<n;i++)a[i][i]+=i>=3?.35:.12;
 const x=solve(a,bx),y=solve(a,by);if(!x||!y)return null;
 return (u,v)=>{const f=basis(u,v);return {dx:mean(f.map((z,i)=>z*x[i]))*n,dy:mean(f.map((z,i)=>z*y[i]))*n}};
}
function ringWitnesses(model,photo,predict){
 const out=[];
 for(const b of model.components){
  const cells=b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)).map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S}));
  const sites=cells.map(c=>{const sig=E.exteriorSignature(model.ref,c),d=predict(c.x,c.y);return {before:E.contourScore(photo,sig,0,0),after:E.contourScore(photo,sig,d.dx,d.dy)}});
  out.push({id:b.id,n:sites.length,before:mean(sites.map(s=>s.before)),after:mean(sites.map(s=>s.after)),afterSupported:sites.filter(s=>s.after>.38).length/sites.length});
 }
 return out;
}
export function proposeDeformation(image,matrix,model,landmarks,binding){
 if(landmarks?.binding!==binding)return {status:'unavailable',reason:'revision-mismatch'};
 const p=raster(image,matrix),patches=patchList(model,landmarks);
 // Split before matching, so failed matches cannot change the split.
 const sorted=patches.sort((a,b)=>a.y-b.y||a.x-b.x),f=sorted.filter((_,i)=>i%3!==0),h=sorted.filter((_,i)=>i%3===0);
 const fit=f.map(t=>match(p,t)).filter(Boolean),held=h.map(t=>match(p,t)).filter(Boolean),diagnostic={patches:patches.length,fit:fit.length,held:held.length};
 if(fit.length<8||held.length<4||span(fit,'x')<W*.35||span(fit,'y')<H*.35||span(held,'x')<W*.25||span(held,'y')<H*.2)return {status:'unavailable',reason:'insufficient-distributed-print-evidence',...diagnostic};
 const predict=field(fit);if(!predict)return {status:'unavailable',reason:'singular-field',...diagnostic};
 const residual=q=>{const d=predict(q.x,q.y);return Math.hypot(q.dx-d.dx,q.dy-d.dy)};
 const before=rms(held.map(q=>Math.hypot(q.dx,q.dy))),after=rms(held.map(residual)),fitRms=rms(fit.map(residual));
 Object.assign(diagnostic,{beforePt:before/S,afterPt:after/S,fitPt:fitRms/S,improved:held.filter(q=>residual(q)<Math.hypot(q.dx,q.dy)).length/held.length});
 if(before-after<1.25||after>3.5||fitRms>4||diagnostic.improved<.75)return {status:'unavailable',reason:'heldout-print-gate',...diagnostic};
 for(let y=0;y<=H;y+=H/8)for(let x=0;x<=W;x+=W/8){
  const a=predict(x,y),b=predict(x+10,y),c=predict(x,y+10);
  if(Math.hypot(a.dx,a.dy)>15||Math.hypot(b.dx-a.dx,b.dy-a.dy)>1||Math.hypot(c.dx-a.dx,c.dy-a.dy)>1)return {status:'unavailable',reason:'field-bounds',...diagnostic};
 }
 const rings=ringWitnesses(model,p,predict);diagnostic.rings=rings;
 if(rings.some(b=>b.after<b.before-.05||b.afterSupported<.70)||rings.filter(b=>b.after-b.before>.06).length<2)return {status:'unavailable',reason:'independent-ring-gate',...diagnostic};
 // Resample the original photo to a virtual planar image. All original
 // recognition checks are applied to this image in the experimental replay.
 // This is not yet an application-space pose or overlay transformation.
 const border=20,width=W+2*border,height=H+2*border,rgba=new Uint8ClampedArray(width*height*4);rgba.fill(255);
 const gray=toGrayImage(image);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const d=predict(x,y),q=project(matrix,(x+d.dx)/S,(y+d.dy)/S),v=q?grayAt(gray,q.x,q.y):NaN,at=((y+border)*width+x+border)*4;
  rgba[at]=rgba[at+1]=rgba[at+2]=Number.isFinite(v)?Math.round(v):255;
 }
 return {status:'proposed',...diagnostic,image:{width,height,pixels:rgba},corners:[{x:border,y:border},{x:border+W,y:border},{x:border+W,y:border+H},{x:border,y:border+H}]};
}
