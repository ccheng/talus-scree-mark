// Research-only lazy callback integration. Finite normalized pose support and conditional model assumed fixed.
function lazyCertifiedBatch(weights, groupSizes, evaluatePose, threshold=.95){
 if(!weights.length||!groupSizes.length||threshold<=.5||threshold>1||weights.some(x=>!Number.isFinite(x)||x<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-8||groupSizes.some(n=>!Number.isInteger(n)||n<3))throw Error("Invalid batch input");
 const order=weights.map((weight,index)=>({weight,index})).sort((a,b)=>b.weight-a.weight||a.index-b.index),total=weights.reduce((a,b)=>a+b,0),states=groupSizes.map(n=>({lower:Array(n).fill(0),decision:null,evaluated:0,mass:0}));let poseCalls=0,groupCalls=0;
 for(const {weight,index} of order){const active=states.flatMap((s,i)=>s.decision===null?[i]:[]);if(!active.length)break;const rows=evaluatePose(index,active);if(!Array.isArray(rows)||rows.length!==active.length)throw Error("Invalid callback rows");poseCalls++;groupCalls+=active.length;
 for(let k=0;k<active.length;k++){const s=states[active[k]],p=rows[k];if(!p||p.length!==s.lower.length||p.some(x=>!Number.isFinite(x)||x<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error("Invalid conditional probability");s.mass+=weight;s.evaluated++;for(let j=0;j<p.length;j++)s.lower[j]+=weight*p[j];const rem=Math.max(0,total-s.mass),allowed=s.lower.slice(0,-1),winner=allowed.indexOf(Math.max(...allowed));if(allowed[winner]>=threshold+1e-12)s.decision=winner;else if(allowed.every(v=>v+rem<threshold-1e-12))s.decision=-1;else if(poseCalls===order.length)s.decision=allowed[winner]>=threshold?winner:-1;}
 }
 return {poseCalls,groupCalls,groups:states.map(s=>({decision:s.decision,evaluated:s.evaluated,mass:s.mass,lower:s.lower,upper:s.lower.map(x=>Math.min(1,x+Math.max(0,total-s.mass)))}))};
}
function verifyLazyCertifiedBatch(lazy){
 let z=38172;const u=()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return(z+.5)/4294967296},norm=a=>{const s=a.reduce((a,b)=>a+b,0);return a.map(x=>x/s)};let n=0,poseCalls=0,groupCalls=0,full=0;
 for(let i=0;i<120;i++){const weights=norm(Array.from({length:19},()=>u()**3)),sizes=[3,5,12],p=weights.map(()=>sizes.map(s=>norm(Array.from({length:s},()=>u()**2))));if(i%3===0){for(const row of p)row[0]=[.999,.0005,.0005];}if(i%3===1){for(const row of p)row[1]=[.999,.00025,.00025,.00025,.00025];}
 for(const t of [.9,.95,.99]){let calls=0,groups=0;const r=lazy(weights,sizes,(k,a)=>{calls++;groups+=a.length;return a.map(j=>p[k][j])},t);if(calls!==r.poseCalls||groups!==r.groupCalls)throw Error("Callback count mismatch");for(let j=0;j<sizes.length;j++){const exact=Array.from({length:sizes[j]},(_,k)=>weights.reduce((a,w,i)=>a+w*p[i][j][k],0)),k=exact.indexOf(Math.max(...exact)),d=k<sizes[j]-1&&exact[k]>=t?k:-1,g=r.groups[j];if(d!==g.decision||exact.some((v,k)=>v<g.lower[k]-1e-10||v>g.upper[k]+1e-10))throw Error("Lazy decision or bound mismatch");n++;}poseCalls+=calls;groupCalls+=groups;full+=weights.length*sizes.length;}}
 return {decisions:n,poseCalls,groupCalls,fullGroupCalls:full};
}
export {lazyCertifiedBatch,verifyLazyCertifiedBatch};
