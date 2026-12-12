// Research-only bounded ring evidence. No truth or glyph identity in fitting.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const angles=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
export function ringEvidence(sample,p){
 const [x,y,r]=p;let score=0,inner=0;const quadrants=[0,0,0,0];
 for(const [i,[u,v]] of angles.entries()){
  const s=k=>sample(x+k*r*u,y+k*r*v);
  const ink=(s(.96)+s(1)+s(1.04))/3,out=(s(1.23)+s(1.36))/2,inside=(s(.68)+s(.78))/2;
  if(!Number.isFinite(ink+out+inside))return {valid:false,score:-1,quadrants,inner};
  if(out-ink>=24)quadrants[Math.floor(i/6)]++;
  if(inside-ink>=14)inner++;
  score+=clamp(out-ink,0,150)+.25*clamp(inside-ink,0,150);
 }
 score/=24;
 return {valid:Math.min(...quadrants)>=4&&inner>=10&&score>=28,score,quadrants,inner};
}
export function fitRing(sample,seed,anchor=seed,{missing=false}={}){
 if(seed.length!==3||!seed.every(Number.isFinite)||seed[2]<=0||anchor.length!==3||!anchor.every(Number.isFinite)||anchor[2]<=0)return {status:'invalid-seed'};
 const old=ringEvidence(sample,seed),limit=Math.min(1.5,.45*anchor[2]),rLimit=Math.min(1,.27*anchor[2]);
 const trials=[];
 function test(p){
  if(distance(p,anchor)>limit+.001||Math.abs(p[2]-anchor[2])>rLimit+.001||p[2]<=0||distance(p,seed)>Math.max(1.5,.65*seed[2])||p[2]<.6*seed[2]||p[2]>1.45*seed[2])return;
  const e=ringEvidence(sample,p);if(e.valid)trials.push({p,e,rank:e.score-2*distance(p,anchor)**2-2*(p[2]-anchor[2])**2});
 }
 test(seed);
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)test([anchor[0]+i*limit/2,anchor[1]+j*limit/2,anchor[2]+k*rLimit/2]);
 if(!trials.length)return {status:'no-measured-ring',old};
 trials.sort((a,b)=>b.rank-a.rank);
 const coarse=trials[0].p;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)test([coarse[0]+i*.15,coarse[1]+j*.15,coarse[2]+k*.12]);
 trials.sort((a,b)=>b.rank-a.rank);
 const best=trials[0];
 if(trials.some(q=>best.rank-q.rank<=4&&(distance(q.p,best.p)>.75||Math.abs(q.p[2]-best.p[2])>.65)))return {status:'ambiguous-fit',old,best:best.e};
 if(!missing&&best.e.score<old.score+10)return {status:'insufficient-gain',old,best:best.e};
 if(missing&&best.e.score<Math.max(35,old.valid?old.score:0))return {status:'weak-measured-ring',old,best:best.e};
 if(missing&&old.valid&&distance(seed,best.p)<.2&&Math.abs(seed[2]-best.p[2])<.2)return {status:'measured-seed',point:seed,evidence:old};
 return {status:'measured-fit',point:best.p,evidence:best.e,gain:best.e.score-old.score};
}
