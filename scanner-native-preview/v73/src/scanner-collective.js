import {adaptiveApertureGroup,lowerTailNoise} from './scanner-variance-v24.js';
import {candidateSlot} from './scanner-convergence-v25.js';
import {grayAt} from './omr-image.js';
import {spatialMcFeatures,evaluateMcRecovery,qualifyMcRecovery} from './scanner-mc-dominance-shadow.js';
// Coordinates are in the working raster. No answer or question labels are
// available to detection, registration or response measurement.
import {applyAffine,fitGridAffine} from './scanner-grid-fit.js';
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const byX=(a,b)=>a.x-b.x,byY=(a,b)=>a.y-b.y;
const around=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)]);
const at=(g,x,y)=>x<0||y<0||x>=g.width||y>=g.height?255:g.values[Math.floor(y)*g.width+Math.floor(x)];
export function rim(g,{x,y,radius:r}){
 let count=0;
 for(const [u,v] of around){
  const sample=f=>at(g,x+u*r*f,y+v*r*f);
  const low=Math.min(sample(.78),sample(.9),sample(1),sample(1.1),sample(1.2));
  if(sample(1.4)-low>55)count++;
 }
 return count;
}
export function circles(g){
 const {width:w,height:h,values:a}=g,seen=new Uint8Array(a.length);
 const stack=new Int32Array(a.length),out=[],unit=Math.min(w,h)/1530;
 for(let k=w+1;k<a.length-w-1;k++){
  if(seen[k]||a[k]>175)continue;
  let left=w,right=0,top=h,bottom=0,n=1;
  stack[0]=k;seen[k]=1;
  while(n){
   const j=stack[--n],x=j%w,y=(j/w)|0;
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   if(x===0||x===w-1||y===0||y===h-1)continue;
   for(let r=j-w;r<=j+w;r+=w)for(let t=r-1;t<=r+1;t++)if(!seen[t]&&a[t]<=175){
    seen[t]=1;stack[n++]=t;
   }
  }
  const dx=right-left+1,dy=bottom-top+1;
  if(Math.min(dx,dy)<10*unit||Math.max(dx,dy)>29*unit||Math.min(dx,dy)<.72*Math.max(dx,dy))continue;
  const p={x:(left+right+1)/2,y:(top+bottom+1)/2,radius:(dx+dy)/4};
  if(rim(g,p)>=21)out.push(p);
 }
 return out.length>1800?[]:out;
}
function nearest(points,p,t){
 let best=null;
 for(const q of points){
  if(Math.abs(q.x-p.x)>t||Math.abs(q.y-p.y)>t)continue;
  const d=dist(p,q);if(d<t){best=q;t=d;}
 }
 return best;
}
// Vote once per sheet. A site need not exist on the first sheet.
export function recurring(pages){
 if(pages.length<3)return [];
 const groups=[];
 for(const [i,points] of pages.entries()){
  for(const p of points){
   let g=nearest(groups,p,1.15*p.radius);
   if(!g){g={...p,seen:new Map()};groups.push(g);}
   if(!g.seen.has(i))g.seen.set(i,p);
  }
 }
 return groups.filter(g=>g.seen.size>=Math.max(3,Math.ceil(.6*pages.length))).map(g=>{
  const a=[...g.seen.values()];return {x:med(a.map(p=>p.x)),y:med(a.map(p=>p.y)),radius:med(a.map(p=>p.radius)),votes:a.length};
 });
}
export function rowCandidates(points){
 const rows=[];
 for(const a of points){
  for(const b of points){
   const dx=b.x-a.x,dy=b.y-a.y;
   if(dx<2.6*a.radius||dx>6.3*a.radius||Math.abs(dy)>.14*dx)continue;
   const step=i=>nearest(points,{x:a.x+i*dx,y:a.y+i*dy},.16*dx);
   if(step(-1))continue;
   const row=[a,b];
   for(let i=2;i<=5;i++){const q=step(i);if(!q)break;row.push(q);}
   if(row.length<4||row.length>5)continue;
   const r=med(row.map(p=>p.radius));
   if(row.some(p=>Math.abs(p.radius-r)>.32*r))continue;
   rows.push({x:a.x,y:a.y,dx,r,points:row});
  }
 }
 return rows.sort(byY);
}
export function structure(points){
 const rows=rowCandidates(points),lanes=[],mc=[],nr=[];
 for(const row of rows){
  let lane=lanes.find(a=>Math.abs(a[0].x-row.x)<.24*row.dx&&Math.abs(a[0].dx-row.dx)<.16*row.dx&&a[0].points.length===row.points.length);
  if(!lane){lane=[];lanes.push(lane);}
  lane.push(row);
 }
 const used=new Set();
 for(const lane of lanes.sort((a,b)=>a[0].x-b[0].x)){
  if(lane.length<2)continue;
  const pitch=med(lane.map(r=>r.dx));
  const rowStep=med(lane.slice(1).map((r,j)=>r.y-lane[j].y));
  if(rowStep<.55*pitch||rowStep>2.5*pitch)continue;
  let numeric=false;
  if(lane[0].points.length===4&&lane.length>=10){
   for(let i=0;i<=lane.length-10;i++){
    const digit=lane.slice(i,i+10),first=digit[0];
    if(digit.some((r,j)=>Math.abs(r.y-first.y-j*rowStep)>.25*rowStep))continue;
    const dots=first.points.map(p=>nearest(points,{x:p.x,y:p.y-rowStep},.32*rowStep));
    if(dots[0]||!dots[1]||!dots[2]||dots[3])continue;
    const cells=[dots[1],dots[2],...digit.flatMap(r=>r.points)];
    if(cells.some(p=>used.has(p)))return null;
    cells.forEach(p=>used.add(p));nr.push(cells);numeric=true;break;
   }
  }
  if(numeric){if(lane.length!==10)return null;continue;}
  // A truncated dense digit grid must never become a column of MC items.
  if(rowStep<pitch*1.02)continue;
  if(lane.some(r=>r.points.some(p=>used.has(p))))return null;
  for(const row of lane){mc.push(row.points);row.points.forEach(p=>used.add(p));}
 }
 return {mc,nr};
}
const groups=l=>[...l.mc,...l.nr];
export const allSites=l=>[...l.mc.flat().map(p=>({...p,kind:'mc'})),...l.nr.flat().map(p=>({...p,kind:'nr'}))];
function transform(layout,f){
 return {mc:layout.mc.map(r=>r.map(f)),nr:layout.nr.map(r=>r.map(f))};
}
export function pairLayouts(key,student,details={}){
 if(!key||!student||!key.mc.length||!student.mc.length||key.nr.length!==student.nr.length||key.mc.length!==student.mc.length)return null;
 const pairs=[],target=groups(student);
 for(const [i,row] of groups(key).entries()){
  if(row.length!==target[i].length){details.reason='choice-count';return null;}
  row.forEach((p,j)=>pairs.push({row:String(i),from:p,to:target[i][j]}));
 }
 const r=med(target.flat().map(p=>p.radius));
 const fit=fitGridAffine(pairs,{tolerance:.68*r});
 details.pairs=pairs.length;
 if(fit.status!=='fit'){details.reason=fit.status;return null;}
 Object.assign(details,{rms:fit.heldOut.rms,inliers:fit.inliers,held:fit.heldOut.total,supported:fit.heldOut.supported});
 if(fit.heldOut.rms>.42*r){details.reason='held-error';return null;}
 if(fit.inliers<.97*pairs.length){details.reason='low-support';return null;}
 return fit;
}
// The registration landmarks come from this page's visible circles alone.
export function register(layout,points){
 if(!layout||!points.length)return null;
 const rows=groups(layout),sites=rows.flat(),pairs=[],used=new Set();
 let sparse=0;
 if(!sites.length)return null;
 const r=med(sites.map(p=>p.radius));
 for(const [i,row] of rows.entries()){
  let count=0;
  for(const p of row){
   const q=nearest(points,p,1.32*r);
   if(!q||used.has(q)||Math.abs(q.radius-p.radius)>.42*p.radius)continue;
   used.add(q);count++;
   pairs.push({row:String(i),from:p,to:q});
  }
  if(count<row.length*.55&&(row.length>5||++sparse>1))return null;
 }
 if(pairs.length<.87*sites.length)return null;
 const fit=fitGridAffine(pairs,{tolerance:.43*r});
 if(fit.status!=='fit'||fit.heldOut.rms>.29*r||fit.inliers<.93*pairs.length)return null;
 const m=fit.matrix;
 if(Math.abs(m[0]-1)>.025||Math.abs(m[4]-1)>.025||Math.abs(m[1])>.025||Math.abs(m[3])>.025)return null;
 // A second printed response lane is positive evidence of a different form.
 const extra=rowCandidates(points).filter(row=>row.points.every(p=>!nearest(sites,applyAffineInverse(m,p),r)));
 if(extra.some((q,i)=>extra.slice(i+1).some(t=>Math.abs(t.x-q.x)<r&&Math.abs(t.y-q.y)>2*r)))return null;
 const projected=transform(layout,p=>{
  const v=applyAffine(m,p),q=nearest(points,v,.45*r);
  return q&&Math.abs(q.radius-p.radius)<.38*p.radius?{...q,projected:false}:{...v,radius:p.radius,projected:true};
 });
 return {layout:projected,held:fit.heldOut,anchors:pairs.length,matrix:m,sparse};
}
function applyAffineInverse(m,p){
 const x=p.x-m[2],y=p.y-m[5],d=m[0]*m[4]-m[1]*m[3];
 return {x:(m[4]*x-m[1]*y)/d,y:(m[0]*y-m[3]*x)/d};
}
export function sample(g,p,kind='mc'){
 const r=p.radius;
 if(rim(g,p)<18||p.x<r||p.y<r||p.x+r>=g.width||p.y+r>=g.height)return null;
 let n=0,dark=0;
 const size=r*(kind==='nr' ? .76 : .62);
 for(let j=-Math.ceil(size);j<=size;j++)for(let i=-Math.ceil(size);i<=size;i++)if(i*i+j*j<=size*size){
  n++;if(at(g,Math.round(p.x)+i,Math.round(p.y)+j)<145)dark++;
 }
 return dark/n;
}
export function choose(scores,kind){
 if(scores.some(x=>x===null))return {reason:'missing'};
 const ranked=scores.map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score);
 const [a,b]=ranked,mc=kind==='mc';
 const low=mc ? .13 : .43,high=mc ? .52 : .55;
 if(b.score>=high)return {reason:'multiple'};
 if(a.score<=low)return {value:' '};
 if(a.score<high||b.score>low||a.score-b.score<.15)return {reason:'uncertain'};
 return {value:mc?'ABCDE'[a.i]:a.i===10?'.':String(a.i)};
}
// Estimate preprinted digit density from the lighter same-symbol sites
// on this page. A second aperture measures greyscale ink, including pencil.
function spatialRead(g,groups){
 const bank=new Map();
 for(const col of groups.flat())for(const c of col){
  if(c.score===null||c.p.projected)continue;
  const {x,y,radius}=c.p,r=.68*radius;
  let ink=0,n=0;
  for(let j=-Math.floor(r);j<=r;j++)for(let i=-Math.floor(r);i<=r;i++){
   if(i*i+j*j>r*r)continue;
   ink+=1-at(g,Math.round(x)+i,Math.round(y)+j)/255;n++;
  }
  c.mean=ink/n;
  if(!bank.has(c.symbol))bank.set(c.symbol,[]);
  bank.get(c.symbol).push(c);
 }
 for(const peers of bank.values()){
  for(const c of peers){
   const others=peers.filter(p=>p!==c&&p.score<=.43);
   if(others.length<2)continue;
   const baseline=k=>{
    const v=others.map(p=>p[k]).sort((a,b)=>a-b);
    return (v[0]+v[1])/2;
   };
   c.local=c.mean-baseline('mean');
   c.x=c.score-baseline('score');
   c.delta={signal:c.x,spread:Math.abs(c.local-c.x)};
  }
 }
 return lowerTailNoise(groups.flat(2).map(c=>c.x));
}
function readColumn(col,noise){
 const fractions=col.map(c=>c.score),first=choose(fractions,'nr');
 const out={...first,fractions};
 if(first.reason!=='uncertain')return out;
 if(!Number.isFinite(noise)||col.some(c=>!c.delta))return {...out,veto:'insufficient controls'};
 const a=adaptiveApertureGroup(col,noise,.18);
 const b=candidateSlot(col.map(c=>({symbol:c.symbol,signal:c.local,
  state:c.local>=.18?'filled':c.local<.12?'unfilled':'uncertain'})));
 out.spatial={noise,binary:col.map(c=>c.x),gray:col.map(c=>c.local),
  adaptive:a.symbol??a.status,local:b.symbol??b.status};
 const top=col.find(c=>c.symbol===a.symbol);
 if(a.status!=='single'||b.status!=='single'||a.symbol!==b.symbol||
    top.score!==Math.max(...fractions)||top.x<5*noise||
    col.some(c=>c!==top&&(c.x>=.12||c.score>=.55)))return {...out,veto:'insufficient separation or disagreement'};
 return {value:a.symbol,method:'adaptive-spatial',fractions,spatial:out.spatial};
}
export function measure(g,layout,{student=true}={}){
 const mc=layout.mc.map(row=>readMc(g,row));
 calibratePencil(g,layout,mc);
 const groups=layout.nr.map(cells=>[0,1,2,3].map(j=>{
  const col=Array.from({length:10},(_,i)=>cells[2+4*i+j]);
  if(j===1||j===2)col.push(cells[j-1]);
  return col.map((p,i)=>({p,symbol:i===10?'.':String(i),score:sample(g,p,'nr')}));
 }));
 const noise=student?spatialRead(g,groups):null;
 const nr=groups.map(cols=>{
  const slots=cols.map(col=>readColumn(col,noise));
  const value=slots.map(s=>s.value??'?').join('');
  const reason=slots.find(s=>s.reason)?.reason;
  if(reason)return {reason,slots};
  if(value!=='    '&&!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(value))return {reason:'format',slots};
  return {value,slots,recovered:slots.some(s=>s.method)};
 });
 return {mc,nr};
}

