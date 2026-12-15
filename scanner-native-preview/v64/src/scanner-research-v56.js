// Research-only classification of row proposals. No labels or answers supplied.
import {observeBubble} from './marks-d9jk2.js';
import {grayAt} from './omr-image.js';
import {project} from './projective.js';

// Ink at the four outer diagonals suggests a square or a heavy blot.
// Require a majority of the grid to have lightly printed interiors too.
function circleEvidence(gray,m,p){
 const o=observeBubble(gray,m,p);
 if(!o.quality.usable||o.quality.outlineSupport<.8)return null;
 let clear=0;
 for(const u of [-1,1])for(const v of [-1,1]){
  const q=project(m,p.x+u*.95*p.radius,p.y+v*.95*p.radius);
  if(q&&grayAt(gray,q.x,q.y)>o.quality.background-.4*o.quality.contrast)clear++;
 }
 return clear>=3?o:null;
}
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const near=(p,q,t=1.5)=>Math.hypot(p.x-q.x,p.y-q.y)<=t;
const matches=(r,line)=>r.points.length===4&&r.points.every((p,j)=>near(p,line[j]));
const compatible=(a,b)=>a.lines.every((line,i)=>line.every((p,j)=>near(p,b.lines[i][j])));

// Form candidates from observed endpoints. A missing digit row can be
// projected, but each site must still be witnessed on independent rasters.
export function findPanels(samples,stats={}){
 const seeds=[];
 if(samples.length<3||samples.length>8||samples.some(s=>s.rows.length>180))return [];
 for(const s of samples){
  const rows=s.rows.filter(r=>r.points.length===4&&r.observed>=3&&!r.header&&!r.number&&!r.conflict);
  for(const a of rows)for(const b of rows){
   const step=(b.points[0].y-a.points[0].y)/9;
   if(step<=0||!a.points.every((p,j)=>Math.abs(p.x-b.points[j].x)<2))continue;
   const lane=rows.filter(r=>r.points.every((p,j)=>Math.abs(p.x-a.points[j].x)<2)&&
     r.points[0].y>=a.points[0].y-1&&r.points[0].y<=b.points[0].y+1);
   if(lane.length<4||lane.length>10)continue;
   const radius=median(lane.flatMap(r=>r.points.map(p=>p.radius).filter(v=>v>0)));
   const pitch=(a.points[3].x-a.points[0].x)/3;
   if(!(step>2.2*radius&&step<5*radius&&pitch>2.2*radius&&pitch<7*radius))continue;
   const lines=Array.from({length:10},(_,i)=>a.points.map((p,j)=>({
    x:p.x+(b.points[j].x-p.x)*i/9,y:p.y+(b.points[j].y-p.y)*i/9,radius})));
   if(lines.some(line=>line.some((p,j)=>Math.abs(p.x-line[0].x-j*pitch)>1.2||Math.abs(p.y-line[0].y)>1.2)))continue;
   if(lane.some(r=>!lines.some(l=>matches(r,l)))||lines.some(l=>lane.filter(r=>matches(r,l)).length>1))continue;
   const seed={lines,step,pitch};
   if(!seeds.some(q=>compatible(seed,q)))seeds.push(seed);
   if(seeds.length>32)return [];
  }
 }
 stats.seeds=seeds.length;
 const panels=[];
 for(const seed of seeds){
  const {lines,step,pitch}=seed;
  const top=lines[0].map(p=>({...p,y:p.y-step}));
  const sites=[...lines.flat(),top[1],top[2]];
  const guard=[top[0],top[3],...lines[9].map(p=>({...p,y:p.y+step})),
    ...lines.flatMap(l=>[{...l[0],x:l[0].x-pitch},{...l[3],x:l[3].x+pitch}])];
  const voters=new Set();
  let conflict=false;
  for(const s of samples){
   const overlap=s.rows.filter(r=>r.points.some(p=>sites.some(q=>near(p,q))));
   if(overlap.some(r=>r.header||r.number||r.conflict||!lines.some(l=>matches(r,l)))){conflict=true;break;}
   const m=s.pixelMatrix??s.matrix.map((v,i)=>i<6?v*s.scale:v);
   const hit=p=>{
    const q=observeBubble(s.gray,m,p).quality;
    return q.usable&&q.outlineSupport>=.8;
   };
   if(guard.some(hit)){conflict=true;break;}
   if(overlap.length<4)continue;
   const evidence=sites.map(p=>circleEvidence(s.gray,m,p));
   if(evidence.every(Boolean)&&evidence.filter(o=>o.score<.55).length>=30)voters.add(s.index);
  }
  if(!conflict&&voters.size>=3)panels.push({...seed,sites});
 }
 return panels.filter(a=>!panels.some(b=>a!==b&&a.sites.some(p=>b.sites.some(q=>near(p,q)))));
}
export function classifyPanels(samples,panels){
 return samples.map(s=>({...s,rows:s.rows.filter(r=>r.header||r.number||r.conflict||
   panels.filter(q=>q.lines.some(l=>matches(r,l))).length!==1)}));
}
// Development only. Re-examine missing sites using the printed row's
// inferred positions. Never infer a mark or a radius from its darkness.

export function witnessMissing(gray,rows,scale){
 const matrix=Array.isArray(scale)?scale:[scale,0,0,0,scale,0,0,0,1];
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 return rows.map(r=>{
  if(!r.header||r.conflict||r.observed<2||r.observed===r.points.length)return r;
  const radius=median(r.points.map(p=>p.radius).filter(v=>v>0));
  if(!Number.isFinite(radius))return r;
  const points=r.points.map(p=>{
   if(p.radius)return p;
   const q={...p,radius};

   return circleEvidence(gray,matrix,q)?{...q,projectedWitness:true}:p;
  });
  return {...r,points,observed:points.filter(p=>p.radius).length};
 });
}

import {alignMarkedScannerPages,corroborateScannerMc} from './scanner-marked-consensus.js';
import {recoverScannerTargets} from './scanner-targeted-recovery.js';

// The caller retains only counters. Registration and layout decisions for
// actual marking use the original observations, never this trial.
export function shadowLayout(samples,page,cacheKey){
 const trial=samples.map(s=>({...s,rows:witnessMissing(s.gray,s.rows,s.toPixels)}));
 const aligned=alignMarkedScannerPages(trial,page);
 for(const s of aligned){
  const a=s.toPixels,b=s.matrix;
  s.pixelMatrix=b.map((_,k)=>{
   const r=k-k%3,c=k%3;
   return a[r]*b[c]+a[r+1]*b[c+3]+a[r+2]*b[c+6];
  });
 }
 if(cacheKey&&aligned.length>=3)geometryOnly.set(cacheKey,aligned.map(({rows,index,rings})=>({rows,index,rings})));
 const panels=findPanels(aligned);
 const run=list=>corroborateScannerMc(list,page,[],{recover:recoverScannerTargets});
 const before=run(aligned),after=run(classifyPanels(aligned,panels));
 return {aligned:aligned.length,panels:panels.length,
  witnessed:trial.reduce((n,s,i)=>n+s.rows.reduce((m,r,j)=>m+r.observed-samples[i].rows[j].observed,0),0),
  pendingBefore:before.stats.unresolved,pendingAfter:after.stats.unresolved,
  accepted:after.stats.finalAccepted??after.stats.accepted,complete:Number(after.status==='corroborated')};
}

// Keep only observations until validated NR geometry becomes available.
const geometryOnly=new WeakMap();
export function takeTrial(key){
 const rows=geometryOnly.get(key);
 geometryOnly.delete(key);
 return rows;
}
