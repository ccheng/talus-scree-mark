// CP26b causal extension of original RRE: physical transmittance, latent opacity
// and shape, sheet-estimated blank noise and prevalence, no labelled fitting.
// Scalar/rich ablation of the same two-zone observations and geometric poses.
const mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]??0;};
const quant=(a,q)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(q*(s.length-1))]??1;};
const lse=a=>{const m=Math.max(...a);return m===-Infinity?m:m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0));};
const sm=a=>{const z=lse(a);return a.map(x=>Math.exp(x-z));};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Examine connected added ink inside the printed rim. Dark reference pixels
// cannot provide reliable evidence of additional pencil.
function inkShape(sites, whiteRef, whitePhoto, radius) {
 const side=2*Math.ceil(radius)+1,center=Math.floor(side/2);
 const mask=new Uint8Array(side*side),quadrants=[0,0,0,0],dark=[0,0,0,0];
 let count=0,ink=0,largest=0;
 for(const {a,p,i,j,d} of sites){
  if(d>=.84||a/whiteRef<.65)continue;
  const quadrant=(i<0?0:1)+(j<0?0:2);
  quadrants[quadrant]++;count++;
  if(clamp(a/whiteRef,0,1)-clamp(p/whitePhoto,0,1)<.16)continue;
  dark[quadrant]++;ink++;
  mask[(j+center)*side+i+center]=1;
 }
 // The support stays at least one pixel inside the mask's outer border.
 for(let k=0;k<mask.length;k++){
  if(!mask[k])continue;
  let size=0;
  const stack=[k];
  mask[k]=0;
  while(stack.length){
   const index=stack.pop();
   size++;
   for(const next of [index-1,index+1,index-side,index+side]){
    if(mask[next]){mask[next]=0;stack.push(next);}
   }
  }
  largest=Math.max(largest,size);
 }
 return {coverage:ink/Math.max(1,count),connected:largest/Math.max(1,count),
  quadrant:Math.min(...dark.map((v,i)=>v/Math.max(1,quadrants[i])))};
}

function withBlankControl(groups, control) {
 return groups.map(group=>({...group,features:group.features.map((feature,index)=>{
  const background=control[group.id][index];
  return {...feature,scalar:feature.scalar-background.scalar,zones:feature.zones.map((value,zone)=>value-background.zones[zone])};
 })}));
}

