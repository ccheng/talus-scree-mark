import {allSites,rim,register,verifyPrint} from '../../alberta-scanner-test/src/scanner-collective.js';
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
export function recover(l,pts){
 const sites=allSites(l),pairs=[];
 for(const a of sites)for(const b of pts){
  const x=b.x-a.x,y=b.y-a.y;
  if(Math.max(Math.abs(x),Math.abs(y))<=34&&Math.abs(a.radius-b.radius)<=3)pairs.push({x,y,a,b});
 }
 // Cluster offsets within four pixels, then refine from unique correspondences.
 const modes=[];
 for(const p of pairs){
  if(modes.some(m=>Math.hypot(m.x-p.x,m.y-p.y)<1))continue;
  const q=pairs.filter(t=>Math.hypot(t.x-p.x,t.y-p.y)<=4);
  if(new Set(q.map(t=>t.a)).size<.60*sites.length||new Set(q.map(t=>t.b)).size<.60*sites.length)continue;
  modes.push({x:median(q.map(t=>t.x)),y:median(q.map(t=>t.y)),n:q.length});
 }
 modes.sort((a,b)=>b.n-a.n);
 const best=modes[0];
 if(!best||modes.some(m=>m.n>=.8*best.n&&Math.hypot(m.x-best.x,m.y-best.y)>6))return null;
 const move=row=>row.map(p=>({...p,x:p.x+best.x,y:p.y+best.y}));
 const fit=register({mc:l.mc.map(move),nr:l.nr.map(move)},pts);
 if(!fit)return null;
 // Translations accepted only with local support across each block.
 if([...fit.layout.mc,...fit.layout.nr].some(row=>row.filter(p=>!p.projected).length<row.length*.6))return null;
 return {...fit,seed:[best.x,best.y]};
}
export function identity(windows,peers,key){
 if(!verifyPrint(windows,peers))return 'batch-print';
 if(!key)return 'unconfirmed';
 // A separate version region is required. No repeated student vote can replace it.
 if(key.ref.length<8||key.obs.length!==key.ref.length||key.obs.some(x=>x!==0&&x!==1))return 'unconfirmed';
 return key.obs.every((x,i)=>x===key.ref[i])?'matched':'version-conflict';
}
function density(g,p){
 if(rim(g,p)<18)return null;
 const paper=[],centre=[];
 const r=p.radius;
 for(let i=-Math.ceil(1.48*r);i<=1.48*r;i++)for(let j=-Math.ceil(1.48*r);j<=1.48*r;j++){
  const d=Math.hypot(i,j)/r;
  const v=g.values[Math.round(p.y+j)*g.width+Math.round(p.x+i)];
  if(d<.62)centre.push(v);
  if(d>1.28&&d<1.48)paper.push(v);
 }
 const bg=median(paper);
 if(!(bg>180))return null;
 return centre.filter(x=>bg-x>=50).length/centre.length;
}
function classify(scores,symbols){
 if(scores.includes(null))return '?';
 const filled=scores.map((s,i)=>s>=.55?symbols[i]:'').filter(Boolean);
 if(filled.length>1)return 'multiple';
 if(scores.some(s=>s>.16&&s<.55))return '?';
 return filled[0]??' ';
}
export function read(g,l){
 const mc=l.mc.map(row=>classify(row.map(p=>density(g,p)),'ABCDE'));
 // Same printed symbol across slots and panels supplies the lower quartile.
 const bank=new Map(),nr=l.nr.map(panel=>panel.map((p,i)=>{
  const symbol=i<2?'.':String(Math.floor((i-2)/4)),score=density(g,p);
  if(!bank.has(symbol))bank.set(symbol,[]);
  if(score!==null)bank.get(symbol).push(score);
  return {score,symbol,col:i<2?i+1:(i-2)%4};
 }));
 const adjusted=nr.map(panel=>[0,1,2,3].map(j=>{
  const col=panel.filter(p=>p.col===j);
  return classify(col.map(({score,symbol})=>{
   const a=bank.get(symbol).sort((x,y)=>x-y);
   const base=a[Math.floor(a.length/4)];
   if(score===null||a.length<3)return null;
   // A high apparent baseline may be repeated marks. Never subtract it as print.
   if(base>.5)return score>.8?score:null;
   return (score-base)/(1-base);
  }),col.map(p=>p.symbol));
 }).join(''));
 return {mc,nr:adjusted};
}
