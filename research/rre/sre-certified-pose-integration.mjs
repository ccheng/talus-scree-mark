// RRE-23f: finite-grid decision certificates. Conditional model and pose distribution assumed fixed; no claim of physical calibration.
function certifiedPoseDecision(nodes,threshold=.95){
 if(!nodes.length||threshold<=.5||threshold>1)throw Error("Invalid integration control");
 const n=nodes[0].p.length,total=nodes.reduce((s,q)=>s+q.weight,0);
 if(Math.abs(total-1)>1e-8||nodes.some(q=>q.weight<0||!Number.isFinite(q.weight)||q.p.length!==n||q.p.some(x=>!Number.isFinite(x)||x<0)||Math.abs(q.p.reduce((s,x)=>s+x,0)-1)>1e-8))throw Error("Invalid conditional distributions");
 const order=nodes.map((q,i)=>({...q,i})).sort((a,b)=>b.weight-a.weight||a.i-b.i),lower=Array(n).fill(0);
 let mass=0;
 for(let i=0;i<order.length;i++){
  const {weight,p}=order[i];mass+=weight;for(let j=0;j<n;j++)lower[j]+=weight*p[j];
  const remainder=Math.max(0,total-mass),upper=lower.map(x=>Math.min(1,x+remainder)),allowed=lower.slice(0,-1),winner=allowed.indexOf(Math.max(...allowed));
  if(lower[winner]>=threshold+1e-12)return{decision:winner,evaluated:i+1,mass,remainder,lower:[...lower],upper,certified:true};
  if(upper.slice(0,-1).every(x=>x<threshold-1e-12))return{decision:-1,evaluated:i+1,mass,remainder,lower:[...lower],upper,certified:true};
 }
 const winner=lower.indexOf(Math.max(...lower)),decision=winner<n-1&&lower[winner]>=threshold?winner:-1;
 return{decision,evaluated:order.length,mass,remainder:0,lower:[...lower],upper:[...lower],certified:true};
}
function certificateBenchmark(rows,predictions){
 const groups=new Map();rows.forEach((r,i)=>{if(r.method!=="exact")return;const key=r.family+"/"+r.id,a=groups.get(key)??[];a.push({r,i});groups.set(key,a)});
 const result={groups:groups.size,models:{}};
 for(const [name,pred] of Object.entries(predictions)){const out={};for(const t of [.90,.95,.99]){const items=[];for(const [id,g] of groups){const nodes=g.map(q=>({weight:q.r.weight,p:pred[q.i]})),cert=certifiedPoseDecision(nodes,t),p=nodes[0].p.map((_,j)=>nodes.reduce((s,q)=>s+q.weight*q.p[j],0)),k=p.indexOf(Math.max(...p)),exact=k<p.length-1&&p[k]>=t?k:-1;if(cert.decision!==exact)throw Error("Certificate decision disagrees with exact integration");for(let j=0;j<p.length;j++)if(p[j]<cert.lower[j]-1e-10||p[j]>cert.upper[j]+1e-10)throw Error("Certificate interval violation");items.push({id,decision:exact,evaluated:cert.evaluated,full:nodes.length,mass:cert.mass,remaining:cert.remainder});}out[t]={items,totalEvaluated:items.reduce((s,q)=>s+q.evaluated,0),totalFull:items.reduce((s,q)=>s+q.full,0),sharedPoseCount:Math.max(...items.map(q=>q.evaluated))};}result.models[name]=out;}return result;
}
export {certifiedPoseDecision,certificateBenchmark};
