// RRE-15–17: exact set hypotheses, ambiguity and conservative sheet adaptation. Research only.
function robustHypotheses(scores,{sigma=.025,center=0,ambiguity=true,prior=[.2,.72,.08],offsetScale=.035,maxCount=scores.length}={}){
 const n=scores.length;if(n<2||n>12||scores.some(x=>!Number.isFinite(x)))return {state:"review",reason:"unsupported-input"};
 const lse=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))};
 const norm=(x,m,s)=>-.5*((x-m)/s)**2-Math.log(s),mix=(x,components)=>lse(components.map(([w,m,s])=>Math.log(w)+norm(x,m,s)));
 const offsets=[-3,-2,-1,0,1,2,3].map(x=>x*offsetScale),ow=offsets.map(x=>-.5*(x/offsetScale)**2),on=lse(ow);
 const count=Array(1<<n).fill(0),comb=Array(n+1).fill(0);for(let k=0;k<count.length;k++){if(k)count[k]=count[k>>1]+(k&1);comb[count[k]]++}
 const tail=Array.from({length:n+1},(_,k)=>k>=2&&k<=maxCount?0.45**(k-2):0),tn=tail.reduce((a,b)=>a+b,0),cp=[prior[0],prior[1],...tail.slice(2).map(x=>tn?prior[2]*x/tn:0)];
 const terms=offsets.map((o,i)=>{const x=scores.map(s=>s-center-o),a=x.map(v=>ambiguity?mix(v,[[.90,0,sigma],[.06,.045,Math.hypot(sigma,.02)],[.04,.085,Math.hypot(sigma,.026)]]):norm(v,0,sigma)),b=x.map(v=>mix(v,[[.12,.065,Math.hypot(sigma,.02)],[.16,.11,Math.hypot(sigma,.027)],[.25,.19,Math.hypot(sigma,.04)],[.27,.30,Math.hypot(sigma,.055)],[.20,.48,Math.hypot(sigma,.07)]]));const ratios=b.map((v,j)=>v-a[j]),sums=new Float64Array(count.length);for(let k=1;k<count.length;k++){const low=k&-k;sums[k]=sums[k^low]+ratios[31-Math.clz32(low)]}return {base:a.reduce((s,v)=>s+v,0)+ow[i]-on,sums}});
 const logs=count.map((c,k)=>cp[c]>0?Math.log(cp[c]/comb[c])+lse(terms.map(t=>t.base+t.sums[k])):-Infinity),z=lse(logs),classP=[0,0,0],marginals=Array(n).fill(0);let best=0;
 for(let k=0;k<logs.length;k++){const p=Math.exp(logs[k]-z);classP[Math.min(2,count[k])]+=p;if(logs[k]>logs[best])best=k;for(let i=0;i<n;i++)if(k&(1<<i))marginals[i]+=p}
 return {best:Array.from({length:n},(_,i)=>i).filter(i=>best&(1<<i)),prob:Math.exp(logs[best]-z),classP,marginals};
}
function robustResponse(rows,{ambiguity=true,adapt=false,guard=false,threshold=.985,maxCount=12}={}){
 const med=a=>{const s=[...a].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]}, lower=rows.flatMap(r=>[...r.scores].sort((a,b)=>a-b).slice(0,Math.max(1,r.scores.length-2))),center=med(lower),sigma=Math.max(.025,1.4826*med(lower.map(x=>Math.abs(x-center)))),fixed=[.2,.72,.08],opts={sigma,center,ambiguity,maxCount},base=rows.map(r=>robustHypotheses(r.scores,{...opts,prior:fixed}));
 // One shrinkage update from fixed-model responsibilities, excluding the current response.
 const sums=base.reduce((a,r)=>a.map((v,i)=>v+r.classP[i]),[0,0,0]);
 return rows.map((r,i)=>{const b=base[i],prior=fixed.map((v,j)=>(20*v+sums[j]-b.classP[j])/(20+rows.length-1)),p=adapt?robustHypotheses(r.scores,{...opts,prior}):b;const agree=b.best.join()===p.best.join(),certain=p.prob>=threshold&&(!guard||(agree&&b.prob>=threshold));return {state:certain?'accepted':'review',indices:certain?p.best:[],p:p.prob,prior};});
}
function stressA(){
 const scenarios=[['ordinary',[.15,.80,.05],.22,.018,.018,0],['blank-heavy',[.80,.18,.02],.22,.018,.018,0],['all-blank',[1,0,0],.22,.018,.018,0],['weak',[.15,.80,.05],.075,.018,.018,0],['erasures',[.35,.60,.05],.22,.018,.018,.065],['offset',[.15,.80,.05],.22,.025,.070,0],['triple',[.10,.70,.10],.22,.018,.018,0],['dense',[.1,.35,.15],.22,.018,.018,0]];
 const methods={restricted:{maxCount:2,ambiguity:false},general:{ambiguity:false},ambiguous:{},adapt:{adapt:true},guard:{adapt:true,guard:true}},out={};
 for(const [name,mix,amp,noise,offset,ghost] of scenarios){out[name]={};for(const k of Object.keys(methods))out[name][k]={correct:0,wrong:0,review:0,falseBlank:0,falseMark:0,wrongSet:0};for(let seed=0;seed<6;seed++){let x=(140031+7919*seed)>>>0;const u=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return (x+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());const rows=[],truth=[];for(let i=0;i<60;i++){const n=i%2?10:4,p=u(),c=p<mix[0]?0:p<mix[0]+mix[1]?1:p<mix[0]+mix[1]+mix[2]?2:name==='dense'?n:3,t=[];while(t.length<c){const k=Math.floor(u()*n);if(!t.includes(k))t.push(k)}t.sort((a,b)=>a-b);const o=offset*g(),scores=Array.from({length:n},(_,j)=>o+noise*g()+(t.includes(j)?Math.max(.015,amp*(.6+.8*u())):0));if(ghost&&!c)scores[Math.floor(u()*n)]+=ghost*(.5+u());rows.push({scores});truth.push(t)}
 for(const [k,opt] of Object.entries(methods)){const q=robustResponse(rows,opt),m=out[name][k];for(let i=0;i<q.length;i++){const r=q[i],t=truth[i];if(r.state==='review'){m.review++;continue}if(r.indices.join()===t.join()){m.correct++;continue}m.wrong++;if(!r.indices.length)m.falseBlank++;else if(!t.length)m.falseMark++;else m.wrongSet++}}}}
 return out;
}
export {robustHypotheses,robustResponse,stressA};