// Sample question-number print outside the bubbles. Compare against other
// pages only. A single damaged patch cannot establish or veto identity.
export function printWindows(g,layout){
 return layout.mc.map(row=>{
  const p=row[0],dx=row[1].x-p.x;
  const window=new Uint8Array(24*14);
  for(let y=0;y<14;y++)for(let x=0;x<24;x++){
   const u=p.x+(x-32)*dx/20,v=p.y+(y-7)*dx/20;
   window[y*24+x]=Number(Math.min(at(g,u,v),at(g,u+1,v),at(g,u,v+1),at(g,u+1,v+1))<155);
  }
  return window;
 });
}
function similar(a,b){
 const na=a.reduce((n,v)=>n+v,0),nb=b.reduce((n,v)=>n+v,0);
 if(Math.min(na,nb)<8||Math.max(na,nb)>180)return false;
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  let hits=0;
  for(let j=0;j<a.length;j++)if(a[j]&&j%24+dx>=0&&j%24+dx<24&&b[j+dy*24+dx])hits++;
  if(2*hits>=.69*(na+nb))return true;
 }
 return false;
}
export function verifyPrint(windows,peers){
 if(peers.length<2)return false;
 const matches=windows.map((w,i)=>peers.filter(p=>similar(w,p[i])).length>=Math.max(2,Math.ceil(peers.length*.55)));
 const split=Math.ceil(matches.length/2);
 return matches.filter(Boolean).length>=Math.max(4,Math.ceil(matches.length*.7))&&
  [matches.slice(0,split),matches.slice(split)].every(a=>a.filter(Boolean).length>=a.length*.5);
}

