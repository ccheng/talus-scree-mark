// RRE-21–22: explicit document hypotheses and geometry/mark coupling. Research only.
function createLayouts(){
 const a={id:'expected',anchors:[],rings:[]};
 for(let b=0;b<3;b++){
  const x=40+100*b;
  for(let i=0;i<8;i++)a.anchors.push({x:x+(i%2)*48,y:35+Math.floor(i/2)*62,block:b,fit:i%4<2,signature:[(i*7+b*11)%19/19,(i*13+b*3)%23/23]});
  for(let row=0;row<4;row++)for(let col=0;col<4;col++)a.rings.push({x:x+6+col*12,y:62+row*51,block:b,group:4*b+row,choice:col});
 }
 const copy=(id)=>({id,anchors:a.anchors.map(q=>({...q,signature:[...q.signature]})),rings:a.rings.map(q=>({...q}))});
 const b=copy('known-alternative');for(const p of b.anchors)if(p.block===1&&!p.fit)p.signature=p.signature.map(v=>(v+.40)%1);for(const p of b.rings)if(p.block===1&&p.group===5)p.y+=7;
 const c=copy('unknown-layout');for(const p of c.anchors)if(!p.fit)p.signature=p.signature.map(v=>(v+.29)%1);for(const p of c.rings)if(p.block===2&&p.group===10)p.y-=8;
 const d=copy('same-geometry-different-text');for(const p of d.anchors)if(!p.fit&&p.block!==0)p.signature=p.signature.map(v=>(v+.32)%1);
 const e=copy('unknown-row-shift');for(const p of e.rings)if(p.block===1&&p.group===5)p.y+=7;
 return {a,b,c,d,e,duplicate:copy('visually-identical-alternative')};
}
function makeObservation(layout,seed,scenario){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const {id,anchors,rings}=layout,dx=(u()-.5)*12,dy=(u()-.5)*12,warp=Array.from({length:3},()=>[(u()-.5)*(scenario==='warp'?10:3),(u()-.5)*(scenario==='warp'?10:3)]),noise=scenario==='noisy'?1.4:.50,drop=scenario==='partial'?.58:scenario==='noisy'?.12:.03;
 const project=p=>({x:p.x+dx+warp[p.block][0],y:p.y+dy+warp[p.block][1]});
 const a=anchors.filter(()=>u()>drop).map(p=>{const q=project(p);return {x:q.x+noise*g(),y:q.y+noise*g(),signature:p.signature.map(v=>v+(scenario==='noisy'?.09:.025)*g())}});
 const r=rings.filter(()=>u()>drop).map(p=>{const q=project(p);return {x:q.x+noise*g(),y:q.y+noise*g()}});
 const truth=Array.from({length:12},()=>{const p=u();return p<.16?[]:p<.26?[0,2]:[Math.floor(u()*4)]});
 const marks=rings.filter(p=>truth[p.group].includes(p.choice)).map(p=>({...project(p),strength:.27+.10*u()}));
 // Marks are observed indirectly via attenuation at the proposed sample location.
 return {anchors:a,rings:r,marks,truth,actual:id,geometry:rings.map(project)};
}
function inferLayout(template,obs,{identity=true,local=true}={}){
 const med=a=>{if(!a.length)return 0;const z=[...a].sort((a,b)=>a-b);return z[Math.floor(z.length/2)]};
 const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),descriptor=(p,q)=>Math.hypot(...p.signature.map((v,i)=>v-q.signature[i]));
 const add=(p,t)=>({x:p.x+t.x,y:p.y+t.y});
 const match=(points,observed,transform,limit,desc=false)=>{
   const candidates=[];for(let i=0;i<points.length;i++)for(let j=0;j<observed.length;j++){const p=points[i],q=observed[j],dist=distance(add(p,transform(p)),q),d=desc?descriptor(p,q):0;if(dist<=limit)candidates.push({i,j,dist,d,cost:dist+(desc?8*d:0)})}
   candidates.sort((a,b)=>a.cost-b.cost);const iSeen=new Set(),jSeen=new Set(),matched=[];for(const c of candidates){if(iSeen.has(c.i)||jSeen.has(c.j))continue;iSeen.add(c.i);jSeen.add(c.j);matched.push({...c,p:points[c.i],q:observed[c.j]})}return matched;
 };
 const fit=template.anchors.filter(p=>p.fit),hold=template.anchors.filter(p=>!p.fit),initial=match(fit,obs.anchors,()=>({x:0,y:0}),16,identity);
 if(initial.length<6)return {id:template.id,available:false,loss:Infinity};
 const global={x:med(initial.map(c=>c.q.x-c.p.x)),y:med(initial.map(c=>c.q.y-c.p.y))},offsets=Array.from({length:3},(_,b)=>{
   const m=initial.filter(c=>c.p.block===b);if(!local||m.length<2)return global;const x=med(m.map(c=>c.q.x-c.p.x)),y=med(m.map(c=>c.q.y-c.p.y));return {x:global.x+Math.max(-6,Math.min(6,x-global.x))*.9,y:global.y+Math.max(-6,Math.min(6,y-global.y))*.9}
 });
 const transform=p=>offsets[p.block],matchedFit=match(fit,obs.anchors,transform,7,identity);
 const used=new Set(matchedFit.map(c=>c.j)),held=match(hold,obs.anchors.filter((_,i)=>!used.has(i)),transform,7,identity),rings=match(template.rings,obs.rings,transform,7,false);
 const coverage=held.length/hold.length,ringCoverage=rings.length/template.rings.length;
 const blockCoverage=Array.from({length:3},(_,b)=>held.filter(c=>c.p.block===b).length/hold.filter(p=>p.block===b).length);
 const anchorResidual=held.reduce((a,c)=>a+Math.min(9,c.dist**2/1.5**2),0)+(hold.length-held.length)*9;
 const ringResidual=rings.reduce((a,c)=>a+Math.min(9,c.dist**2/1.5**2),0)+(template.rings.length-rings.length)*9;
 const semantic=held.reduce((a,c)=>a+Math.min(16,c.d**2/.10**2),0)+(hold.length-held.length)*16;
 const maxGroupResidual=Math.max(...Array.from({length:12},(_,g)=>{const q=rings.filter(c=>c.p.group===g);return q.length<3?9:q.reduce((a,c)=>a+Math.min(9,c.dist**2/1.5**2),0)/q.length}));
 const loss=anchorResidual/hold.length+ringResidual/template.rings.length+(identity?semantic/hold.length:0)+.25*maxGroupResidual;
 return {id:template.id,available:true,loss,coverage,ringCoverage,blockCoverage,maxGroupResidual,offsets,project:p=>add(p,transform(p)),anchorLoss:anchorResidual/hold.length,ringLoss:ringResidual/template.rings.length,semanticLoss:semantic/hold.length};
}
function decideDocument(layouts,obs,mode){
 const fit=layouts.map(t=>inferLayout(t,obs,{identity:mode!=='geometry',local:mode!=='global'})).filter(x=>x.available).sort((a,b)=>a.loss-b.loss),best=fit[0];
 if(!best)return {state:'unknown',reason:'no-fit'};
 // Research thresholds, fixed before executing this benchmark, not calibrated.
 if(best.coverage<.67||best.ringCoverage<.80||Math.min(...best.blockCoverage)<.50||best.loss>(mode==='geometry'?5:7)||best.maxGroupResidual>6)return {state:'unknown',reason:'poor-evidence',best};
 if(mode!=='geometry'&&best.semanticLoss>2.5)return {state:'unknown',reason:'semantic-disagreement',best};
 if(fit.length>1&&fit[1].loss-best.loss<.65)return {state:'unknown',reason:'ambiguous-alternatives',best};
 return {state:best.id==='expected'?'accept':'reject-other',best};
}
function experimentC(){
 const L=createLayouts(),cases=[['ordinary',L.a],['warp',L.a],['noisy',L.a],['partial',L.a],['known-alternative',L.b],['unknown-layout',L.c],['same-geometry-different-text',L.d],['unknown-row-shift',L.e],['identical-registered-alternative',L.duplicate]],modes=['geometry','global','joint'],out={};
 for(const [name,doc] of cases){out[name]={};for(const mode of modes)out[name][mode]={accept:0,other:0,unknown:0,correctResponses:0,wrongResponses:0,reviewResponses:0,meanGeometryError:0,geometries:0};
 for(let seed=0;seed<40;seed++){
   const obs=makeObservation(doc,91021+3571*seed,name),layouts=name==='identical-registered-alternative'?[L.a,L.b,L.duplicate]:[L.a,L.b];
   for(const mode of modes){const d=decideDocument(layouts,obs,mode),m=out[name][mode];if(d.state==='reject-other'){m.other++;continue}if(d.state==='unknown'){m.unknown++;continue}m.accept++;
     if(doc.id==='expected'){m.meanGeometryError+=L.a.rings.reduce((a,p,i)=>{const q=d.best.project(p),r=obs.geometry[i];return a+Math.hypot(q.x-r.x,q.y-r.y)},0)/L.a.rings.length;m.geometries++}
     // This simple attenuated-ink observation is a coupling diagnostic, not the Batch A or B classifier.
     const rows=Array.from({length:12},()=>[]);for(const p of L.a.rings){const q=d.best.project(p),score=obs.marks.reduce((a,r)=>Math.max(a,r.strength*Math.exp(-(Math.hypot(q.x-r.x,q.y-r.y)**2)/18)),0);rows[p.group].push(score)}
     for(let g=0;g<12;g++){const row=rows[g];if(row.some(v=>v>.045&&v<.18)){m.reviewResponses++;continue}const recognized=row.flatMap((v,i)=>v>=.18?[i]:[]);if(recognized.join()===obs.truth[g].join())m.correctResponses++;else m.wrongResponses++}
   }
 }
 for(const mode of modes){const m=out[name][mode];m.meanGeometryError=m.geometries?+(m.meanGeometryError/m.geometries).toFixed(3):null}
 }return out;
}
export {createLayouts,makeObservation,inferLayout,decideDocument,experimentC};
