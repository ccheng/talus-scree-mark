// RRE-23e/g: factorized and bag-of-experts fusion of actual SRE/CPAS engineered observations.
function cpasRows(r,config){
 const useS=config!=="cpas",useP=config!=="sre",mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length),safe=x=>Number.isFinite(x)?x:0;
 const features=r.features.map(f=>[...(useS?f.s.map(safe):[]),...(useP?[Number(!!f.p),...[1,6,7,8,9,10,37,58].map(i=>safe(f.p?.[i]))]:[])]);
 const summary=a=>{const z=[...a].sort((x,y)=>y-x);return [z[0],z[1],z[0]-z[1],mean(z),z[z.length-1]]};
 const D=features[0].length,columns=Array.from({length:D},(_,i)=>features.map(x=>x[i])),global=[r.nr?1:0,features.length/11,...columns.flatMap(summary)];
 const cls=Array.from({length:3},(_,k)=>Array.from({length:3},(_,j)=>j===k?[1,...global]:Array(global.length+1).fill(0)).flat());
 const xs=features.map((v,i)=>[r.nr?1:0,...v,...v.map((a,j)=>a-Math.max(...columns[j].filter((_,k)=>k!==i))),...v.map((a,j)=>a-mean(columns[j]))]);
 const k=r.selected.length===0?0:r.selected.length===1?1:2,y=k===0?0:k===1?r.selected[0]+1:r.features.length+1;
 return {classRow:{xs:cls,y:k},choiceRow:k===1?{xs,y:r.selected[0]}:null,choiceXs:xs,n:r.features.length,y,legacy:r.legacy,condition:r.condition,mode:r.mode};
}
function cpasFusion(train,cal,test,fitModel){
 const softmax=z=>{const m=Math.max(...z),a=z.map(x=>Math.exp(x-m)),s=a.reduce((a,b)=>a+b,0);return a.map(x=>x/s)},temperatures=[.5,.7,1,1.4,2,3],calibrate=(rows,model)=>temperatures.slice().sort((a,b)=>loss(rows,model,a)-loss(rows,model,b))[0],loss=(rows,model,T)=>rows.reduce((s,r)=>s-Math.log(Math.max(1e-12,softmax(model.logits(r).map(v=>v/T))[r.y])),0)/rows.length;
 const configs={sre:{feature:"sre",hidden:[]},cpas:{feature:"cpas",hidden:[]},joint:{feature:"joint",hidden:[]},jointANN:{feature:"joint",hidden:[12,6]}},predictions={},out={train:train.length,cal:cal.length,test:test.length,models:{},baseline:{}};
 for(const [name,c] of Object.entries(configs)){
  const tr=train.map(r=>cpasRows(r,c.feature)),ca=cal.map(r=>cpasRows(r,c.feature)),te=test.map(r=>cpasRows(r,c.feature)),cr=tr.map(r=>r.classRow),sr=tr.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),cm=fitModel(cr,{hidden:c.hidden,epochs:95}),sm=fitModel(sr,{hidden:[],epochs:95}),tc=calibrate(ca.map(r=>r.classRow),cm),ts=calibrate(ca.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),sm);
  predictions[name]=te.map(r=>{const pc=softmax(cm.logits(r.classRow).map(x=>x/tc)),ps=softmax(sm.logits({xs:r.choiceXs}).map(x=>x/ts));return [pc[0],...ps.map(v=>v*pc[1]),pc[2]]});out.models[name]={tc,ts};
 }
 predictions.mixture=predictions.sre.map((p,i)=>p.map((v,j)=>(v+predictions.cpas[i][j])/2));
 predictions.geometric=predictions.sre.map((p,i)=>{const z=p.map((v,j)=>Math.sqrt(v*predictions.cpas[i][j])),s=z.reduce((a,b)=>a+b,0);return z.map(v=>v/s)});
 const rows=test.map(r=>cpasRows(r,"sre")),evaluate=(rows,pred)=>{const m={n:rows.length,nll:0,choiceCorrect:0,choiceN:0,cutoffs:{}};for(let i=0;i<rows.length;i++){const r=rows[i],p=pred[i];m.nll-=Math.log(Math.max(1e-12,p[r.y]));if(r.y>0&&r.y<=r.n){m.choiceN++;const q=p.slice(1,-1);m.choiceCorrect+=Number(q.indexOf(Math.max(...q))+1===r.y)}}m.nll=+(m.nll/rows.length).toFixed(4);
 for(const t of [.90,.95,.99]){const x={correct:0,wrong:0,review:0,falseBlank:0,falseSingle:0,exceptionsFlagged:0};rows.forEach((r,i)=>{const p=pred[i],k=p.indexOf(Math.max(...p));if(p[k]<t||k===r.n+1){x.review++;if(p[k]>=t&&k===r.n+1)x.exceptionsFlagged++;return}if(k===r.y)x.correct++;else{x.wrong++;if(k===0)x.falseBlank++;else x.falseSingle++}});m.cutoffs[t]=x}return m};
 const groups=[...new Set(rows.map(r=>r.condition))];for(const [name,pred] of Object.entries(predictions)){out.models[name]??={};out.models[name].all=evaluate(rows,pred);out.models[name].byCondition=Object.fromEntries(groups.map(c=>{const ids=rows.map((r,i)=>r.condition===c?i:-1).filter(i=>i>=0);return [c,evaluate(ids.map(i=>rows[i]),ids.map(i=>pred[i]))]}))}
 for(const condition of ["all",...groups]){const a=rows.filter(r=>condition==="all"||r.condition===condition),m={n:a.length,correct:0,wrong:0,review:0};for(const r of a)m[r.legacy<0?"review":r.legacy===r.y?"correct":"wrong"]++;out.baseline[condition]=m}return {result:out,predictions};
}
export {cpasRows,cpasFusion};