function observe(ref,photo,b,t,sample,shape=false){
 const sites=[],rw=[],pw=[];
 for(let j=-Math.ceil(b.r*1.8);j<=Math.ceil(b.r*1.8);j++)for(let i=-Math.ceil(b.r*1.8);i<=Math.ceil(b.r*1.8);i++){
  const r=Math.hypot(i,j)/b.r;if(r>1.8)continue;
  const a=sample(ref,b.x+i,b.y+j),p=sample(photo,b.x+i+t.dx,b.y+j+t.dy);
  if(r>1.25&&a>.78){rw.push(a);pw.push(p);}
  if(r<.94)sites.push({a,p,k:r<.64?0:1,i,j,d:r});
 }
 const wr=Math.max(.5,quant(rw,.8)),wp=Math.max(.4,quant(pw,.8)),num=[0,0],den=[0,0];
 for(const {a,p,k} of sites){
  const r=clamp(a/wr,0,1),q=clamp(p/wp,0,1);
  // Least-squares opacity: completed light = reference light * (1-opacity).
  // Printed dark glyphs contribute less information, not negative evidence.
  num[k]+=r*(r-q);den[k]+=r*r;
 }
 return {zones:num.map((v,k)=>v/Math.max(1e-8,den[k])),scalar:num.reduce((a,b)=>a+b,0)/Math.max(1e-8,den.reduce((a,b)=>a+b,0)),weights:den.map(v=>v/Math.max(1e-8,den[0]+den[1])),
  ...(shape?{shape:inkShape(sites,wr,wp,b.r)}:{})};
}
function fitNoise(groups,rich){
 const d=rich?2:1,vec=f=>rich?f.zones:[f.scalar],lower=groups.flatMap(g=>[...g.features].sort((a,b)=>a.scalar-b.scalar).slice(0,Math.max(1,g.features.length-2))),a=lower.map(vec);
 const center=Array.from({length:d},(_,j)=>med(a.map(x=>x[j]))),sd=center.map((c,j)=>Math.max(.018,1.4826*med(a.map(x=>Math.abs(x[j]-c)))));
 const residual=a.map(x=>x.map((v,j)=>clamp((v-center[j])/sd[j],-3,3)));
 const rho=rich?clamp(.75*mean(residual.map(z=>z[0]*z[1]))/Math.max(.1,Math.sqrt(mean(residual.map(z=>z[0]**2))*mean(residual.map(z=>z[1]**2)))),-.75,.75):0;
 return {center,sd,rho,n:a.length};
}
function density(x,mu,sd,rho){
 const z=x.map((v,j)=>(v-mu[j])/sd[j]);
 if(x.length===1)return -.5*z[0]**2-Math.log(sd[0]);
 return -.5*(z[0]**2-2*rho*z[0]*z[1]+z[1]**2)/(1-rho*rho)-Math.log(sd[0]*sd[1]*Math.sqrt(1-rho*rho));
}
const amplitudes=[.055,.095,.15,.23,.34,.48,.66,.83],shapes=[[.98,.67],[.78,.48],[.64,.22]],shapeWeights=[.65,.25,.10],offsets=[-.052,-.026,0,.026,.052],ow=offsets.map(o=>-.5*(o/.035)**2),oz=lse(ow);
function likelihood(g,noise,rich){
 const n=g.features.length;if(n<2||n>12)throw Error('unsupported group size');
 const tail=Array.from({length:n-1},(_,j)=>.45**j),tailSum=tail.reduce((a,b)=>a+b,0),comb=[1];
 for(let k=1;k<=n;k++)comb.push(comb[k-1]*(n-k+1)/k);
 const nodes=offsets.map((off,j)=>{
  const blank=[],ratio=[];
  for(const f of g.features){
   const x=(rich?f.zones:[f.scalar]).map((v,k)=>v-noise.center[k]-off),zero=x.map(()=>0);
   const a=density(x,zero,noise.sd,noise.rho),marked=[];
   for(const opacity of amplitudes)for(let k=0;k<shapes.length;k++){
    const shape=shapes[k],mu=rich?shape.map(v=>v*opacity):[opacity*shape.reduce((s,v,j)=>s+v*f.weights[j],0)];
    const sd=noise.sd.map(v=>Math.hypot(v,.042));
    marked.push(Math.log(shapeWeights[k]/amplitudes.length)+density(x,mu,sd,noise.rho));
   }
   blank.push(a);ratio.push(lse(marked)-a);
  }
  // Log-domain elementary symmetric sums: exactly marginalize all subsets
  // by size without enumerating 2^n hypotheses. Within-size prior uniform.
  const e=[0,...Array(n).fill(-Infinity)];
  for(let i=0;i<n;i++)for(let k=i+1;k>=1;k--)e[k]=lse([e[k],e[k-1]+ratio[i]]);
  const base=blank.reduce((s,v)=>s+v,0)+ow[j]-oz;
  return [base,...ratio.map(v=>base+v-Math.log(n)),base+lse(tail.map((v,k)=>e[k+2]+Math.log(v/tailSum/comb[k+2])))];
 });
 return Array.from({length:n+2},(_,k)=>lse(nodes.map(a=>a[k])));
}
const prior=[.25,.65,.10],cls=(i,n)=>i===0?0:i===n-1?2:1;
function posterior(logs,w){return sm(logs.map((v,i)=>v+Math.log(w[cls(i,logs.length)])));}
function fitSheet(groups,rich,adapt=true){
 const noise=fitNoise(groups,rich),rows=groups.map(g=>({id:g.id,logs:likelihood(g,noise,rich)}));let w=prior.slice();
 if(adapt)for(let it=0;it<20;it++){
  const total=prior.map(v=>6*v);
  for(const r of rows){const p=posterior(r.logs,w);p.forEach((v,i)=>total[cls(i,p.length)]+=v);}
  const next=total.map(v=>v/(groups.length+6)),delta=Math.max(...next.map((v,i)=>Math.abs(v-w[i])));w=next;if(delta<1e-5)break;
 }
 return {noise,weights:w,prob:new Map(rows.map(r=>[r.id,posterior(r.logs,w)]))};
}
export {observe,fitSheet,withBlankControl};