// Measure paper around the ring. A deep black floor on the contrast keeps
// pale erasure residue from being stretched to resemble a dark stroke.
function features(gray,p){
 const paper=[],rim=[];
 for(let i=0;i<32;i++){
  const angle=i*Math.PI/16,x=Math.cos(angle)*p.radius,y=Math.sin(angle)*p.radius;
  const at=t=>grayAt(gray,p.x+t*x,p.y+t*y);
  paper.push(at(1.18));
  rim.push(Math.min(at(.8),at(.9),at(1),at(1.1)));
 }
 if(![...paper,...rim].every(Number.isFinite))return null;
 const sort=(a,b)=>a-b;
 const background=paper.sort(sort)[23],contrast=background-rim.sort(sort)[15];
 if(background<185||contrast<70)return null;
 const c={quality:{usable:true,background,contrast:Math.max(215,contrast)},evidence:{source:p,sourceRadius:p.radius}};
 const f=spatialMcFeatures(gray,c);
 return f?{...c,score:f.mean,f}:null;
}
export function readMc(gray,row){
 const scores=row.map(p=>sample(gray,p)),first=choose(scores,'mc');
 const base={...first,scores,method:first.reason??(first.value===' '?'blank':'direct')};
 if(first.reason!=='uncertain')return base;
 const choices=row.map((p,i)=>{
  const f=features(gray,p);
  return f?{...f,symbol:'ABCDE'[i],fraction:scores[i]}:null;
 });
 if(choices.includes(null))return base;
 base.ink=choices.map(c=>({mean:c.score,coverage:c.f.coverage20}));
 const [a,b]=[...choices].sort((x,y)=>y.score-x.score);
 if(a.fraction!==Math.max(...scores))return base;
 const reading={choices,review:true,reasons:['competing-mark']};
 const recovery=evaluateMcRecovery(gray,reading,null);
 const qualified=qualifyMcRecovery(recovery,reading);
 const recovered=method=>({value:a.symbol,method,scores,ink:base.ink,recovered:true});
 if(qualified.accepted&&a.fraction>=.65&&choices.every(c=>c===a||c.fraction<.55*a.fraction))
  return recovered(qualified.method);
 // Require isolation and broad coverage, including on light pencil.
 if(b.score>.085||a.score-b.score<.29||a.score<.36||a.fraction<.25||
    choices.some(c=>c!==a&&(c.fraction>.10||c.f.coverage20>.16)))return base;
 if(a.f.coverage20>=.88)return recovered('broad-fill');
 if(a.f.coverage20>=.60&&a.f.coverage50>=.32&&a.f.coverage75>=.08)
  return recovered('partial-fill');
 return base;
}

