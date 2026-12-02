// RRE-23f/g: bounded translation hypothesis learning over preserved SRE ring and printed-patch evidence.
function translatedMarkCorpus(source){
 const a="function markCorpus(fixture,seed,family,condition){",b="function markCorpus(fixture,seed,family,condition,translation=null){",c='dx=condition==="shift"?2.0:condition==="combined"?-1.7:0,dy=condition==="shift"?-1.6:condition==="combined"?1.4:0',d='dx=translation?.[0]??(condition==="shift"?2.0:condition==="combined"?-1.7:0),dy=translation?.[1]??(condition==="shift"?-1.6:condition==="combined"?1.4:0)';
 if(source.split(a).length!==2||source.split(c).length!==2)throw Error("mark renderer contract drift");
 return Function(source.replace(a,b).replace(c,d).replace(/^export \{[^}]+\};$/m,"")+"\nreturn markCorpus;")();
}
function translationEvidence(api,fixture,seed,family,condition,truth){
 const f=fixture(seed,family,condition,truth),ref=api.gray.toGrayImage(f.blank),photo=api.gray.toGrayImage(f.photo),eye=[1,0,0,0,1,0,0,0,1],sites=api.enrollPrintedLandmarks(ref,eye,f.profile.page,f.profile.components);
 const patches=sites.map(s=>api.shadowMatch(photo,eye,s)?.continuous).filter(Boolean),cs=f.groups.flatMap(g=>g.choices),mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,median=a=>{const z=[...a].sort((x,y)=>x-y);return z.length?z[Math.floor(z.length/2)]:0};
 const candidates=[];for(let iy=-6;iy<=6;iy++)for(let ix=-6;ix<=6;ix++){
 const dx=ix/2,dy=iy/2,m=[1,0,dx,0,1,dy,0,0,1],rings=cs.map(c=>{const q=api.sectorEvidence(photo,m,c),a=q.contrasts.filter(Number.isFinite);return a.length?mean(a)/255:0}),q=patches.map(p=>p.scores[(iy+20)*41+ix+20]),weighted=patches.map((p,i)=>Math.max(.01,p.peakMargin)*q[i]),den=patches.reduce((s,p)=>s+Math.max(.01,p.peakMargin),0);
 candidates.push({dx,dy,ring:[mean(rings),median(rings)],print:[mean(q),median(q),den?weighted.reduce((s,x)=>s+x,0)/den:0]});
 }
 return {seed,family,condition,truth,siteCount:sites.length,observedSites:patches.length,candidates};
}
function fitTranslation(data,groups,epochs=150){
 const vec=c=>groups.flatMap(k=>c[k]),d=vec(data[0].candidates[0]).length,sd=Array(d).fill(0),features=data.map(s=>{
 const x=s.candidates.map(vec),n=x.length,mu=Array.from({length:d},(_,j)=>x.reduce((v,r)=>v+r[j],0)/n);const centered=x.map(r=>r.map((v,j)=>v-mu[j]));for(const a of centered)for(let j=0;j<d;j++)sd[j]+=a[j]*a[j]/(data.length*n);return {s,centered}});
 for(let j=0;j<d;j++)sd[j]=Math.max(.015,Math.sqrt(sd[j]));
 const w=Array(d).fill(0);
 const dist=(x,y)=>Math.hypot(x.dx-y[0],x.dy-y[1]);
 const softmax=z=>{const m=Math.max(...z),a=z.map(v=>Math.exp(v-m)),sum=a.reduce((s,v)=>s+v,0);return a.map(v=>v/sum)};
 const normalize=s=>{const x=s.candidates.map(vec),mu=Array.from({length:d},(_,j)=>x.reduce((v,r)=>v+r[j],0)/x.length);return x.map(r=>r.map((v,j)=>(v-mu[j])/sd[j]))};
 for(let epoch=0;epoch<epochs;epoch++){const grad=Array(d).fill(0);for(const {s,centered} of features){const a=centered.map(r=>r.map((v,j)=>v/sd[j])),p=softmax(a.map(r=>r.reduce((v,x,j)=>v+x*w[j],0))),target=softmax(s.candidates.map(c=>-(dist(c,s.truth)**2)/(.35**2*2)));for(let i=0;i<a.length;i++)for(let j=0;j<d;j++)grad[j]+=(p[i]-target[i])*a[i][j]}for(let j=0;j<d;j++)w[j]-=.08*(grad[j]/data.length+.02*w[j]);}
 return {w,sd,predict:s=>{const a=normalize(s),p=softmax(a.map(r=>r.reduce((v,x,j)=>v+x*w[j],0)));const k=p.indexOf(Math.max(...p)),map=s.candidates[k],mean=[0,0];for(let i=0;i<p.length;i++){mean[0]+=p[i]*s.candidates[i].dx;mean[1]+=p[i]*s.candidates[i].dy}return{map:[map.dx,map.dy],mean,p}}};
}
function evaluateTranslation(train,test){
 const result={training:train.length,testing:test.length,models:{}};
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,err=(p,t)=>Math.hypot(p[0]-t[0],p[1]-t[1]);
 for(const [name,groups] of Object.entries({ring:["ring"],print:["print"],joint:["ring","print"]})){const m=fitTranslation(train,groups),rows=test.map(s=>{const p=m.predict(s);return {family:s.family,condition:s.condition,truth:s.truth,sites:s.observedSites,map:p.map,mean:p.mean,mapError:err(p.map,s.truth),meanError:err(p.mean,s.truth),nominalError:err([0,0],s.truth),topProbability:Math.max(...p.p)}});result.models[name]={w:m.w,sd:m.sd,meanMapError:mean(rows.map(r=>r.mapError)),meanPosteriorError:mean(rows.map(r=>r.meanError)),withinHalfPixel:rows.filter(r=>r.mapError<=.5).length,rows}}
 return result;
}
export {translatedMarkCorpus,translationEvidence,fitTranslation,evaluateTranslation};
