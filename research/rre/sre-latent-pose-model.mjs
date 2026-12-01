// RRE-23f/g — rewirable latent pose factor prototype, not production policy.
function latentPoseFusion(data,features,{epochs=300,rate=.04,lambda=.025}={}){
 const extract=c=>features.flatMap(k=>c[k]),all=data.flatMap(d=>d.candidates.map(extract)),n=all[0].length,mean=Array.from({length:n},(_,i)=>all.reduce((s,v)=>s+v[i],0)/all.length),sd=mean.map((m,i)=>Math.max(.06,Math.sqrt(all.reduce((s,v)=>s+(v[i]-m)**2,0)/all.length))),vec=c=>[1,...extract(c).map((x,i)=>Math.max(-6,Math.min(6,(x-mean[i])/sd[i])))],w=Array(n+1).fill(0);
 // Unknown document has log-potential 0; known-document pose hypotheses have conditional uniform prior.
 const distribution=d=>{const x=d.candidates.map(vec),z=x.map(a=>a.reduce((s,v,i)=>s+v*w[i],0)-Math.log(x.length)),mx=Math.max(0,...z),e=z.map(v=>Math.exp(v-mx)),sum=Math.exp(-mx)+e.reduce((s,v)=>s+v,0),p=e.map(v=>v/sum),v=p.reduce((s,x)=>s+x,0);return {x,p,valid:v,unknown:1-v}};
 for(let k=0;k<epochs;k++){const grad=Array(w.length).fill(0);for(const d of data){const q=distribution(d),v=Math.max(1e-9,q.valid);for(let j=0;j<q.x.length;j++){const delta=q.p[j]-(d.valid?q.p[j]/v:0);for(let i=0;i<w.length;i++)grad[i]+=delta*q.x[j][i]}}for(let i=0;i<w.length;i++)w[i]-=rate*(grad[i]/data.length+(i?lambda*w[i]:0));}
 return {features,w,mean,sd,predict:distribution};
}
function evaluateLatent(train,test,configs){
 const out={training:train.length,testing:test.length,models:{}};
 for(const [name,features] of Object.entries(configs)){const model=latentPoseFusion(train,features),rows=test.map(d=>({d,p:model.predict(d)})),m={nll:0,cutoffs:{},conditions:{}};
 for(const {d,p} of rows){m.nll-=Math.log(Math.max(1e-12,d.valid?p.valid:p.unknown));(m.conditions[d.condition]??=[]).push(+p.valid.toFixed(4))}m.nll=+(m.nll/test.length).toFixed(4);
 for(const t of [.5,.8,.95])m.cutoffs[t]={validAccepted:rows.filter(r=>r.d.valid&&r.p.valid>=t).length,invalidAccepted:rows.filter(r=>!r.d.valid&&r.p.valid>=t).length,validWithheld:rows.filter(r=>r.d.valid&&r.p.valid<t).length,invalidWithheld:rows.filter(r=>!r.d.valid&&r.p.valid<t).length};out.models[name]=m;
 }return out;
}
function checkGradient(){
 // Compare analytic derivative to central finite difference for a tiny known document with two pose hypotheses.
 const z=[.5,-.2],w=.7,potential=x=>Math.exp(w*x)/2,den=1+z.map(potential).reduce((a,b)=>a+b,0),p=z.map(x=>potential(x)/den),v=p.reduce((a,b)=>a+b,0),analytic=p.reduce((s,q,i)=>s+(q-q/v)*z[i],0),loss=t=>{const a=z.reduce((s,x)=>s+Math.exp(t*x)/2,0);return -Math.log(a/(1+a))},eps=1e-5,numeric=(loss(w+eps)-loss(w-eps))/(2*eps);return{analytic,numeric,error:Math.abs(analytic-numeric)};
}
export {latentPoseFusion,evaluateLatent,checkGradient};