// Estimate the paper floor and typical pencil density only from decisive
// rows on this same sheet. Each uncertain row is excluded from calibration.
export function pencilDecision(q,floor,typical){
 if(q.reason!=='uncertain'||!q.ink||!Number.isFinite(typical)||!Number.isFinite(floor)||floor>.065)return null;
 const ranked=q.ink.map((c,i)=>({...c,i})).sort((a,b)=>b.mean-a.mean);
 const [a,b]=ranked;
 const isolated=floor<=.025&&a.coverage>=.82&&q.scores[a.i]>=.40&&
  ranked.slice(1).every(c=>c.mean<=.03&&c.coverage<=.04&&q.scores[c.i]<=.02);
 const threshold=isolated?floor+.35*(typical-floor):typical*.40;
 if(a.mean<Math.max(.265,floor+.23,threshold)||a.coverage<.80||
    q.scores[a.i]<.34||b.mean>Math.max(.05,2*floor)||a.mean-b.mean<.24||
    ranked.slice(1).some(c=>c.coverage>.12||q.scores[c.i]>.06))return null;
 return {...q,value:'ABCDE'[a.i],reason:undefined,method:a.mean<typical*.40?'isolated-pencil':'page-pencil',recovered:true};
}
export function calibratePencil(g,layout,mc){
 if(!mc.some(q=>q.reason==='uncertain'))return;
 const dark=[],paper=[];
 mc.forEach((q,i)=>{
  if(q.method!=='direct')return;
  const j='ABCDE'.indexOf(q.value),fs=layout.mc[i].map(p=>features(g,p));
  if(fs.some(f=>!f)||fs[j].f.coverage20<.8)return;
  dark.push(fs[j].score);fs.forEach((f,k)=>{if(k!==j)paper.push(f.score);});
 });
 if(dark.length<6)return;
 const floor=med(paper),typical=med(dark);
 mc.forEach((q,i)=>{
  if(q.reason==='uncertain'){
   mc[i]={...(pencilDecision(q,floor,typical)??q),calibration:{floor,typical,controls:dark.length}};
  }
 });
}

