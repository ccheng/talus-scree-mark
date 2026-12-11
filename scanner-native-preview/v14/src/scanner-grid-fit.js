function median(a){const b=[...a].sort((x,y)=>x-y);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:NaN;}

function solve3(matrix,target){
 const a=matrix.map((r,i)=>[...r,target[i]]);
 for(let k=0;k<3;k++){
  let p=k;for(let i=k+1;i<3;i++)if(Math.abs(a[i][k])>Math.abs(a[p][k]))p=i;
  if(Math.abs(a[p][k])<1e-9)return null;
  [a[k],a[p]]=[a[p],a[k]];
  const d=a[k][k];for(let j=k;j<=3;j++)a[k][j]/=d;
  for(let i=0;i<3;i++)if(i!==k){const m=a[i][k];for(let j=k;j<=3;j++)a[i][j]-=m*a[k][j];}
 }
 return a.map(r=>r[3]);
}

function affineLeastSquares(pairs){
 if(pairs.length<3)return null;
 const cx=pairs.reduce((s,p)=>s+p.from.x,0)/pairs.length,cy=pairs.reduce((s,p)=>s+p.from.y,0)/pairs.length;
 const scale=Math.max(1,...pairs.map(p=>Math.hypot(p.from.x-cx,p.from.y-cy)));
 const A=Array.from({length:3},()=>[0,0,0]),bx=[0,0,0],by=[0,0,0];
 for(const p of pairs){const q=[(p.from.x-cx)/scale,(p.from.y-cy)/scale,1];
  for(let i=0;i<3;i++){bx[i]+=q[i]*p.to.x;by[i]+=q[i]*p.to.y;for(let j=0;j<3;j++)A[i][j]+=q[i]*q[j];}
 }
 const x=solve3(A,bx),y=solve3(A,by);if(!x||!y)return null;
 const m=[x[0]/scale,x[1]/scale,x[2]-(x[0]*cx+x[1]*cy)/scale,y[0]/scale,y[1]/scale,y[2]-(y[0]*cx+y[1]*cy)/scale,0,0,1];
 // Scanner grids must preserve handedness and not collapse.
 const det=m[0]*m[4]-m[1]*m[3],sx=Math.hypot(m[0],m[3]),sy=Math.hypot(m[1],m[4]);
 if(!m.every(Number.isFinite)||sx<.25||sy<.25||sx>4||sy>4||det<.65*sx*sy)return null;
 return m;
}

export function applyAffine(m,p){return {x:m[0]*p.x+m[1]*p.y+m[2],y:m[3]*p.x+m[4]*p.y+m[5]};}

function residual(m,p){const q=applyAffine(m,p.from);return Math.hypot(q.x-p.to.x,q.y-p.to.y);}

function robustFit(pairs,tolerance){
 let best=null;
 function consider(m){if(!m)return;const inliers=pairs.filter(p=>residual(m,p)<=tolerance);
  const error=inliers.reduce((s,p)=>s+residual(m,p)**2,0);
  if(!best||inliers.length>best.inliers.length||inliers.length===best.inliers.length&&error<best.error)best={m,inliers,error};
 }
 consider(affineLeastSquares(pairs));
 // Bounded deterministic three-site hypotheses, independent of mark intensity.
 const count=Math.min(24,pairs.length);
 const sample=Array.from({length:count},(_,i)=>pairs[Math.round(i*(pairs.length-1)/Math.max(1,count-1))]);
 for(let i=0;i<count-2;i++)for(let j=i+1;j<count-1;j++)for(let k=j+1;k<count;k++)consider(affineLeastSquares([sample[i],sample[j],sample[k]]));
 if(!best||best.inliers.length<Math.ceil(.75*pairs.length))return null;
 for(let i=0;i<3;i++){
  const m=affineLeastSquares(best.inliers);if(!m)break;
  const inliers=pairs.filter(p=>residual(m,p)<=tolerance);
  if(inliers.length<Math.ceil(.75*pairs.length))break;
  best={m,inliers,error:inliers.reduce((s,p)=>s+residual(m,p)**2,0)};
 }
 return best;
}

