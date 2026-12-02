// RRE-22b — pixel-domain modular pose marginalization and independent local null calibration.
function setDistribution(scores,{sigma=.025,center=0,offsetScale=.02,prior=[.20,.72,.08],ambiguity=true}={}){
 const n=scores.length;if(n<2||n>12||scores.some(x=>!Number.isFinite(x)))throw Error("invalid score vector");
 const lse=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))},norm=(x,m,s)=>-.5*((x-m)/s)**2-Math.log(s),mix=(x,parts)=>lse(parts.map(([w,m,s])=>Math.log(w)+norm(x,m,s)));
 const count=Array(1<<n).fill(0),comb=Array(n+1).fill(0);for(let k=0;k<count.length;k++){if(k)count[k]=count[k>>1]+(k&1);comb[count[k]]++}
 const tail=Array.from({length:n-1},(_,k)=>.45**k),tn=tail.reduce((a,b)=>a+b,0),cp=[prior[0],prior[1],...tail.map(x=>prior[2]*x/tn)];
 const nodes=[-2,-1,0,1,2],ow=nodes.map(x=>-.5*x*x),on=lse(ow);
 const terms=nodes.map((node,i)=>{const x=scores.map(s=>s-center-node*offsetScale),a=x.map(v=>ambiguity?mix(v,[[.90,0,sigma],[.06,.045,Math.hypot(sigma,.02)],[.04,.085,Math.hypot(sigma,.026)]]):norm(v,0,sigma)),b=x.map(v=>mix(v,[[.12,.065,Math.hypot(sigma,.02)],[.16,.11,Math.hypot(sigma,.027)],[.25,.19,Math.hypot(sigma,.04)],[.27,.30,Math.hypot(sigma,.055)],[.20,.48,Math.hypot(sigma,.07)]]));const ratios=b.map((v,j)=>v-a[j]),sums=new Float64Array(count.length);for(let k=1;k<count.length;k++){const low=k&-k;sums[k]=sums[k^low]+ratios[31-Math.clz32(low)]}return {base:a.reduce((s,v)=>s+v,0)+ow[i]-on,sums}});
 const logs=count.map((c,k)=>Math.log(cp[c]/comb[c])+lse(terms.map(t=>t.base+t.sums[k]))),z=lse(logs);return logs.map(x=>Math.exp(x-z));
}
function renderRow(seed,n,kind){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),clip=x=>Math.max(0,Math.min(1,x)),sq=x=>x*x;
 const w=n*18+18,h=38,r=5.5,centers=Array.from({length:n},(_,i)=>({x:18+i*18,y:19})),actualDx=(u()-.5)*5,actualDy=(u()-.5)*5;
 const truth=[];const num=kind==='dense'?n:kind==='blank'||kind==='ghost'?0:kind==='triple'?3:1;while(truth.length<num){const i=Math.floor(u()*n);if(!truth.includes(i))truth.push(i)}truth.sort((a,b)=>a-b);
 const ghost=kind==='ghost'?Math.floor(u()*n):-1,amp=kind==='weak'?.11:kind==='ghost'?.09:.42,contrast=kind==='low-contrast'?.23:.70;
 const shadow=kind==='offset'?.16:0,noise=kind==='low-contrast'?.035:.013,photo=new Float32Array(w*h),blank=new Float32Array(w*h);
 const printed=(dx,dy)=>Math.exp(-sq((Math.hypot(dx,dy)-r)/.72)/2);
 const glyph=(dx,dy,i)=>n===10? .38* Math.exp(-sq(dx/0.6)/2)*Number(Math.abs(dy)<2.7)*Number(i%3!==0):0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const bi=Math.max(0,Math.min(n-1,Math.round((x-18)/18))),oi=Math.max(0,Math.min(n-1,Math.round((x-18-actualDx)/18))),b=centers[bi],o=centers[oi];
  const dx=x-o.x-actualDx,dy=y-o.y-actualDy,d=Math.hypot(dx,dy),k=y*w+x;
  blank[k]=clip(.95-.70*printed(x-b.x,y-b.y)-glyph(x-b.x,y-b.y,bi));
  const ink=(truth.includes(oi)||ghost===oi)?amp*Math.exp(-((d/(r*.77))**6))*(.8+.2*u()):0;
  const illumination=.93-shadow*(1+.3*(x/w-.5))-.035*(y/h-.5);
  // Some ring witnesses are obscured by local noise/dark printed material.
  const obstruction=kind==='low-contrast'&&Math.sin(x*1.7+y*.9)>.6?.09:0;
  photo[k]=clip(illumination-contrast*printed(dx,dy)-glyph(dx,dy,oi)-ink-obstruction+noise*g());
 }
 return {w,h,photo,blank,centers,r,truth,actualDx,actualDy,kind};
}
function poseEvidence(f,dx,dy){
 const sample=(pixels,x,y)=>{if(x<0||y<0||x>=f.w-1||y>=f.h-1)return NaN;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=j*f.w+i;return (1-v)*((1-u)*pixels[k]+u*pixels[k+1])+v*((1-u)*pixels[k+f.w]+u*pixels[k+f.w+1])};
 const median=a=>{const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]};
 const outer=[],scores=[],bgDeltas=[];
 for(const b of f.centers){
  // Geometry channel: ring contrast relative to two flanking radii.
  for(let k=0;k<24;k++){const t=k*Math.PI/12,c=Math.cos(t),s=Math.sin(t),at=(r)=>sample(f.photo,b.x+dx+c*r,b.y+dy+s*r);const ring=at(f.r),outside=at(f.r+2),inside=at(f.r-1.8);outer.push((outside+inside)/2-ring)}
  // Non-response white bands measure brightness independently of mark density.
  const pbg=[],rbg=[];for(let j=-2;j<=2;j++)for(const sign of [-1,1]){pbg.push(sample(f.photo,b.x+dx+j,b.y+dy+sign*9));rbg.push(sample(f.blank,b.x+j,b.y+sign*9))}
  const p0=median(pbg),r0=median(rbg);
  let sum=0,count=0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)if(Math.hypot(i,j)<f.r*.72){const a=sample(f.blank,b.x+i,b.y+j),p=sample(f.photo,b.x+dx+i,b.y+dy+j);if(a>.65){sum+=(1-p/p0)-(1-a/r0);count++}}
  scores.push(sum/Math.max(1,count));
  bgDeltas.push(...pbg.map((p,i)=>(1-p/p0)-(1-rbg[i]/r0)));
 }
 return {dx,dy,ring:outer.reduce((a,b)=>a+b,0)/outer.length,scores,bgDeltas};
}
function comparePose(f){
 const poses=[];for(let y=-3;y<=3;y+=.75)for(let x=-3;x<=3;x+=.75)poses.push(poseEvidence(f,x,y));poses.sort((a,b)=>b.ring-a.ring);
 const best=poses[0],med=a=>{const z=[...a].sort((a,b)=>a-b);return z[Math.floor(z.length/2)]},lower=[...best.scores].sort((a,b)=>a-b).slice(0,Math.max(1,best.scores.length-2));
 const selfCenter=med(lower),selfSigma=Math.max(.025,1.4826*med(lower.map(v=>Math.abs(v-selfCenter))));
 const external=p=>{const center=med(p.bgDeltas);return {center,sigma:Math.max(.025,1.4826*med(p.bgDeltas.map(v=>Math.abs(v-center)))),offsetScale:.018}};
 const conditional=poses.filter(p=>p.ring>=best.ring-.045).slice(0,12),weights=conditional.map(p=>Math.exp((p.ring-best.ring)/.018)),z=weights.reduce((a,b)=>a+b,0);
 const distributions=conditional.map(p=>setDistribution(p.scores,external(p)));
 const pooled=distributions[0].map((_,i)=>distributions.reduce((a,d,j)=>a+weights[j]*d[i],0)/z);
 const decode=(p)=>{let k=0;for(let i=1;i<p.length;i++)if(p[i]>p[k])k=i;return {set:Array.from({length:f.centers.length},(_,i)=>i).filter(i=>k&(1<<i)),prob:p[k]}};
 const fixed=decode(setDistribution(best.scores,{center:selfCenter,sigma:selfSigma})),anchored=decode(distributions[0]),marginal=decode(pooled);
 const agreement=distributions.every((d,j)=>weights[j]/z<.05||decode(d).set.join()===marginal.set.join());
 const output={self:fixed,anchored,poseMarginal:marginal,poseGuard:{...marginal,prob:agreement?marginal.prob:0}};
 // Geometry observability floor; same rule for all methods.
 if(best.ring<.075)for(const d of Object.values(output))d.prob=0;
 return {output,poseError:Math.hypot(best.dx-f.actualDx,best.dy-f.actualDy),plausible:conditional.length};
}
function experiment(){
 const kinds=['ordinary','blank','weak','ghost','offset','triple','dense','low-contrast'],methods=['self','anchored','poseMarginal','poseGuard'],out={};
 for(const kind of kinds){out[kind]={meanPoseError:0,meanPlausible:0};for(const m of methods)out[kind][m]={correct:0,wrong:0,review:0};for(let i=0;i<48;i++){const f=renderRow(32107+i*1979,i%2===0?4:10,kind),q=comparePose(f);out[kind].meanPoseError+=q.poseError;out[kind].meanPlausible+=q.plausible;for(const m of methods){const r=q.output[m],d=out[kind][m];if(r.prob<.985)d.review++;else if(r.set.join()===f.truth.join())d.correct++;else d.wrong++}}out[kind].meanPoseError=+(out[kind].meanPoseError/48).toFixed(3);out[kind].meanPlausible=+(out[kind].meanPlausible/48).toFixed(3)}return out;
}
export {setDistribution,renderRow,poseEvidence,comparePose,experiment};
