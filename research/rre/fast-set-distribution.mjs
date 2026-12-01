// RRE-25: optimized exact enumeration, same model and hypothesis space as RRE-22b.
function fastSetDistribution(scores,{sigma=.025,center=0,offsetScale=.02,prior=[.20,.72,.08],ambiguity=true}={}){
 const n=scores.length;if(n<2||n>12||scores.some(x=>!Number.isFinite(x)))throw Error("invalid score vector");
 const lse=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))},norm=(x,m,s)=>-.5*((x-m)/s)**2-Math.log(s),mix=(x,parts)=>lse(parts.map(([w,m,s])=>Math.log(w)+norm(x,m,s)));
 const N=1<<n,count=new Uint8Array(N),comb=new Uint16Array(n+1);comb[0]=1;for(let k=1;k<N;k++){count[k]=count[k>>1]+(k&1);comb[count[k]]++}
 const tail=Array.from({length:n-1},(_,k)=>.45**k),tn=tail.reduce((a,b)=>a+b,0),cp=[prior[0],prior[1],...tail.map(x=>prior[2]*x/tn)],lp=cp.map((p,k)=>Math.log(p/comb[k]));
 const nodes=[-2,-1,0,1,2],ow=nodes.map(x=>-.5*x*x),on=lse(ow),base=new Float64Array(5),terms=nodes.map((node,i)=>{const x=scores.map(s=>s-center-node*offsetScale),a=x.map(v=>ambiguity?mix(v,[[.90,0,sigma],[.06,.045,Math.hypot(sigma,.02)],[.04,.085,Math.hypot(sigma,.026)]]):norm(v,0,sigma)),b=x.map(v=>mix(v,[[.12,.065,Math.hypot(sigma,.02)],[.16,.11,Math.hypot(sigma,.027)],[.25,.19,Math.hypot(sigma,.04)],[.27,.30,Math.hypot(sigma,.055)],[.20,.48,Math.hypot(sigma,.07)]]));const ratio=b.map((v,j)=>v-a[j]),sums=new Float64Array(N);for(let k=1;k<N;k++){const low=k&-k;sums[k]=sums[k^low]+ratio[31-Math.clz32(low)]}base[i]=a.reduce((s,v)=>s+v,0)+ow[i]-on;return sums});
 const logs=new Float64Array(N);let max=-Infinity;
 for(let k=0;k<N;k++){const a=base[0]+terms[0][k],b=base[1]+terms[1][k],c=base[2]+terms[2][k],d=base[3]+terms[3][k],e=base[4]+terms[4][k],m=Math.max(a,b,c,d,e);const v=lp[count[k]]+m+Math.log(Math.exp(a-m)+Math.exp(b-m)+Math.exp(c-m)+Math.exp(d-m)+Math.exp(e-m));logs[k]=v;if(v>max)max=v;}
 let total=0;for(let k=0;k<N;k++){logs[k]=Math.exp(logs[k]-max);total+=logs[k]}for(let k=0;k<N;k++)logs[k]/=total;return logs;
}
function testSetOptimization(old,fast,clock=()=>Date.now()){
 let seed=195981;const u=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return(seed+.5)/4294967296},out=[];
 for(const n of [2,4,6,10,11,12]){const samples=Array.from({length:40},()=>({scores:Array.from({length:n},()=>-.09+u()*.62),opts:{sigma:.018+u()*.055,center:-.03+u()*.06,offsetScale:.01+u()*.035,ambiguity:u()>.5,prior:[.2,.72,.08]}}));let maxDelta=0,maxNorm=0,disagree=0;
  for(const {scores,opts} of samples){const a=old(scores,opts),b=fast(scores,opts),top=p=>p.reduce((i,x,j)=>x>p[i]?j:i,0);for(let k=0;k<a.length;k++)maxDelta=Math.max(maxDelta,Math.abs(a[k]-b[k]));maxNorm=Math.max(maxNorm,Math.abs(b.reduce((a,x)=>a+x,0)-1));if(top(a)!==top(b))disagree++}
  const reps=n>=10?120:240;let checksum=0,start=clock();for(let i=0;i<reps;i++){const s=samples[i%samples.length];checksum+=old(s.scores,s.opts)[0]}const oldMs=clock()-start;start=clock();for(let i=0;i<reps;i++){const s=samples[i%samples.length];checksum+=fast(s.scores,s.opts)[0]}const fastMs=clock()-start;
  out.push({n,hypotheses:2**n,reps,maxDelta,maxNorm,disagree,oldMs,fastMs,checksum});
 }return out;
}
export {fastSetDistribution,testSetOptimization};
