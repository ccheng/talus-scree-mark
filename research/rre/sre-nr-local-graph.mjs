// Research-only: recover suppressed ring evidence and compare spatial factors.
function expandObservability(source){
 const a="if (!Number.isFinite(origin)) return { supported: false, reason: 'unobservable' };",b="if (origin < .10) return { supported: false, reason: 'weak-outline', origin };";
 if(source.split(a).length!==2||source.split(b).length!==2)throw Error("origin contract drift");
 const probe="for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const u=i*.08,v=j*.08,value=score(u,v);trace({kind:'candidate',u,v,value:Number.isFinite(value)?value:null,suppressed:true});}";
 return source.replace(a,"if (!Number.isFinite(origin)) {"+probe+"return { supported: false, reason: 'unobservable' };}").replace(b,"if (origin < .10) {"+probe+"return { supported: false, reason: 'weak-outline', origin };}");
}
function deformSlots(f,kind,seed){
 const {width:w,height:h,pixels}=f.photo,copy=new Uint8ClampedArray(pixels),truth={};
 const get=(x,y)=>x>=0&&x<w&&y>=0&&y<h?pixels[(y*w+x)*4]:245;
 const interp=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;return (1-v)*((1-u)*get(i,j)+u*get(i+1,j))+v*((1-u)*get(i,j+1)+u*get(i+1,j+1));};
 for(const block of f.profile.components.filter(b=>b.kind==='nr'))for(const item of block.items){
 const slots=item.slots,pitch=slots[1].choices[0].x-slots[0].choices[0].x;
 for(const [j,s] of slots.entries()){
 const x=s.choices[0].x,r=s.choices[0].radius,sign=block.id==='BN1'?1:-1,phase=(seed%7-3)*.08;
 let dx=sign*(1.25+phase),dy=sign*(-1.0+phase);
 if(kind==='smooth'){dx+=.22*(j-1.5);dy+=.20*(j-1.5);}
 if(kind==='alternating'){dx=(j%2?1:-1)*(1.9+phase);dy=(j%2?-1:1)*(1.1+phase);}
 if(kind==='none'){dx=0;dy=0;}
 if(kind==='offset'){dx=sign*(2.5+phase);dy=sign*(-1.8+phase);}
 const erased=kind==='occluded'&&j===2;
 truth[s.id]={dx,dy,erased,block:block.id,col:j};
 const left=Math.ceil(x-pitch/2),right=Math.ceil(x+pitch/2),top=Math.floor(Math.min(...s.choices.map(c=>c.y))-r-4),bottom=Math.ceil(Math.max(...s.choices.map(c=>c.y))+r+4);
 for(let y=top;y<=bottom;y++)for(let i=left;i<right;i++){
 const k=(y*w+i)*4,v=erased?245:interp(i-dx,y-dy);copy[k]=copy[k+1]=copy[k+2]=v;
 }
 }
 }
 return {...f,photo:{width:w,height:h,pixels:copy},localTruth:truth};
}
function collectLocal(f,api){
 const gray=api.gray.toGrayImage(f.photo),reg={status:'registered',pageToSource:[1,0,0,0,1,0,0,0,1]},rows=[];
 for(const b of f.profile.components.filter(b=>b.kind==='nr'))for(const item of b.items)for(const slot of item.slots){
 const a=api.original(gray,reg,slot.choices),trace=[],shadow=api.expanded(gray,reg,slot.choices,t=>trace.push(t));
 if(JSON.stringify(a)!==JSON.stringify(shadow))throw Error('legacy parity '+slot.id);
 const poseTrace=[],correction=api.pose(gray,reg,slot.choices,t=>poseTrace.push(t));
 const r=poseTrace.find(t=>t.kind==='resolution')?.radius;if(!Number.isFinite(r))throw Error('radius missing');
 const p=poseTrace.filter(t=>t.kind==='candidate'),g=p.filter(t=>t.group===0);
 const allRings=slot.choices.map(c=>{const trace=[];const result=api.inspect((x,y)=>api.gray.grayAt(gray,c.x+x*c.radius,c.y+y*c.radius),false,t=>trace.push(t));return {c,result,trace};});
 // Common physical-offset grid: each existing per-ring search uses its own radius; renderer has equal radii.
 if(slot.choices.some(c=>Math.abs(c.radius-r)>1e-9))throw Error('different radii need interpolation');
 const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,med=a=>{const q=[...a].sort((x,y)=>x-y);return q.length?(q[(q.length-1)>>1]+q[q.length>>1])/2:0;};
 const candidates=g.map((t,i)=>{
 const other=p.find(x=>x.group===1&&x.u===t.u&&x.v===t.v);if(!other)throw Error('split grid');
 const ring=allRings.map(q=>q.trace.find(x=>x.kind==='candidate'&&x.u===t.u&&x.v===t.v)?.value).filter(Number.isFinite);
 const vals=[t.value,other.value].filter(Number.isFinite),supports=[t.support,other.support].filter(Number.isFinite);
 return {dx:t.u*r,dy:t.v*r,split:[mean(vals),Math.min(...(vals.length?vals:[0])),mean(supports),-Math.abs((t.value??0)-(other.value??0))],ring:[mean(ring),med(ring),mean(ring.map(x=>Number(x>=.10))),ring.length/slot.choices.length],ringCount:ring.length};
 });
 // Compare on shared +/- .32 normalized support, avoiding artificial missing edge features.
 const grid=candidates.filter(c=>Math.abs(c.dx/r)<=.32+1e-9&&Math.abs(c.dy/r)<=.32+1e-9);
 const truth=f.localTruth[slot.id],suppressed=trace.filter(t=>t.kind==='candidate'&&t.suppressed===true),weak=allRings.filter(q=>q.result.reason==='weak-outline'||q.result.reason==='unobservable');
 const recovery=weak.map(q=>{const good=q.trace.filter(t=>t.kind==='candidate'&&Number.isFinite(t.value)).sort((a,b)=>b.value-a.value)[0];return {origin:q.result.origin??null,best:good?.value??null,dx:good?good.u*r:null,dy:good?good.v*r:null};});
 rows.push({family:f.family,condition:f.condition,id:slot.id,block:truth.block,col:truth.col,truth:[truth.dx,truth.dy],erased:truth.erased,candidates:grid,legacyState:a.state,legacyShift:correction.status==='proposed'?[correction.dx,correction.dy]:[0,0],suppressed:suppressed.length,nominalWeak:weak.length,recovery});
 }
 return rows;
}
function smoothChain(rows,prob,sigma=.85,mix=.30){
 const n=rows[0].candidates.length,trans=[];
 for(let j=1;j<rows.length;j++){const a=rows[j-1].candidates,b=rows[j].candidates;trans.push(a.map(x=>{const z=b.map(y=>Math.exp(-((x.dx-y.dx)**2+(x.dy-y.dy)**2)/(2*sigma*sigma))),s=z.reduce((u,v)=>u+v,0);return z.map(v=>(1-mix)*v/s+mix/n);}));}
 const norm=a=>{const s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s);},forward=[prob[0]],back=Array(rows.length);back[rows.length-1]=Array(n).fill(1/n);
 for(let j=1;j<rows.length;j++)forward.push(norm(prob[j].map((v,k)=>v*forward[j-1].reduce((s,q,i)=>s+q*trans[j-1][i][k],0))));
 for(let j=rows.length-2;j>=0;j--)back[j]=norm(trans[j].map(t=>t.reduce((s,v,k)=>s+v*prob[j+1][k]*back[j+1][k],0)));
 return forward.map((a,j)=>norm(a.map((v,k)=>v*back[j][k])));
}
function evaluateLocal(sheets,models){
 const out={};
 const mean=(row,p)=>row.candidates.reduce((a,c,i)=>[a[0]+c.dx*p[i],a[1]+c.dy*p[i]],[0,0]);
 for(const [name,model] of Object.entries(models)){
 const data=[];for(const sheet of sheets){const rows=sheet.rows,ps=rows.map(r=>model.predict(r).p),smooth=[];
 for(let j=0;j<rows.length;j+=4)smooth.push(...smoothChain(rows.slice(j,j+4),ps.slice(j,j+4)));
 for(let j=0;j<rows.length;j++){const r=rows[j],err=a=>Math.hypot(a[0]-r.truth[0],a[1]-r.truth[1]),a=mean(r,ps[j]),b=mean(r,smooth[j]);data.push({family:r.family,id:r.id,kind:sheet.kind,erased:r.erased,legacyError:err(r.legacyShift),independentError:err(a),graphError:err(b),legacyState:r.legacyState,independentMean:a,graphMean:b});}}
 const summary={};for(const k of ['all',...new Set(data.map(r=>r.kind))]){const a=data.filter(r=>!r.erased&&(k==='all'||r.kind===k));summary[k]={n:a.length,legacy:a.reduce((s,r)=>s+r.legacyError,0)/a.length,independent:a.reduce((s,r)=>s+r.independentError,0)/a.length,graph:a.reduce((s,r)=>s+r.graphError,0)/a.length};}
 out[name]={summary,rows:data};
 }return out;
}
export {expandObservability,deformSlots,collectLocal,smoothChain,evaluateLocal};
