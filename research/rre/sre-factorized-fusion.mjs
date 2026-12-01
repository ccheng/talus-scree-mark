// RRE-23d/f: configurable factorized response type / conditional choice graph, local background photometry and regularized whitening.
function factorEvidence(f,mod,base,soft){
 const q=mod.extract(f,base,soft),eye=[1,0,0,0,1,0,0,0,1],mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length),std=a=>{const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)))},safe=x=>Number.isFinite(x)?x:0;
 const v=q.values.map((x,i)=>{const opt=f.choices[i],r=soft.observeBubble(f.blank,eye,opt),p=soft.observeBubble(f.photo,eye,opt),a=r.research,b=p.research,available=Boolean(a&&b&&r.quality.background>10&&p.quality.background>10);
 const rel=(o)=>o.research.coreSamples.map(v=>1-v/o.quality.background);
 const ri=available?rel(r):[],pi=available?rel(p):[];
 return {...x,photoDelta:available?mean(pi)-mean(ri):0,photoTexture:available?std(pi)-std(ri):0,backgroundNoise:available?std(b.backgroundSamples)/Math.max(10,p.quality.background):0,photoAvailable:Number(available),ringRatio:available?p.quality.contrast/Math.max(1,r.quality.contrast):0};
 });
 return {v,y:q.selected.length===0?0:q.selected.length===1?q.selected[0]+1:v.length+1,legacy:q.original.review?-1:q.original.status==="blank"?0:Number(q.original.symbol)+1,n:v.length};
}
function factorRows(r,photometric){
 const v=r.v,safe=x=>Number.isFinite(x)?x:0,mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length),summary=a=>{const z=[...a].sort((x,y)=>y-x);return [z[0],z[1],z[0]-z[1],mean(z),z[z.length-1],z.filter(x=>x>.12).length/z.length]};
 const scores=v.map(x=>safe(x.signed)),delta=v.map(x=>x.photoDelta);
 const global=[...summary(scores),mean(v.map(x=>safe(x.contrast)/255)),mean(v.map(x=>safe(x.support))),mean(v.map(x=>Number(x.available))),r.n/10,...(photometric?[...summary(delta),mean(v.map(x=>x.photoTexture)),mean(v.map(x=>x.backgroundNoise)),mean(v.map(x=>x.ringRatio)),mean(v.map(x=>x.photoAvailable))]:[])];
 // Class-specific features explicitly allow a linear model to learn different weights for blank, single and exception.
 const classXs=Array.from({length:3},(_,k)=>Array.from({length:3},(_,j)=>j===k?[1,...global]:Array(global.length+1).fill(0)).flat());
 const choices=v.map((x,i)=>{const rival=scores.filter((_,j)=>i!==j),dr=delta.filter((_,j)=>i!==j);return [scores[i],safe(x.raw),safe(x.reference),safe(x.contrast)/255,safe(x.support),Number(x.available),scores[i]-Math.max(...rival),scores[i]-mean(rival),...(photometric?[delta[i],x.photoTexture,x.backgroundNoise,x.ringRatio,x.photoAvailable,delta[i]-Math.max(...dr),delta[i]-mean(dr)]:[])]});
 const kind=r.y===0?0:r.y===r.n+1?2:1;
 return {classRow:{xs:classXs,y:kind},choiceRow:kind===1?{xs:choices,y:r.y-1}:null,choiceXs:choices,n:r.n,y:r.y,legacy:r.legacy};
}
function whitenTransform(rows,lambda=.15){
 const a=rows.flatMap(r=>r.xs),d=a[0].length,mean=Array.from({length:d},(_,i)=>a.reduce((s,x)=>s+x[i],0)/a.length);
 const sd=mean.map((m,i)=>Math.max(.04,Math.sqrt(a.reduce((s,x)=>s+(x[i]-m)**2,0)/a.length))),z=a.map(x=>x.map((v,i)=>(v-mean[i])/sd[i]));
 const cov=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>z.reduce((s,x)=>s+x[i]*x[j],0)/z.length+(i===j?lambda:0)));
 const L=Array.from({length:d},()=>Array(d).fill(0));for(let i=0;i<d;i++)for(let j=0;j<=i;j++){let s=cov[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];L[i][j]=i===j?Math.sqrt(Math.max(1e-12,s)):s/L[j][j]}
 return row=>({...row,xs:row.xs.map(x=>{const q=Array(d).fill(0);for(let i=0;i<d;i++){let v=(x[i]-mean[i])/sd[i];for(let j=0;j<i;j++)v-=L[i][j]*q[j];q[i]=v/L[i][i]}return q.map(x=>Math.max(-8,Math.min(8,x)))})});
}
function evaluateFactors(mod,fusion,base,soft){
 const opts={ideal:{noise:.008},offset:{dx:1.2,dy:-.8},printed:{glyph:true},lowContrast:{contrast:.17},combined:{contrast:.35,dx:1.4,dy:1.2,glyph:true,noise:.028,blur:.8},shift:{contrast:.24,dx:-2.2,dy:1.8,glyph:true,noise:.035,blur:1.15},novel:{contrast:.60,dx:2.5,dy:-2.4,glyph:true,noise:.025,blur:1.4}};
 const kinds=["normal","normal","normal","normal","normal","normal","normal","blank","weak","ghost","multiple","normal"];
 const data=(names,N,seed)=>names.flatMap((name,j)=>Array.from({length:N},(_,i)=>{const opt=opts[name],n=opt.glyph?10:i%2?4:5;return factorEvidence(mod.fixture(seed+j*100003+i*379,n,kinds[i%kinds.length],opt),mod,base,soft)}));
 const train=data(["ideal","offset","printed","lowContrast"],96,681131),cal=data(["ideal","offset","printed","lowContrast"],36,781131),test={ordinary:data(["ideal","offset","printed","lowContrast"],48,881131),combined:data(["combined"],96,981131),shift:data(["shift"],96,1081131),novel:data(["novel"],96,1181131)};
 const configs={legacyLinear:{photo:false,hidden:[]},photoLinear:{photo:true,hidden:[]},photoANN:{photo:true,hidden:[12,6]},photoWhite:{photo:true,hidden:[],white:true}};
 const result={train:train.length,cal:cal.length,models:{},baseline:{}};
 const softmax=z=>{const m=Math.max(...z),a=z.map(x=>Math.exp(x-m)),s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s)};
 for(const [name,config] of Object.entries(configs)){
  const tr=train.map(r=>factorRows(r,config.photo)),ca=cal.map(r=>factorRows(r,config.photo)),cr=tr.map(r=>r.classRow),sr=tr.flatMap(r=>r.choiceRow?[r.choiceRow]:[]);
  const ct=config.white?whitenTransform(cr):x=>x,st=config.white?whitenTransform(sr):x=>x;
  const classModel=fusion.fitModel(cr.map(ct),{hidden:config.hidden,standardize:!config.white,epochs:75}),choiceModel=fusion.fitModel(sr.map(st),{hidden:[],standardize:!config.white,epochs:75});
  const temperatures=[.5,.7,1,1.4,2,3],calibrate=(rows,model,tform)=>temperatures.slice().sort((a,b)=>loss(rows,model,tform,a)-loss(rows,model,tform,b))[0],loss=(rows,model,tform,T)=>rows.reduce((s,r)=>s-Math.log(Math.max(1e-12,softmax(model.logits(tform(r)).map(v=>v/T))[r.y])),0)/rows.length;
  const tc=calibrate(ca.map(r=>r.classRow),classModel,ct),ts=calibrate(ca.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),choiceModel,st),out={classTemperature:tc,choiceTemperature:ts,tests:{}};
  for(const [label,data] of Object.entries(test)){const rows=data.map(r=>factorRows(r,config.photo)),pred=rows.map(r=>{const pc=softmax(classModel.logits(ct(r.classRow)).map(v=>v/tc)),ps=softmax(choiceModel.logits(st({xs:r.choiceXs})).map(v=>v/ts));return {pc,ps,p:[pc[0],...ps.map(v=>v*pc[1]),pc[2]]}});
   const z={n:rows.length,classTopCorrect:0,choiceTopCorrect:0,choiceN:0,nll:0,policies:{}};
   rows.forEach((r,i)=>{const p=pred[i],k=r.classRow.y;if(p.pc.indexOf(Math.max(...p.pc))===k)z.classTopCorrect++;if(k===1){z.choiceN++;if(p.ps.indexOf(Math.max(...p.ps))===r.y-1)z.choiceTopCorrect++}z.nll-=Math.log(Math.max(1e-12,p.p[r.y]))});z.nll=+(z.nll/rows.length).toFixed(4);
   for(const cut of [.90,.95,.99]){const a={correct:0,wrong:0,review:0,exceptionFlag:0};rows.forEach((r,i)=>{const p=pred[i].p,k=p.indexOf(Math.max(...p));if(p[k]<cut||k===r.n+1){a.review++;if(k===r.n+1&&p[k]>=cut)a.exceptionFlag++;return}a[k===r.y?"correct":"wrong"]++});z.policies[cut]=a}out.tests[label]=z;
  }result.models[name]=out;
 }
 for(const [label,rows] of Object.entries(test)){const q={correct:0,wrong:0,review:0};for(const r of rows)q[r.legacy<0?"review":r.legacy===r.y?"correct":"wrong"]++;result.baseline[label]=q}return result;
}
export {factorEvidence,factorRows,whitenTransform,evaluateFactors};
