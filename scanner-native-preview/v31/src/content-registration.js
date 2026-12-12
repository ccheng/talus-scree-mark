// Bounded print-content transform relative to measured paper. This is a
// proposal, not a registration authorization. No per-question warping.
import {pageRingCandidates} from './profile-authoring.js';
import {project} from './projective.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const choices=b=>b.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices));
const span=(a,k)=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]));
const range=(a,b,step)=>Array.from({length:Math.round((b-a)/step)+1},(_,i)=>a+i*step);
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
function registrationSites(block, scannerKey) {
 const tagged=(point,hold)=>({...point,block:block.id,kind:block.kind,hold});
 if(!scannerKey)return choices(block).map((point,i)=>tagged(point,i%3===0));
 // Keep entire rows out of the key fit. Looking at another bubble in the
 // same row would not test a possible one-row shift.
 return block.items.flatMap((item,index)=>item.kind==='mc'
  ? item.choices.map(point=>tagged(point,index%3===1))
  : item.slots.flatMap(slot=>slot.choices.map(point=>tagged(point,Number(point.symbol)%3===1))));
}
export function contentPoseCandidates(profile,observed,{scannerKey=false}={}){
 const blocks=profile.components;
 // The original photo fit needs two independently supported blocks per response type.
 if(scannerKey ? blocks.length<2||observed.length<20||observed.length>=800 :
    blocks.filter(b=>b.kind==='mc').length<2||blocks.filter(b=>b.kind==='nr').length<2||observed.length<30||observed.length>=480)return [];
 const sites=blocks.flatMap(block=>registrationSites(block,scannerKey));
 const train=sites.filter(s=>!s.hold),hold=sites.filter(s=>s.hold);
 const width=span(sites,'x'),height=span(sites,'y');
 if(width<profile.page.width*(scannerKey?.16:.30)||height<profile.page.height*(scannerKey?.08:.12))return [];
 const cx=median(sites.map(s=>s.x)),cy=median(sites.map(s=>s.y));
 const bins=new Map(),bin=7,key=(x,y)=>x+','+y;
 for(const p of observed){const k=key(Math.floor(p.x/bin),Math.floor(p.y/bin));if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p);}
 function nearest(x,y,r,tol){let best=tol*tol,found=null;const X=Math.floor(x/bin),Y=Math.floor(y/bin),n=Math.ceil(tol/bin);for(let j=Y-n;j<=Y+n;j++)for(let i=X-n;i<=X+n;i++)for(const p of bins.get(key(i,j))??[]){if(p.radius<r*.55||p.radius>r*1.8)continue;const d=(p.x-x)**2+(p.y-y)**2;if(d<best){best=d;found=p;}}return found?{p:found,d:best}:null;}
 const map=(s,t)=>({x:cx+(s.x-cx)*t.sx+t.dx,y:cy+(s.y-cy)*t.sy+t.dy});
 function associate(sites,t,tol){const used=new Map();for(const s of sites){const p=map(s,t),q=nearest(p.x,p.y,s.radius*Math.sqrt(t.sx*t.sy),tol);if(q&&(!used.has(q.p)||used.get(q.p).d>q.d))used.set(q.p,{s,...q});}return [...used.values()];}
 const scouts=blocks.flatMap(b=>{const a=train.filter(s=>s.block===b.id);return a.filter((_,i)=>i%Math.max(1,Math.ceil(a.length/7))===0);});
 const best=[];
 const scales=scannerKey?range(.72,1.32,.04):range(.90,1.10,.04);
 const offsetsX=scannerKey?range(-75,75,5):range(-28,28,4),offsetsY=scannerKey?range(-95,95,5):range(-44,44,4);
 const shortlist=scannerKey?40:24,scoutTolerance=scannerKey?6.25:4.8,scoutScoreScale=scannerKey?52:36;
 for(const sx of scales)for(const sy of scales){
  if(scannerKey&&Math.max(sx,sy)>1.32*Math.min(sx,sy))continue;
  const radiusScale=Math.sqrt(sx*sy);
  for(const dx of offsetsX)for(const dy of offsetsY){
   const t={sx,sy,dx,dy};let score=0;
   for(const s of scouts){const p=map(s,t),q=nearest(p.x,p.y,s.radius*radiusScale,scoutTolerance);if(q)score+=1-q.d/scoutScoreScale;}
   if(score<scouts.length*.26||best.length>=shortlist&&score<=best.at(-1).score)continue;
   best.push({...t,score});best.sort((a,b)=>b.score-a.score);if(best.length>shortlist)best.pop();
  }
 }
 function regress(matches,k,c){const a=matches.map(q=>q.s[k]-c),b=matches.map(q=>q.p[k]-c);const mx=a.reduce((s,v)=>s+v,0)/a.length,my=b.reduce((s,v)=>s+v,0)/b.length;const v=a.reduce((s,x)=>s+(x-mx)**2,0);const slope=a.reduce((s,x,i)=>s+(x-mx)*(b[i]-my),0)/v;return [slope,my-slope*mx];}
 const valid=t=>scannerKey
  ? [t.sx,t.sy].every(s=>s>=.70&&s<=1.34)&&Math.max(t.sx,t.sy)<=1.32*Math.min(t.sx,t.sy)&&Math.abs(t.dx)<=80&&Math.abs(t.dy)<=100
  : [t.sx,t.sy].every(s=>s>=.88&&s<=1.12)&&Math.abs(t.dx)<=32&&Math.abs(t.dy)<=48;
 const supported=(subset,matches)=>matches.length>=.72*subset.length&&blocks.every(({id})=>{
  const count=subset.filter(s=>s.block===id).length;
  return count>=2&&matches.filter(q=>q.s.block===id).length>=Math.max(2,.64*count);
 });
 const out=[];
 for(let t of best){
  for(const tol of (scannerKey?[7.25,5.2,3.25]:[5.5,3.3,2.0])){const m=associate(train,t,tol);if(m.length<18)break;const [sx,dx]=regress(m,'x',cx),[sy,dy]=regress(m,'y',cy);const q={sx,sy,dx,dy};if(!valid(q))break;t=q;}
  if(!valid(t))continue;
  const tolerance=scannerKey?2.5:1.8;
  const training=associate(train,t,tolerance),held=associate(hold,t,tolerance);
  const coverage=a=>({width:span(a.map(q=>q.s),'x')/width,height:span(a.map(q=>q.s),'y')/height});
  const groups=(a,k)=>new Set(a.filter(q=>q.s.kind===k).map(q=>q.s.block)).size;
  if(scannerKey ? !supported(train,training)||!supported(hold,held) ||
    [training,held].some(a=>coverage(a).width<.80||coverage(a).height<.72) :
    training.length<24||held.length<12||[training,held].some(a=>groups(a,'mc')<2||groups(a,'nr')<2||coverage(a).width<.75||coverage(a).height<.65))continue;
  // The held-out sites are fixed before fitting. A single observed ring may not
  // support both sets. All blocks still must pass the independent raster gate.
  const used=new Set(training.map(q=>q.p));if(held.some(q=>used.has(q.p)))continue;
  const witnesses={fit:training.length,heldOut:held.length,fitCoverage:coverage(training),heldOutCoverage:coverage(held),maxHeldOutErrorPt:Math.max(...held.map(q=>Math.sqrt(q.d)))};
  const transform=[t.sx,0,cx*(1-t.sx)+t.dx,0,t.sy,cy*(1-t.sy)+t.dy,0,0,1];
  if(out.some(q=>Math.abs(q.transform[0]-transform[0])<.008&&Math.abs(q.transform[4]-transform[4])<.008&&Math.hypot(q.transform[2]-transform[2],q.transform[5]-transform[5])<2))continue;
  const score=training.length+held.length-(scannerKey?.2*(training.concat(held).reduce((s,q)=>s+q.d,0)/(tolerance*tolerance)):0);
  out.push({transform,witnesses,score,parameters:t});
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,6);
}
export function proposeContentPoses(gray,profile,seed){
 const all=profile.components.flatMap(choices);
 if(!all.length)return [];
 const x=Math.max(0,Math.min(...all.map(p=>p.x))-70),y=Math.max(0,Math.min(...all.map(p=>p.y))-85),right=Math.min(profile.page.width,Math.max(...all.map(p=>p.x))+70),bottom=Math.min(profile.page.height,Math.max(...all.map(p=>p.y))+85);
 const observed=pageRingCandidates(gray,seed,profile.page,{region:{x,y,width:right-x,height:bottom-y},minRadius:1.5,maxRadius:9,limit:480,printedCenters:true,markedCenters:true,fineOutlines:true});
 return contentPoseCandidates(profile,observed).map(q=>{
  const a=q.transform,matrix=[];
  for(let i=0;i<9;i+=3)matrix.push(seed[i]*a[0],seed[i+1]*a[4],seed[i]*a[2]+seed[i+1]*a[5]+seed[i+2]);
  return {...q,matrix};
 });
}
