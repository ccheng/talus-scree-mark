// RRE-23c/e: structured shared hypothesis scoring, learned fusion, and prior sensitivity. Research only.
function hypothesisRows(observation){
 const v=observation.values, safe=(x,d=0)=>Number.isFinite(x)?x:d, score=q=>safe(q.signed), order=[...v].sort((a,b)=>score(b)-score(a)), mean=(arr)=>arr.reduce((a,b)=>a+b,0)/Math.max(1,arr.length), common=[score(order[0]),score(order[1]),score(order[0])-score(order[1]),mean(v.map(score)),mean(v.map(q=>safe(q.contrast)/255)),mean(v.map(q=>safe(q.support))),mean(v.map(q=>Number(q.available))),v.length/10];
 const row=(q,type)=>{const rivals=q?v.filter(p=>p!==q).map(score):v.map(score);return [Number(type===0),Number(type===1),Number(type===2),...common,...(q?[score(q),safe(q.raw),safe(q.reference),safe(q.contrast)/255,safe(q.support),safe(q.background)/255,Number(q.available),score(q)-Math.max(...rivals),score(q)-mean(rivals)]:Array(9).fill(0))]};
 const xs=[row(null,0),...v.map(q=>row(q,1)),row(null,2)],y=observation.selected.length===0?0:observation.selected.length===1?observation.selected[0]+1:v.length+1;
 return {xs,y,kind:observation.kind,legacy:observation.original.review?-1:observation.original.status==="blank"?0:Number(observation.original.symbol)+1,n:v.length};
}
function fitModel(data,{hidden=[],standardize=true,epochs=90,seed=173,rate=.035}={}){
 const D=data[0].xs[0].length,all=data.flatMap(r=>r.xs),mu=Array.from({length:D},(_,i)=>all.reduce((a,x)=>a+x[i],0)/all.length),sd=mu.map((m,i)=>Math.max(.04,Math.sqrt(all.reduce((a,x)=>a+(x[i]-m)**2,0)/all.length)));
 const vec=x=>standardize?x.map((v,i)=>Math.max(-8,Math.min(8,(v-mu[i])/sd[i]))):x;
 let state=seed>>>0;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const sizes=[D,...hidden,1],W=sizes.slice(1).map((n,l)=>Array.from({length:n},()=>Array.from({length:sizes[l]+1},(_,i)=>i===sizes[l]?0:(u()-.5)*Math.sqrt(6/(sizes[l]+n)))));
 const forward=x=>{const A=[vec(x)];for(let l=0;l<W.length;l++){const a=A[l],z=W[l].map(w=>w[a.length]+a.reduce((s,v,i)=>s+w[i]*v,0));A.push(l===W.length-1?z:z.map(Math.tanh))}return A};
 const softmax=z=>{const m=Math.max(...z),a=z.map(x=>Math.exp(x-m)),s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s)};
 const rows=data.map(r=>({...r}));for(let e=0;e<epochs;e++){for(let i=rows.length-1;i>0;i--){const j=Math.floor(u()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]]}
 for(let start=0;start<rows.length;start+=16){const batch=rows.slice(start,start+16),G=W.map(layer=>layer.map(w=>w.map(()=>0)));
 for(const r of batch){const A=r.xs.map(forward),p=softmax(A.map(a=>a[a.length-1][0]));for(let k=0;k<A.length;k++){let d=[p[k]-Number(k===r.y)];for(let l=W.length-1;l>=0;l--){const prev=A[k][l];for(let j=0;j<d.length;j++){for(let i=0;i<prev.length;i++)G[l][j][i]+=d[j]*prev[i];G[l][j][prev.length]+=d[j]}if(l>0)d=prev.map((v,i)=>(1-v*v)*d.reduce((sum,z,j)=>sum+z*W[l][j][i],0));}}}
 for(let l=0;l<W.length;l++)for(let j=0;j<W[l].length;j++)for(let i=0;i<W[l][j].length;i++)W[l][j][i]-=rate*(G[l][j][i]/batch.length+(i<W[l][j].length-1?.004*W[l][j][i]:0));
 }}
 return {logits:r=>r.xs.map(x=>{const a=forward(x);return a[a.length-1][0]}),softmax,weights:W,mu,sd};
}
function experimentFusion(mod,base,soft){
 const options={ideal:{noise:.008},offset:{dx:1.2,dy:-.8},printed:{glyph:true},lowContrast:{contrast:.17},combined:{contrast:.35,dx:1.4,dy:1.2,glyph:true,noise:.028,blur:.8},unseen:{contrast:.24,dx:-2.2,dy:1.8,glyph:true,noise:.035,blur:1.15}};
 const kinds=["normal","normal","normal","normal","normal","normal","normal","blank","weak","ghost","multiple","normal"];
 const data=(names,N,seed)=>names.flatMap((name,j)=>Array.from({length:N},(_,i)=>{const opt=options[name],n=opt.glyph?10:i%2?4:5;return hypothesisRows(mod.extract(mod.fixture(seed+j*100003+i*379,n,kinds[i%kinds.length],opt),base,soft))}));
 const train=data(["ideal","offset","printed","lowContrast"],120,42131),cal=data(["ideal","offset","printed","lowContrast"],48,113131),test={ordinary:data(["ideal","offset","printed","lowContrast"],60,271131),combined:data(["combined"],120,372131),unseen:data(["unseen"],120,473131)};
 const models={linearRaw:fitModel(train,{standardize:false}),linearZ:fitModel(train),annZ:fitModel(train,{hidden:[12,6],epochs:100})},results={train:train.length,cal:cal.length,trainClass:[0,1,2].map(k=>train.filter(r=>(r.y===0?0:r.y===r.n+1?2:1)===k).length),models:{},baseline:{}};
 const prior=results.trainClass.map(v=>v/train.length),strong=[.08,.90,.02],priorShift=(z,r,mode)=>z.map((x,i)=>{const k=i===0?0:i===r.n+1?2:1;return mode==="strong"?x+Math.log(strong[k]/prior[k]):x});
 for(const [name,m] of Object.entries(models)){
 const nll=(data,T)=>data.reduce((a,r)=>a-Math.log(Math.max(1e-12,m.softmax(m.logits(r).map(x=>x/T))[r.y])),0)/data.length;
 const T=[.5,.7,1,1.4,2,3].sort((a,b)=>nll(cal,a)-nll(cal,b))[0];const result={T,calNll:nll(cal,T),tests:{}};
 for(const [label,rows] of Object.entries(test)){result.tests[label]={};for(const mode of ["empirical","strong"]){const q={n:rows.length,nll:0,topCorrect:0,strictSingleCorrect:0,strictSingleN:0,policies:{}};const ps=rows.map(r=>m.softmax(priorShift(m.logits(r).map(x=>x/T),r,mode)));for(let i=0;i<rows.length;i++){const r=rows[i],p=ps[i],top=p.indexOf(Math.max(...p));q.nll-=Math.log(Math.max(1e-12,p[r.y]));if(top===r.y)q.topCorrect++;if(r.y>0&&r.y<=r.n){q.strictSingleN++;let k=1;for(let j=2;j<=r.n;j++)if(p[j]>p[k])k=j;if(k===r.y)q.strictSingleCorrect++}}
 q.nll=+(q.nll/rows.length).toFixed(4);for(const cutoff of [.90,.95,.99]){const a={correct:0,wrong:0,review:0,falseBlank:0,falseSingle:0,exceptionFlag:0};rows.forEach((r,i)=>{const p=ps[i],k=p.indexOf(Math.max(...p));if(p[k]<cutoff||k===r.n+1){a.review++;if(k===r.n+1&&p[k]>=cutoff)a.exceptionFlag++;return}if(k===r.y)a.correct++;else{a.wrong++;if(k===0)a.falseBlank++;else a.falseSingle++}});q.policies[cutoff]=a}result.tests[label][mode]=q;}}
 results.models[name]=result;
 }
 for(const [label,rows] of Object.entries(test)){const q={correct:0,wrong:0,review:0};for(const r of rows)q[r.legacy<0?"review":r.legacy===r.y?"correct":"wrong"]++;results.baseline[label]=q}return results;
}
export {hypothesisRows,fitModel,experimentFusion};