export function fitGridAffine(pairs,{tolerance=1.5}={}){
 if(!Array.isArray(pairs)||pairs.length<9||pairs.length>256||!Number.isFinite(tolerance)||tolerance<=0||
    pairs.some(p=>typeof p.row!=='string'||!p.from||!p.to||![p.from.x,p.from.y,p.to.x,p.to.y].every(Number.isFinite)))return {status:'insufficient-evidence'};
 const rows=[...new Set(pairs.map(p=>p.row))];
 if(rows.length<3)return {status:'insufficient-rows'};
 const heldRows=new Set(rows.filter((_,i)=>i%3===1)),train=pairs.filter(p=>!heldRows.has(p.row)),held=pairs.filter(p=>heldRows.has(p.row));
 const first=robustFit(train,tolerance);
 if(!first)return {status:'fit-failed'};
 const supported=(m,sites)=>sites.filter(p=>residual(m,p)<=tolerance);
 const check=(m,sites)=>[...new Set(sites.map(p=>p.row))].every(row=>{
  const group=sites.filter(p=>p.row===row);
  return supported(m,group).length>=Math.ceil(.75*group.length);
 });
 const heldInliers=supported(first.m,held);
 if(heldInliers.length<Math.ceil(.75*held.length)||!check(first.m,held)||!check(first.m,train))return {status:'held-out-contradiction'};
 const final=affineLeastSquares([...first.inliers,...heldInliers]);
 if(!final||!check(final,pairs))return {status:'fit-failed'};
 const inliers=supported(final,pairs);
 if(inliers.length<Math.ceil(.85*pairs.length))return {status:'fit-failed'};
 return {status:'fit',matrix:final,tolerance,heldOut:{total:held.length,supported:heldInliers.length,rms:Math.sqrt(heldInliers.reduce((s,p)=>s+residual(first.m,p)**2,0)/heldInliers.length)},inliers:inliers.length,total:pairs.length,outliers:pairs.flatMap((p,i)=>residual(final,p)>tolerance?[i]:[])};
}

export function matchNumberedMc(studentBlocks,observedRows,page){
 const fail=(reason,details={})=>({status:'unresolved',reason,...details});
 const expected=studentBlocks.filter(b=>b.kind==='mc').flatMap(b=>b.items);
 if(!expected.length||expected.some(i=>!/^MC[1-9][0-9]*$/.test(i.id)||![4,5].includes(i.choices?.length)||i.choices.some((p,j)=>![p.x,p.y,p.radius].every(Number.isFinite)||p.radius<=0||j&&p.x<=i.choices[j-1].x)))return fail('unsupported-student-mc');
 const ids=new Set(expected.map(i=>i.id));
 if(ids.size!==expected.length)return fail('duplicate-student-identity');
 const byId=new Map();
 for(const row of observedRows){
  if(!Number.isSafeInteger(row.number)||row.number<1||!Array.isArray(row.points)||![4,5].includes(row.points.length))continue;
  if(row.points.filter(p=>p.observed).length<row.points.length-1)continue;
  const id='MC'+row.number;
  if(!ids.has(id))return fail('unexpected-key-question',{id});
  if(byId.has(id))return fail('duplicate-key-question',{id});
  if(row.points.some((p,j)=>![p.x,p.y].every(Number.isFinite)||p.observed&&(!Number.isFinite(p.radius)||p.radius<=0)||j&&p.x<=row.points[j-1].x))return fail('invalid-key-row',{id});
  byId.set(id,row);
 }
 const missing=expected.filter(i=>!byId.has(i.id)).map(i=>i.id);
 if(missing.length)return fail('missing-key-question',{missing});
 const blocks=[];
 for(const block of studentBlocks.filter(b=>b.kind==='mc')){
  const pairs=[];
  for(const item of block.items){
   const row=byId.get(item.id);
   if(row.points.length!==item.choices.length)return fail('choice-count-mismatch',{id:item.id});
   for(let j=0;j<row.points.length;j++)if(row.points[j].observed)pairs.push({row:item.id,from:item.choices[j],to:row.points[j]});
  }
  const tolerance=Math.max(.6,Math.min(2,median(pairs.map(p=>p.to.radius))*.65));
  const fit=fitGridAffine(pairs,{tolerance});
  if(fit.status!=='fit')return fail(fit.status,{block:block.id,fit});
  const radius=median(pairs.map(p=>p.to.radius));
  const items=block.items.map(item=>({id:item.id,kind:'mc',choices:item.choices.map((c,j)=>{
   const observed=byId.get(item.id).points[j],predicted=applyAffine(fit.matrix,c);
   const measured=observed.observed&&Math.hypot(observed.x-predicted.x,observed.y-predicted.y)<=tolerance;
   const p=measured?observed:predicted;
   return {symbol:c.symbol,x:p.x,y:p.y,radius:measured?observed.radius:radius,provenance:measured?'measured':'fitted'};
  })}));
  if(items.some(i=>i.choices.some(c=>c.x-c.radius<0||c.y-c.radius<0||c.x+c.radius>page.width||c.y+c.radius>page.height)))return fail('key-choice-outside-page',{block:block.id});
  blocks.push({id:block.id,kind:'mc',items,fit});
 }
 return {status:'review',authorization:'geometry-proposal-only',reason:'printed-option-symbols-and-key-identity-require-verification',blocks};
}
