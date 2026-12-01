// Research only: actual on-demand pixel extraction and fixed-model certified inference.
function fitGeometricPredictor(train,cal,fitModel,cpasRows){
 const sm=z=>{const m=Math.max(...z),p=z.map(x=>Math.exp(x-m)),s=p.reduce((a,b)=>a+b,0);return p.map(x=>x/s)};
 const temps=[.5,.7,1,1.4,2,3],loss=(rows,m,t)=>rows.reduce((a,r)=>a-Math.log(Math.max(1e-12,sm(m.logits(r).map(x=>x/t))[r.y])),0)/rows.length;
 const models=["sre","cpas"].map(feature=>{
  const tr=train.map(r=>cpasRows(r,feature)),ca=cal.map(r=>cpasRows(r,feature));
  const cm=fitModel(tr.map(r=>r.classRow),{hidden:[],epochs:95}),ch=fitModel(tr.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),{hidden:[],epochs:95});
  const cr=ca.map(r=>r.classRow),sr=ca.flatMap(r=>r.choiceRow?[r.choiceRow]:[]);
  const tc=temps.slice().sort((a,b)=>loss(cr,cm,a)-loss(cr,cm,b))[0],ts=temps.slice().sort((a,b)=>loss(sr,ch,a)-loss(sr,ch,b))[0];
  return {feature,cm,ch,tc,ts};
 });
 return {temperatures:models.map(m=>[m.tc,m.ts]),predict:r=>{
  const [a,b]=models.map(({feature,cm,ch,tc,ts})=>{const q=cpasRows(r,feature),p=sm(cm.logits(q.classRow).map(x=>x/tc)),s=sm(ch.logits({xs:q.choiceXs}).map(x=>x/ts));return [p[0],...s.map(v=>v*p[1]),p[2]]});
  const z=a.map((v,j)=>Math.sqrt(v*b[j])),s=z.reduce((a,b)=>a+b,0);return z.map(v=>v/s);
 }};
}
function prepareLazyPixels(f,spatial,base,soft,gray,ids){
 const eye=[1,0,0,0,1,0,0,0,1],ref=gray.toGrayImage(f.blank),photo=gray.toGrayImage(f.photo);
 const components=base.measureNumericalBlankInk(ref,eye,f.profile.components),choices=new Map(components.flatMap(b=>b.items.flatMap(i=>i.kind==="mc"?[[i.id,i.choices]]:i.slots.map(s=>[s.id,s.choices]))));
 const groups=ids.map(id=>{const j=f.groups.findIndex(g=>g.id===id),g=f.groups[j],cs=choices.get(id),pitch=Math.min(...cs.flatMap((a,i)=>cs.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))))/cs[0].radius,strip=spatial.backgroundStrip(pitch);return {g,cs,strip,refs:cs.map(c=>spatial.samplePatch(ref,eye,c,g.nr)),truth:f.truth[j]}});
 let bubbles=0;
 return {groups,sizes:groups.map(g=>g.cs.length+2),bubbleCalls:()=>bubbles,evaluate:(xy,active)=>{const [x,y]=xy,m=[1,0,x,0,1,y,0,0,1];return active.map(j=>{const {g,cs,strip,refs,truth}=groups[j];const features=cs.map((c,i)=>{bubbles++;const q=soft.observeBubble(photo,m,c),a=q.research,p=spatial.samplePatch(photo,m,c,g.nr),v=p&&spatial.completionFeatures(p,refs[i],strip,g.nr);return {s:[Number(Boolean(a)),a?.signed??0,a?.rawScore??0,c.blankInk??0,(q.quality.contrast??0)/255,q.quality.outlineSupport??0,(q.quality.background??0)/255],p:v?Array.from(v):null}});return {family:f.family,condition:f.condition,id:g.id,nr:g.nr,mode:truth.mode,selected:truth.selected,legacy:-1,features}})}};
}
function runPixelCase(f,ids,nodes,weights,predict,api,lazy,threshold=.95,order="full-first"){
 const active=ids.map((_,i)=>i),prep=()=>prepareLazyPixels(f,api.spatial,api.base,api.soft,api.gray,ids);
 const full=()=>{const begin=Date.now(),p=prep(),setupMs=Date.now()-begin,t=Date.now(),rows=nodes.map(x=>p.evaluate(x,active).map(predict)),ms=Date.now()-t;return {p,rows,ms,setupMs}};
 const adaptive=()=>{const begin=Date.now(),p=prep(),setupMs=Date.now()-begin,t=Date.now(),r=lazy(weights,p.sizes,(k,a)=>p.evaluate(nodes[k],a).map(predict),threshold),ms=Date.now()-t;return {p,r,ms,setupMs}};
 let a,b;if(order==="full-first"){a=full();b=adaptive()}else{b=adaptive();a=full()}
 const result={family:f.family,condition:f.condition,threshold,order,nodes:nodes.length,groups:ids.length,fullGroups:nodes.length*ids.length,lazyGroups:b.r.groupCalls,fullBubbles:a.p.bubbleCalls(),lazyBubbles:b.p.bubbleCalls(),fullMs:a.ms,lazyMs:b.ms,fullSetupMs:a.setupMs,lazySetupMs:b.setupMs,decisions:[]};
 for(let j=0;j<ids.length;j++){const p=a.rows[0][j].map((_,k)=>weights.reduce((s,w,i)=>s+w*a.rows[i][j][k],0)),k=p.indexOf(Math.max(...p)),d=k<p.length-1&&p[k]>=threshold?k:-1,g=b.r.groups[j];if(d!==g.decision||p.some((v,k)=>v<g.lower[k]-1e-10||v>g.upper[k]+1e-10))throw Error("pixel certificate mismatch "+ids[j]);const truth=a.p.groups[j].truth,expected=truth.selected.length===0?0:truth.selected.length===1?truth.selected[0]+1:p.length-1;result.decisions.push({id:ids[j],mode:truth.mode,expected,decision:d,evaluated:g.evaluated,maxProbability:p[k],outcome:d<0?"review":d===expected?"correct":"wrong"});}
 return result;
}
function prescribedGrid(centers,step=.75,extent=3){
 const nodes=[];for(let y=-extent;y<=extent;y++)for(let x=-extent;x<=extent;x++)nodes.push([x*step,y*step]);
 const mass=nodes.map(([x,y])=>centers.reduce((s,[cx,cy,sigma])=>s+Math.exp(-((x-cx)**2+(y-cy)**2)/(2*sigma*sigma)),0)),total=mass.reduce((a,b)=>a+b,0);return {nodes,weights:mass.map(w=>w/total)};
}
export {fitGeometricPredictor,prepareLazyPixels,runPixelCase,prescribedGrid};
