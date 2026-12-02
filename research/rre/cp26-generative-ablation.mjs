// CP26: controlled generative/discriminative ablation. Research only.
// Same cpasRows evidence, same training/calibration rows, same decision policy.
// Gaussian class-conditional likelihoods with pooled covariance and fixed shrinkage.
import assert from 'node:assert/strict';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {fitModel} from './sre-hypothesis-fusion.mjs';
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const sm=z=>{const m=Math.max(...z),a=z.map(v=>Math.exp(v-m)),s=a.reduce((t,v)=>t+v,0);return a.map(v=>v/s);};
const temps=[.5,.7,1,1.4,2,3,4,6,10];
function rowsFor(r,kind,rich){
 // Rich vectors are exactly the joint SRE/CPAS feature representation;
 // NR adds all surfaced blank/reference features used in CP25.
 const features=r.features.map(f=>rich?{...f,s:kind==='nr'?f.s.concat(f.z):f.s}:{s:[f.s[1]],p:null});
 return cpasRows({...r,features},rich?'joint':'sre');
}
function global(r){return r.classRow.xs[0].slice(1,r.classRow.xs[0].length/3);}
function cholesky(A){
 const n=A.length,L=Array.from({length:n},()=>new Float64Array(n));
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let v=A[i][j];for(let k=0;k<j;k++)v-=L[i][k]*L[j][k];
  if(i===j){if(!(v>0))throw Error('covariance not positive definite');L[i][j]=Math.sqrt(v);}else L[i][j]=v/L[j][j];
 }return L;
}
function gaussian(rows,K){
 const d=rows[0].x.length,mu=Array.from({length:d},(_,j)=>mean(rows.map(r=>r.x[j]))),sd=mu.map((m,j)=>Math.max(.04,Math.sqrt(mean(rows.map(r=>(r.x[j]-m)**2))))),
 vec=x=>x.map((v,j)=>Math.max(-8,Math.min(8,(v-mu[j])/sd[j]))),z=rows.map(r=>({x:vec(r.x),y:r.y})),counts=Array.from({length:K},(_,k)=>z.filter(r=>r.y===k).length);
 assert(counts.every(n=>n>0),'all classes require training examples');
 const centers=counts.map((n,k)=>Array.from({length:d},(_,j)=>mean(z.filter(r=>r.y===k).map(r=>r.x[j]))));
 const cov=Array.from({length:d},()=>new Float64Array(d));
 for(const r of z){const e=r.x.map((v,j)=>v-centers[r.y][j]);for(let i=0;i<d;i++)for(let j=0;j<=i;j++)cov[i][j]+=e[i]*e[j]/Math.max(1,z.length-K);}
 // Shared covariance, 80% diagonal shrinkage, standardized ridge .1.
 for(let i=0;i<d;i++)for(let j=0;j<=i;j++){cov[i][j]=i===j?cov[i][j]+.1:.2*cov[i][j];cov[j][i]=cov[i][j];}
 const L=cholesky(cov),whiten=x=>{const a=new Float64Array(d);for(let i=0;i<d;i++){let v=x[i];for(let j=0;j<i;j++)v-=L[i][j]*a[j];a[i]=v/L[i][i];}return a;},c=centers.map(whiten);
 return {counts,d,logLike:x=>{const a=whiten(vec(x));return c.map(b=>-.5*a.reduce((s,v,j)=>s+(v-b[j])**2,0));}};
}
function calibrate(data,logits,prior=null){
 const loss=T=>mean(data.map(r=>-Math.log(Math.max(1e-15,sm(logits(r).map((v,j)=>v/T+(prior?Math.log(prior[j]):0)))[r.y]))));
 return temps.slice().sort((a,b)=>loss(a)-loss(b))[0];
}
function priorFor(rows){return [0,1,2].map(k=>(1+rows.filter(r=>r.classRow.y===k).length)/(rows.length+3));}
function fitGenerative(train,cal){
 const classRows=train.map(r=>({x:global(r),y:r.classRow.y})),cc=cal.map(r=>({x:global(r),y:r.classRow.y})),prior=priorFor(train);
 const choices=train.flatMap(r=>r.choiceRow?r.choiceXs.map((x,j)=>({x,y:Number(j===r.choiceRow.y)})):[]);
 const g=gaussian(classRows,3),ch=gaussian(choices,2),tc=calibrate(cc,r=>g.logLike(r.x),prior);
 const cc2=cal.flatMap(r=>r.choiceRow?[r.choiceRow]:[]);
 const choiceLog=r=>r.xs.map(x=>{const q=ch.logLike(x);return q[1]-q[0];});
 const ts=calibrate(cc2,choiceLog);
 return {prior,tc,ts,d:[g.d,ch.d],predict:r=>{
  const p=sm(g.logLike(global(r)).map((v,k)=>v/tc+Math.log(prior[k]))),q=sm(choiceLog({xs:r.choiceXs}).map(v=>v/ts));
  return [p[0],...q.map(v=>v*p[1]),p[2]];
 }};
}
function fitDiscriminative(train,cal){
 const prior=priorFor(train),cm=fitModel(train.map(r=>r.classRow),{hidden:[],epochs:95}),ch=fitModel(train.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),{hidden:[],epochs:95});
 const tc=calibrate(cal.map(r=>r.classRow),r=>cm.logits(r)),ts=calibrate(cal.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),r=>ch.logits(r));
 return {prior,tc,ts,predict:r=>{const p=sm(cm.logits(r.classRow).map(v=>v/tc)),q=sm(ch.logits({xs:r.choiceXs}).map(v=>v/ts));return [p[0],...q.map(v=>v*p[1]),p[2]];}};
}
function fitAblation(train,cal,kind){
 const out={};
 for(const rich of [false,true]){
  const suffix=rich?'rich':'scalar',tr=train.map(r=>rowsFor(r,kind,rich)),ca=cal.map(r=>rowsFor(r,kind,rich));
  for(const [name,fit] of [['G',fitGenerative],['L',fitDiscriminative]]){
   const model=fit(tr,ca);
   out[name+'_'+suffix]={prior:model.prior,tc:model.tc,ts:model.ts,d:model.d,predict:r=>model.predict(rowsFor(r,kind,rich))};
  }
 }
 return out;
}
const classP=p=>[p[0],p.slice(1,-1).reduce((a,b)=>a+b,0),p.at(-1)];
const norm=a=>{const s=a.reduce((t,v)=>t+v,0);return a.map(v=>v/s);};
function adaptPrior(prob,prior,pseudo=20){
 let w=prior.slice();for(let it=0;it<20;it++){const total=prior.map(v=>pseudo*v);for(const p of prob){const q=norm(classP(p).map((v,k)=>v*w[k]/prior[k]));for(let k=0;k<3;k++)total[k]+=q[k];}const next=norm(total),delta=Math.max(...next.map((v,k)=>Math.abs(v-w[k])));w=next;if(delta<1e-5)break;}
 return w;
}
function reweight(p,prior,w){return norm(p.map((v,i)=>{const k=i===0?0:i===p.length-1?2:1;return v*w[k]/prior[k];}));}
export {fitAblation,adaptPrior,reweight};
