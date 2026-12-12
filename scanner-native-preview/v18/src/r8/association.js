// R8g association: maximum cardinality then minimum distance, rectangular Hungarian.
import {candidateConflict} from './arbitration.js';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function minimumAssignment(cost){
 if(!cost.length||!cost[0].length)return [];
 const n=cost.length,m=cost[0].length;if(n>m)return minimumAssignment(Array.from({length:m},(_,j)=>Array.from({length:n},(_,i)=>cost[i][j]))).map(([j,i])=>[i,j]).sort((a,b)=>a[0]-b[0]);
 const u=new Float64Array(n+1),v=new Float64Array(m+1),p=new Int32Array(m+1),way=new Int32Array(m+1);
 for(let i=1;i<=n;i++){
  p[0]=i;let j0=0;const minv=new Float64Array(m+1).fill(Infinity),used=new Uint8Array(m+1);
  do{used[j0]=1;const i0=p[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=m;j++)if(!used[j]){const cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}
   for(let j=0;j<=m;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minv[j]-=delta;
   j0=j1;
  }while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);
 }
 return Array.from(p).flatMap((i,j)=>j&&i?[[i-1,j-1]]:[]).sort((a,b)=>a[0]-b[0]);
}
export function mappingContract(g){
 const a=g.points,sy=g.symbols??[];
 if(!a.length||a.some(p=>p.length!==3||!p.every(Number.isFinite)||p[2]<=0)||sy.length!==a.length)return false;
 if(g.kind===1)return [4,5].includes(a.length)&&sy.join('')==='ABCDE'.slice(0,a.length)&&a.every((p,i)=>!i||p[0]>a[i-1][0]);
 if(g.kind!==2||a.length!==42||g.slotCounts?.join(',')!=='10,11,11,10'||g.slotIds?.length!==4||new Set(g.slotIds).size!==4)return false;
 let pos=0,last=-Infinity;
 for(const [k,n] of g.slotCounts.entries()){
  const q=a.slice(pos,pos+n).map((p,j)=>[p,sy[pos+j]]).sort((a,b)=>a[0][1]-b[0][1]);
  if(q.map(z=>z[1]).join('')!==((k===1||k===2)?'.':'')+'0123456789')return false;
  const xs=q.map(z=>z[0][0]).sort((a,b)=>a-b),x=(xs[(n-1)>>1]+xs[n>>1])/2;if(x<=last)return false;last=x;pos+=n;
 }
 return true;
}
export function associate(a,b,partial=true){
 if(a.kind!==b.kind||!a.points.length||!b.points.length)return null;
 const x=a.points,y=b.points;
 if(a.kind===1&&x.length!==y.length||a.kind===2&&(![40,42].includes(x.length)||y.length!==42)||!partial&&x.length!==y.length)return null;
 const d=x.map(p=>y.map(q=>dist(p,q))),lim=y.map(q=>Math.max(1.25,.65*q[2])),cost=d.map(row=>row.map((z,j)=>z<=lim[j]?z:1e6+z));
 const good=minimumAssignment(cost).filter(([i,j])=>d[i][j]<=lim[j]).map(([i,j])=>d[i][j]);
 const n=good.length;
 if(a.kind===1||!partial){if(n!==x.length||n!==y.length)return null;}else if(n<.9*x.length||n<.9*y.length)return null;
 return {n,mean:good.reduce((s,z)=>s+z,0)/n,max:Math.max(...good)};
}
function residual(g,tokens){
 const a=g.points,b=tokens.map(t=>[t.x,t.y,t.radius]);
 if(!b.length)return [0,1e9];
 // Restrict to tokens within admissible edges. Other columns have only
 // forbidden costs and cannot change maximum valid assignment.
 const near=b.filter(q=>a.some(p=>dist(p,q)<=Math.max(1.25,.65*p[2])));
 if(!near.length)return [0,1e9];
 const d=a.map(p=>near.map(q=>dist(p,q))),lim=a.map(p=>Math.max(1.25,.65*p[2]));
 const good=minimumAssignment(d.map((row,i)=>row.map(z=>z<=lim[i]?z:1e6+z))).filter(([i,j])=>d[i][j]<=lim[i]).map(([i,j])=>d[i][j]);
 return [good.length/a.length,good.length?good.reduce((s,z)=>s+z,0)/good.length:1e9];
}
const bounds=g=>{const x=Math.min(...g.points.map(p=>p[0]-p[2])),y=Math.min(...g.points.map(p=>p[1]-p[2])),r=Math.max(...g.points.map(p=>p[0]+p[2])),b=Math.max(...g.points.map(p=>p[1]+p[2]));return {x,y,width:r-x,height:b-y};};
const overlap=(a,b)=>!a||!b||a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
export const locked=(g,locks)=>locks.some(l=>overlap(l,bounds(g)));
const compare=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;};
export function representation(selected,native,tokens,locks){
 const options=selected.map((g,i)=>native.flatMap((b,j)=>{
  if(!mappingContract(b)||locked(g,locks)||locked(b,locks)||selected.some((o,k)=>k!==i&&candidateConflict(b,o)))return [];
  const m=associate(g,b);if(!m)return [];
  const [support,err]=residual(b,tokens),isNative=b.origin==='native',frame=b.kind===2&&b.frames?.length===4&&b.frames.every(Boolean)&&isNative;
  return [{j,b,m,rank:[+!!frame,support,-err,+isNative]}];
 }));
 const result=selected.slice(),used=new Set(),audit=[];
 for(const [i,raw] of options.entries()){
  const choices=raw.filter(q=>options.filter(v=>v.some(t=>t.j===q.j)).length===1).sort((a,b)=>compare(b.rank,a.rank)||b.m.n-a.m.n||a.m.mean-b.m.mean||a.j-b.j);
  if(!choices.length){audit.push('no-unique-representation');continue;}
  const first=choices[0];
  if(used.has(first.j)||result.some((o,k)=>k!==i&&candidateConflict(first.b,o))){audit.push('peer-conflict');continue;}
  if(choices.slice(1).some(q=>compare(q.rank,first.rank)===0&&(!associate(first.b,q.b,false)||associate(first.b,q.b,false).max>.35||first.b.symbols.join('')!==q.b.symbols.join('')))){audit.push('ambiguous-representation');continue;}
  used.add(first.j);result[i]=first.b;audit.push('native-associated');
 }
 return {groups:result,audit};
}
export function lockedAlternatives(selected,groups,native,locks){
 const options=selected.map((g,i)=>g.kind!==2?[]:native.flatMap((b,j)=>mappingContract(b)&&b.kind===2&&associate(g,b)&&!selected.some((o,k)=>k!==i&&candidateConflict(b,o))?[{b,j}]:[]));
 return groups.map((g,i)=>{
  if(g.kind!==2||!locked(g,locks)||mappingContract(g))return null;
  const unique=options[i].filter(q=>options.filter(z=>z.some(t=>t.j===q.j)).length===1&&!groups.some((o,k)=>k!==i&&candidateConflict(q.b,o)));
  return unique.length===1?unique[0].b:null;
 });
}
