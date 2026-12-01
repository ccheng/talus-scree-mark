// RRE-23f: compress discrete pose distribution into weighted centroids without dropping probability mass; marginalize response distributions.
function quadrature(candidates,p,k=5){
 if(candidates.length!==p.length||!p.length||p.some(x=>!Number.isFinite(x)||x<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-6)throw Error("Invalid pose distribution");
 const xy=candidates.map(c=>[c.dx,c.dy]),dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
 const mean=xy.reduce((a,x,i)=>[a[0]+p[i]*x[0],a[1]+p[i]*x[1]],[0,0]),centers=[mean];
 while(centers.length<k){let idx=0,best=-1;for(let i=0;i<xy.length;i++){const v=p[i]*Math.min(...centers.map(c=>dist(c,xy[i])));if(v>best){best=v;idx=i}}if(best<=0)break;centers.push(xy[idx].slice())}
 let assignment=[],masses=[];
 for(let iter=0;iter<30;iter++){assignment=xy.map(x=>{let a=0;for(let j=1;j<centers.length;j++)if(dist(x,centers[j])<dist(x,centers[a]))a=j;return a});masses=centers.map(()=>0);const sums=centers.map(()=>[0,0]);for(let i=0;i<xy.length;i++){const j=assignment[i];masses[j]+=p[i];sums[j][0]+=p[i]*xy[i][0];sums[j][1]+=p[i]*xy[i][1]}let change=0;for(let j=0;j<centers.length;j++)if(masses[j]>0){const c=sums[j].map(x=>x/masses[j]);change+=dist(c,centers[j]);centers[j]=c}if(change<1e-12)break;}
 const nodes=centers.map((xy,i)=>({xy,weight:masses[i]})).filter(q=>q.weight>0);
 const rmse=Math.sqrt(xy.reduce((s,x,i)=>s+p[i]*dist(x,centers[assignment[i]]),0));
 return {mean,nodes,rmse,retainedMass:nodes.reduce((s,q)=>s+q.weight,0)};
}
function marginalize(probs,weights){
 if(!probs.length||probs.length!==weights.length||weights.some(w=>!Number.isFinite(w)||w<0)||Math.abs(weights.reduce((s,w)=>s+w,0)-1)>1e-6)throw Error("Invalid quadrature weights");
 const n=probs[0].length;if(probs.some(p=>p.length!==n||p.some(v=>!Number.isFinite(v)||v<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-6))throw Error("Invalid response posterior");
 return Array.from({length:n},(_,j)=>probs.reduce((s,p,i)=>s+weights[i]*p[j],0));
}
function evaluateMarginal(rows,predictions){
 const grouped=new Map();for(let i=0;i<rows.length;i++){const r=rows[i],key=r.family+"/"+r.condition+"/"+r.id;const q=grouped.get(key)??[];q.push({r,i});grouped.set(key,q)}
 const result={groups:grouped.size,models:{}};
 for(const [name,pred] of Object.entries(predictions)){
 const items=[...grouped.values()].map(g=>{const point=g.find(q=>q.r.pose==="mean"),nodes=g.filter(q=>q.r.pose==="node"),r=point.r;if(!nodes.length||nodes.some(q=>JSON.stringify(q.r.selected)!==JSON.stringify(r.selected)))throw Error("unpaired truth");const p=pred[point.i],m=marginalize(nodes.map(q=>pred[q.i]),nodes.map(q=>q.r.weight));const y=r.selected.length===0?0:r.selected.length===1?r.selected[0]+1:r.features.length+1;return {r,y,p,m,disagreement: nodes.reduce((s,q)=>s+q.r.weight*pred[q.i].reduce((v,x,j)=>v+Math.abs(x-m[j]),0)/2,0)}})
 const evaluate=(key,subset)=>{const out={n:subset.length,nll:0,meanExceptionTrueSingle:0,meanExceptionMultiple:0,cutoffs:{}};const single=subset.filter(q=>q.r.selected.length===1),multiple=subset.filter(q=>q.r.selected.length>1);out.meanExceptionTrueSingle=single.reduce((s,q)=>s+q[key].at(-1),0)/Math.max(1,single.length);out.meanExceptionMultiple=multiple.reduce((s,q)=>s+q[key].at(-1),0)/Math.max(1,multiple.length);out.nll=subset.reduce((s,q)=>s-Math.log(Math.max(1e-12,q[key][q.y])),0)/subset.length;for(const t of [.90,.95,.99]){const m={correct:0,wrong:0,review:0,falseBlank:0,falseSingle:0,exceptionTrue:0,exceptionFalse:0};for(const q of subset){const p=q[key],k=p.indexOf(Math.max(...p));if(p[k]<t||k===p.length-1){m.review++;if(p[k]>=t&&k===p.length-1)m[k===q.y?"exceptionTrue":"exceptionFalse"]++;}else if(k===q.y)m.correct++;else{m.wrong++;m[k===0?"falseBlank":"falseSingle"]++}}out.cutoffs[t]=m}return out};
 result.models[name]={mean:evaluate("p",items),marginal:evaluate("m",items),meanPoseDisagreement:items.reduce((s,q)=>s+q.disagreement,0)/items.length,byCondition:Object.fromEntries([...new Set(items.map(q=>q.r.condition))].map(c=>{const s=items.filter(q=>q.r.condition===c);return[c,{mean:evaluate("p",s),marginal:evaluate("m",s)}]}))};
 }return result;
}
export {quadrature,marginalize,evaluateMarginal};