// A small loop in a question number one pitch before option A can
// suppress a whole row on both forms. Restore only interior holes with
// four observed, unused sites and no full-sized fifth option on either side.
export function numberedLayout(points,counts){
 const layout=structure(points);
 if(!layout)return layout;
 const used=new Set([...layout.mc.flat(),...layout.nr.flat()]);
 const rows=[];
 for(const [i,a] of layout.mc.entries()){
  rows.push(a);
  const b=layout.mc[i+1];
  if(a.length!==4||b?.length!==4)continue;
  const r=med(a.map(p=>p.radius)),dx=a[1].x-a[0].x;
  const gap=b[0].y-a[0].y;
  if(gap<2*dx||b.some((p,j)=>Math.abs(p.x-a[j].x)>.5*r))continue;
  const lane=layout.mc.filter(row=>row.length===4&&Math.abs(row[0].x-a[0].x)<.5*r);
  if(lane.slice(1).filter((row,j)=>Math.abs(row[0].y-lane[j][0].y-gap/2)<.4*r).length<3)continue;
  const predicted=a.map((p,j)=>({x:(p.x+b[j].x)/2,y:(p.y+b[j].y)/2}));
  const near=p=>points.filter(q=>dist(q,p)<.16*dx);
  const before=near({...predicted[0],x:predicted[0].x-dx});
  if(before.length!==1||used.has(before[0])||before[0].radius>=.75*r||
     near({...predicted[3],x:predicted[3].x+dx}).length)continue;
  const hits=predicted.map(near);
  if(hits.some(list=>list.length!==1||used.has(list[0])||Math.abs(list[0].radius-r)>.16*r))continue;
  const row=hits.flat();
  rows.push(row);row.forEach(p=>used.add(p));
  counts.numberedRows++;
 }
 return {...layout,mc:rows};
}

// Peer agreement tests recurring print, never the answer pattern or key.
export function peerEvidence(windows,peers){
 if(peers.length<2||!windows.length)return 'inconclusive';
 const usable=w=>w&&similar(w,w);
 const need=Math.max(2,Math.ceil(peers.length*.55));
 let reliable=0,different=0;
 for(const [i,w] of windows.entries()){
  const candidates=peers.map(p=>p[i]).filter(usable);
  const ref=candidates.find(a=>candidates.filter(b=>similar(a,b)).length>=need);
  if(!ref)continue;
  reliable++;
  if(!usable(w)||!similar(ref,w))different++;
 }
 if(reliable>=4&&different>=Math.max(3,Math.ceil(reliable*.30)))return 'inspect';
 if(verifyPrint(windows,peers))return 'consistent';
 // No majority can also mean two equally sized form groups.
 const meaningful=windows.filter(usable).length;
 if(meaningful>=4&&peers.filter(p=>p.filter(usable).length>=4).length>=2)return 'inspect';
 return 'inconclusive';
}
