// RRE-23f/g: per-column geometry-conditioned continuous mark evidence and bounded complete-answer inference.
function instrumentLocalMarkFrames(source){
 const a="const frames=nodes.map(xy=>{const m=[1,0,xy[0],0,1,xy[1],0,0,1];return items.map(item=>{const trace=traces.get(item.id);return item.slots.map((slot,j)=>{";
 const b="const frames=nodes.map(node=>{return items.map(item=>{const trace=traces.get(item.id);return item.slots.map((slot,j)=>{const xy=node[slot.id];if(!xy)return null;const m=[1,0,xy[0],0,1,xy[1],0,0,1];";
 if(source.split(a).length!==2)throw Error('local mark frames source drift');return source.replace(a,b);
}
function chainPartition(rows,emit,sigma=.85,mix=.30){
 const n=rows[0].candidates.length;let f=rows[0].candidates.map((c,k)=>c.p*emit[0][k]);
 for(let j=1;j<rows.length;j++){const a=rows[j-1].candidates,b=rows[j].candidates,next=Array(n).fill(0);
 for(let i=0;i<n;i++){const z=b.map(c=>Math.exp(-((a[i].xy[0]-c.xy[0])**2+(a[i].xy[1]-c.xy[1])**2)/(2*sigma*sigma))),s=z.reduce((u,v)=>u+v,0);for(let k=0;k<n;k++)next[k]+=f[i]*((1-mix)*z[k]/s+mix/n);}
 f=next.map((v,k)=>v*b[k].p*emit[j][k]);}
 return f.reduce((a,b)=>a+b,0);
}
function responseBounds(item,rows,probs,validNR,graph=false){
 const key=graph?'g':'p',lower=rows.map((r,j)=>{const n=item.slots[j].choices.length+2,p=Array(n).fill(0);r.candidates.forEach((c,k)=>{const q=probs[j][k];if(q)q.forEach((v,l)=>p[l]+=c[key]*v);});return p;});
 const omitted=rows.map((r,j)=>r.candidates.reduce((a,c,k)=>a+(probs[j][k]?0:c[key]),0));
 const picks=lower.map(p=>p.indexOf(Math.max(...p))),word=picks.map((k,j)=>k===0?' ':k===lower[j].length-1?'*':item.slots[j].choices[k-1].symbol).join('');
 if(!validNR(word))return {word,lower:0,upper:1,omitted,reason:'invalid-candidate'};
 let lo,hi;
 if(graph){const norm=chainPartition(rows,rows.map(r=>r.candidates.map(()=>1)));if(!(norm>0))throw Error('empty chain');
 const e=rows.map((r,j)=>r.candidates.map((_,k)=>probs[j][k]?.[picks[j]]??0));
 const u=rows.map((r,j)=>r.candidates.map((_,k)=>probs[j][k]?.[picks[j]]??1));
 lo=chainPartition(rows,e)/norm;hi=chainPartition(rows,u)/norm;
 }else{lo=lower.reduce((a,p,j)=>a*p[picks[j]],1);hi=lower.reduce((a,p,j)=>a*Math.min(1,p[picks[j]]+omitted[j]),1);}
 return {word,lower:lo,upper:hi,omitted,reason:'bounded-candidate'};
}
function evaluateJointSheet(f,geometry,api,localFrames,predict,nrDistribution,validNR,limit=8,t=.95){
 const nodes=[],tags=[],rows=geometry.rows,add=(tag,coords)=>{tags.push(tag);nodes.push(Object.fromEntries(rows.map((r,j)=>[r.id,coords[j]]).filter(x=>x[1])));};
 add('nominal',rows.map(()=>[0,0]));add('legacyPose',rows.map(r=>r.legacyShift));add('mean',rows.map(r=>r.mean));add('graphMean',rows.map(r=>r.graphMean));add('oracle',rows.map(r=>r.truth));
 const selected=rows.map(r=>{const order=r.candidates.map((c,i)=>({i,w:Math.max(c.p,c.g)})).sort((a,b)=>b.w-a.w),a=[];let p=0,g=0;for(const q of order){a.push(q.i);p+=r.candidates[q.i].p;g+=r.candidates[q.i].g;if(a.length>=limit||Math.min(p,g)>=.995)break;}return a;});
 for(let k=0;k<Math.max(...selected.map(a=>a.length));k++)add('grid'+k,rows.map((r,j)=>r.candidates[selected[j][k]]?.xy));
 const start=Date.now(),data=localFrames(f,api,nodes),prob=data.frames.map(a=>a.map(b=>b.map(r=>r?predict(r):null))),ms=Date.now()-start,out=[];
 for(let i=0;i<data.items.length;i++){const item=data.items[i],local=rows.slice(i*4,i*4+4);if(item.slots.some((s,j)=>s.id!==local[j].id))throw Error('slot alignment');
 const truth=data.frames[0][i].map((r,j)=>r.selected.length===0?' ':r.selected.length===1?item.slots[j].choices[r.selected[0]].symbol:'*').join('');
 const observable=local.every(r=>r.support>=.8),methods={};
 for(let k=0;k<5;k++){const q=nrDistribution(item.slots,[prob[k][i]],[1]);methods[tags[k]]={word:q.best,lower:q.bestP,upper:q.bestP};}
 const grid=local.map((r,j)=>{const p=Array(r.candidates.length).fill(null);selected[i*4+j].forEach((index,k)=>p[index]=prob[5+k][i][j]);return p;});
 methods.independent=responseBounds(item,local,grid,validNR,false);methods.graph=responseBounds(item,local,grid,validNR,true);
 for(const v of Object.values(methods)){v.unguarded=v.lower>=t&&validNR(v.word)?v.word:null;v.answer=observable?v.unguarded:null;}
 out.push({id:item.id,truth,valid:validNR(truth),observable,erased:local.some(r=>r.erased),selected:selected.slice(i*4,i*4+4).map(a=>a.length),methods});
 }return {family:f.family,ms,counts:data.counts,items:out};
}
export {instrumentLocalMarkFrames,chainPartition,responseBounds,evaluateJointSheet};
