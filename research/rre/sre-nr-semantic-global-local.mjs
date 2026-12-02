// RRE-23g: combine existing global affine/quadratic CV with local column residual evidence.
// Semantic observations are synthetic glyph features, not actual OCR. Review-only.
function compareGlobalLocal(rows,audits,fit,predict,frozen){
 const med=a=>{const x=[...a].sort((u,v)=>u-v);return x.length?(x[(x.length-1)>>1]+x[x.length>>1])/2:0;},sig=x=>1/(1+Math.exp(-x));
 const rms=(p,q)=>Math.sqrt(p.reduce((s,v,i)=>s+(v[0]-q[i][0])**2+(v[1]-q[i][1])**2,0)/p.length);
 const blend=(a,b,w)=>a.map((v,i)=>[v[0]*(1-w)+b[i][0]*w,v[1]*(1-w)+b[i][1]*w]);
 function predictModels(sites,weight){
  const a=fit(sites,'affine'),b=fit(sites,'quadratic');if(!a||!b)throw Error('degenerate fit');
  return blend(Array.from({length:40},(_,i)=>predict(a,i,'affine')),Array.from({length:40},(_,i)=>predict(b,i,'quadratic')),weight);
 }
 function columnResidual(sites,centers){
  return Array.from({length:4},(_,c)=>{const s=sites.filter(t=>t.column===c);return {n:s.length,xy:[med(s.map(t=>t.witness[0]-centers[t.index][0])),med(s.map(t=>t.witness[1]-centers[t.index][1]))]};});
 }
 const correct=(p,delta,w)=>p.map((v,i)=>[v[0]+delta[i%4].xy[0]*w,v[1]+delta[i%4].xy[1]*w]);
 const data=rows.map(r=>{
  const sites=audits[r.family].sites.filter(s=>s.witness),w=sig(frozen.bias+frozen.slope*r.features[5]),global=blend(r.affine,r.quadratic,w),delta=columnResidual(sites,global);
  // Held-row diagnostics refit both original models on training rows only;
  // global mixing weight is frozen from full-grid geometry diagnostic, so this
  // is conditional residual validation, not a fully nested CV estimate.
  let sum0=0,sum1=0,n=0;
  for(let row=0;row<10;row++){
   const tr=sites.filter(s=>s.row!==row),held=sites.filter(s=>s.row===row);if(!held.length)continue;
   const p=predictModels(tr,w),q=correct(p,columnResidual(tr,p),1);
   for(const t of held){sum0+=(p[t.index][0]-t.witness[0])**2+(p[t.index][1]-t.witness[1])**2;sum1+=(q[t.index][0]-t.witness[0])**2+(q[t.index][1]-t.witness[1])**2;n++;}
  }
  const cv0=Math.sqrt(sum0/n),cv1=Math.sqrt(sum1/n);
  return {r,global,delta,weight:w,cv0,cv1,gain:cv0-cv1};
 });
 const train=data.filter(x=>x.r.family<24&&!x.r.contradictions),test=data.filter(x=>x.r.family>=40),loss=(x,w)=>rms(correct(x.global,x.delta,w),x.r.truth)**2;
 const constants=[0,.25,.5,.75,1].map(w=>({w,loss:train.reduce((s,x)=>s+loss(x,w),0)/train.length})).sort((a,b)=>a.loss-b.loss),fixed=constants[0].w;
 const options=[];for(const slope of [0,1,2,4,8,16,32])for(const bias of [-4,-3,-2,-1,0,1,2])options.push({slope,bias,loss:train.reduce((s,x)=>s+loss(x,sig(bias+slope*x.gain)),0)/train.length});
 options.sort((a,b)=>a.loss-b.loss);const model=options[0];
 const evaluated=test.map(x=>({family:x.r.family,kind:x.r.kind,contradictions:x.r.contradictions,originalStatus:x.r.originalStatus,affine:x.r.affineError,quadratic:x.r.quadraticError,adaptiveGlobal:rms(x.global,x.r.truth),fixedLocal:Math.sqrt(loss(x,fixed)),adaptiveLocal:Math.sqrt(loss(x,sig(model.bias+model.slope*x.gain))),globalWeight:x.weight,localWeight:sig(model.bias+model.slope*x.gain),cvGlobal:x.cv0,cvLocal:x.cv1,gain:x.gain,delta:x.delta}));
 const clean=evaluated.filter(x=>!x.contradictions),keys=['affine','quadratic','adaptiveGlobal','fixedLocal','adaptiveLocal'],summary=Object.fromEntries(keys.map(k=>[k,clean.reduce((s,x)=>s+x[k],0)/clean.length])),byKind={};
 for(const kind of new Set(clean.map(x=>x.kind))){const group=clean.filter(x=>x.kind===kind);byKind[kind]=Object.fromEntries(keys.map(k=>[k,group.reduce((s,x)=>s+x[k],0)/group.length]));}
 return {train:train.length,test:test.length,noncontradictory:clean.length,frozenGlobal:frozen,fixed,model,summary,byKind,evaluated};
}
export {compareGlobalLocal};
