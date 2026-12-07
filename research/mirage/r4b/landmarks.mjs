// R4-B research-only. Confirmed blank label patches, no OCR/AI dependency.
import {project} from '../../../app/src/projective.js';
import {toGrayImage,grayAt} from '../../../app/src/omr-image.js';
import {ncc} from '../../../app/src/cp29/geometry.js';
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const median=a=>{const q=[...a].sort((x,y)=>x-y);return q[Math.floor(q.length/2)]};
const at=(g,m,x,y)=>{const p=project(m,x,y);return p?grayAt(g,p.x,p.y)/255:NaN};
const extent=(a,k)=>Math.max(...a.map(v=>v[k]))-Math.min(...a.map(v=>v[k]));
const rms=a=>Math.sqrt(mean(a.map(v=>v*v)));
const page=[{x:0,y:0},{x:612,y:0},{x:612,y:792},{x:0,y:792}];
export function enrollLandmarks(image,matrix,confirmed,components,binding){
 const g=toGrayImage(image),out=[],seen=new Set();
 const cells=components.flatMap(b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)));
 const boxes=components.flatMap(b=>b.writingBoxes??[]);
 for(const v of confirmed){
  if(!/^(MC|NR)[1-9][0-9]*$/.test(v.id)||seen.has(v.id)||!components.some(b=>b.items.some(i=>i.id===v.id)))continue;
  const {x,y,width,height}=v.bounds;
  if(![x,y,width,height].every(Number.isFinite)||width<2||height<3||width>90||height>25)continue;
  const left=x-1.5,top=y-1.5,right=x+width+1.5,bottom=y+height+1.5;
  if(left<6||top<6||right>606||bottom>786)continue;
  if(cells.some(c=>Math.hypot(Math.max(left-c.x,0,c.x-right),Math.max(top-c.y,0,c.y-bottom))<c.radius+2)||boxes.some(b=>left<b.x+b.width+2&&right>b.x-2&&top<b.y+b.height+2&&bottom>b.y-2))continue;
  const offsets=[],samples=[],cx=(left+right)/2,cy=(top+bottom)/2;
  for(let yy=top;yy<=bottom;yy+=.8)for(let xx=left;xx<=right;xx+=.8){offsets.push([xx-cx,yy-cy]);samples.push(at(g,matrix,xx,yy))}
  if(samples.some(v=>!Number.isFinite(v))||samples.length<24||Math.sqrt(mean(samples.map(v=>(v-mean(samples))**2)))<.09)continue;
  seen.add(v.id);out.push({id:v.id,x:cx,y:cy,offsets,samples});
 }
 return {version:1,binding,landmarks:out};
}
export function proposeLandmarkPose(image,matrix,ref,binding){
 if(ref?.version!==1||ref.binding!==binding)return {status:'unavailable',reason:'revision-mismatch'};
 const g=toGrayImage(image),matched=[];
 for(const t of ref.landmarks){
  const score=(dx,dy)=>{const q=t.offsets.map(([u,v])=>at(g,matrix,t.x+u+dx,t.y+v+dy));return q.every(Number.isFinite)?ncc(t.samples,q):-1};
  const trials=[];for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++)trials.push({dx,dy,s:score(dx,dy)});
  trials.sort((a,b)=>b.s-a.s);const best=trials[0],rival=trials.find(q=>Math.hypot(q.dx-best.dx,q.dy-best.dy)>=2.5);
  if(best.s<.70||best.s-(rival?.s??-1)<.08||Math.abs(best.dx)===5||Math.abs(best.dy)===5)continue;
  matched.push({...best,x:t.x,y:t.y,id:t.id,zero:score(0,0)});
 }
 // Freeze alternating independent groups; no oracle or student answers.
 matched.sort((a,b)=>a.y-b.y||a.x-b.x);const fit=matched.filter((_,i)=>i%3!==0),held=matched.filter((_,i)=>i%3===0);
 if(fit.length<4||held.length<2||extent(fit,'x')<100||extent(fit,'y')<60||extent(held,'x')<80)return {status:'unavailable',reason:'insufficient-independent-landmarks',matched:matched.length};
 const dx=median(fit.map(v=>v.dx)),dy=median(fit.map(v=>v.dy));
 const residual=(rows,x,y)=>rms(rows.map(v=>Math.hypot(v.dx-x,v.dy-y)));
 const before=residual(held,0,0),after=residual(held,dx,dy);
 if(Math.hypot(dx,dy)>4||before-after<.5||after>1.4||residual(fit,dx,dy)>1.4)return {status:'unavailable',reason:'no-heldout-improvement',matched:matched.length,before,after};
 const corners=page.map(p=>project(matrix,p.x+dx,p.y+dy));if(corners.some(c=>!c||c.x<0||c.y<0||c.x>=image.width||c.y>=image.height))return {status:'unavailable',reason:'outside-image'};
 return {status:'proposed',corners,dx,dy,matched:matched.length,fit:fit.length,held:held.length,before,after};
}
