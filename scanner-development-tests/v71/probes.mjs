import {allSites,register,rim} from '../../alberta-scanner-test/src/scanner-collective.js';
// Diagnostic seed only. Require distributed matches and rerun all normal fit checks.
export function shifted(l,pts){
 const sites=allSites(l),votes=new Map();
 for(const a of sites)for(const b of pts){
  const x=Math.round(b.x-a.x),y=Math.round(b.y-a.y);
  if(Math.max(Math.abs(x),Math.abs(y))>24||Math.abs(a.radius-b.radius)>3)continue;
  const k=x+','+y;
  votes.set(k,(votes.get(k)||0)+1);
 }
 const best=[...votes].sort((a,b)=>b[1]-a[1]);
 if(!best.length||best[0][1]<.6*sites.length||best[1]?.[1]>.8*best[0][1])return null;
 const [dx,dy]=best[0][0].split(',').map(Number);
 const move=row=>row.map(p=>({...p,x:p.x+dx,y:p.y+dy}));
 return register({mc:l.mc.map(move),nr:l.nr.map(move)},pts);
}
// Exploratory contrast baseline. Compare the centre to nearby paper.
export function contrast(g,row){
 const scores=row.map(p=>{
  if(rim(g,p)<18)return null;
  const bins=[[],[]];
  for(let x=-16;x<=16;x++)for(let y=-16;y<=16;y++){
   const r=Math.hypot(x,y)/p.radius;
   if(r<.55||r>1.3&&r<1.6)bins[Number(r>1)].push(g.values[(Math.round(p.y)+y)*g.width+Math.round(p.x)+x]);
  }
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  return mean(bins[1])-mean(bins[0]);
 });
 if(scores.some(x=>!Number.isFinite(x)||x>=20&&x<60))return '?';
 const picks=scores.flatMap((x,i)=>x>=60?['ABCDE'[i]]:[]);
 return picks.length>1?'multiple':picks[0]??' ';
}
