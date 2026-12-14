// Development only. Re-examine missing sites using the printed row's
// inferred positions. Never infer a mark or a radius from its darkness.
import {observeBubble} from '../alberta-scanner-test/src/marks-d9jk2.js';
export function witnessMissing(gray,rows,scale){
 const matrix=[scale,0,0,0,scale,0,0,0,1];
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 return rows.map(r=>{
  if(!r.header||r.conflict||r.observed<2||r.observed===r.points.length)return r;
  const radius=median(r.points.map(p=>p.radius).filter(v=>v>0));
  if(!Number.isFinite(radius))return r;
  const points=r.points.map(p=>{
   if(p.radius)return p;
   const q={...p,radius};
   const quality=observeBubble(gray,matrix,q).quality;
   return quality.usable&&quality.outlineSupport>=.8?{...q,projectedWitness:true}:p;
  });
  return {...r,points,observed:points.filter(p=>p.radius).length};
 });
}
