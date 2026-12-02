// Research: surface original NR reference-enrollment decisions and underlying raw measures.
function instrumentNRBaseline(source){
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error("baseline contract drift "+a);source=source.replace(a,b);};
 replace("function measureNumericalBlankInk(image, matrix, components) {","function measureNumericalBlankInk(image, matrix, components, trace=()=>{}) {");
 replace("const slots = uncalibrated.map(({ choices }) => choices.map((choice) => {\n        const { score } = observeBubble(image, matrix, choice);","const observed = uncalibrated.map(({ choices }) => choices.map(choice=>observeBubble(image,matrix,choice)));\n      const slots = uncalibrated.map(({ choices }, j) => choices.map((choice,k) => {\n        const { score } = observed[j][k];");
 replace("if (printedSlots < 3) return { ...item, slots: uncalibrated };","if (printedSlots < 3) { trace({id:item.id,printedSlots,slots,observed,denseDigits:[]}); return { ...item, slots: uncalibrated }; }");
 replace("return { ...item, slots: uncalibrated.map(({ choices, ...slot }, position) => ({","trace({id:item.id,printedSlots,slots,observed,denseDigits:[...denseDigits]});\n      return { ...item, slots: uncalibrated.map(({ choices, ...slot }, position) => ({");
 return source;
}
function surfacedNR(f,api,nodes){
 const eye=[1,0,0,0,1,0,0,0,1],ref=api.gray.toGrayImage(f.blank),photo=api.gray.toGrayImage(f.photo),traces=new Map();
 const components=api.shadow.measureNumericalBlankInk(ref,eye,f.profile.components,t=>traces.set(t.id,t));
 if(JSON.stringify(components)!==JSON.stringify(api.base.measureNumericalBlankInk(ref,eye,f.profile.components)))throw Error("reference enrollment parity");
 const stripResearch=x=>JSON.parse(JSON.stringify(x,(k,v)=>k==="research"?undefined:v)),mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length),safe=x=>Number.isFinite(x)?x:0,quant=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor((b.length-1)*p)]??0};
 const items=components.filter(b=>b.kind==="nr").flatMap(b=>b.items),counts={referenceItems:items.length,poseBubbleParity:0,rejectedBaseline:0,observedRejected:0};
 const frames=nodes.map(xy=>{const m=[1,0,xy[0],0,1,xy[1],0,0,1];return items.map(item=>{const trace=traces.get(item.id);return item.slots.map((slot,j)=>{
 const gt=f.truth.find(t=>t.id===slot.id),cs=slot.choices,pitch=Math.min(...cs.flatMap((a,i)=>cs.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))))/cs[0].radius,strip=api.spatial.backgroundStrip(pitch);
 const features=cs.map((c,k)=>{const q=api.shadow.observeBubble(photo,m,c),legacy=api.base.observeBubble(photo,m,c);if(JSON.stringify(stripResearch(q))!==JSON.stringify(legacy))throw Error("bubble parity "+slot.id);counts.poseBubbleParity++;
 const a=q.research,b=trace.observed[j][k].research,raw=b?.rawScore,qualified=c.blankInk,patch=api.spatial.samplePatch(photo,m,c,true),rp=api.spatial.samplePatch(ref,eye,c,true),p=patch&&api.spatial.completionFeatures(patch,rp,strip,true);
 if(qualified===undefined){counts.rejectedBaseline++;if(Number.isFinite(raw))counts.observedRejected++;}
 const available=!!a&&!!b&&a.contrast>1&&b.contrast>1;
 const core=available?a.coreSamples.map((v,i)=>(q.quality.background-v)/a.contrast-(trace.observed[j][k].quality.background-b.coreSamples[i])/b.contrast):[];
 const z=[Number(available),safe(raw),Number(qualified!==undefined),safe(trace.slots[j][k]),Number(trace.denseDigits.includes(c.symbol)),trace.printedSlots/4,Number(c.symbol==="."),Number(c.symbol==="0"),j/3,safe(a?.rawScore)-safe(raw),mean(core),mean(core.map(v=>Math.max(0,v))),mean(core.map(v=>Math.abs(v))),quant(core,.1),quant(core,.9),mean(core.map(v=>Number(v>.15))),safe(b?.contrast)/255,safe(b?.support)];
 return {s:[Number(Boolean(a)),safe(a?.signed),safe(a?.rawScore),qualified??0,safe(q.quality.contrast)/255,safe(q.quality.outlineSupport),safe(q.quality.background)/255],p:p?Array.from(p):null,z};});
 return {id:slot.id,nr:true,family:f.family,condition:f.condition,mode:gt.mode,selected:gt.selected,legacy:-1,features};
 });});});
 return {items,frames,counts};
}
function fitSurfaced(train,cal,cpasRows,fitModel,variant,hidden){
 const transform=r=>cpasRows({...r,features:r.features.map(f=>({...f,s:variant==="base"?f.s:variant==="reference"?f.s.concat(f.z.slice(0,10),f.z.slice(16)):f.s.concat(f.z)}))},"joint");
 const tr=train.map(transform),ca=cal.map(transform),classes=fitModel(tr.map(r=>r.classRow),{hidden,epochs:95}),choice=fitModel(tr.flatMap(r=>r.choiceRow?[r.choiceRow]:[]),{hidden:[],epochs:95});
 const sm=z=>{const m=Math.max(...z),a=z.map(v=>Math.exp(v-m)),s=a.reduce((x,y)=>x+y,0);return a.map(v=>v/s)};
 const temp=(m,rows)=>[.5,.7,1,1.4,2,3].sort((a,b)=>loss(m,rows,a)-loss(m,rows,b))[0],loss=(m,rows,t)=>rows.reduce((a,r)=>a-Math.log(Math.max(1e-12,sm(m.logits(r).map(x=>x/t))[r.y])),0)/rows.length;
 const tc=temp(classes,ca.map(r=>r.classRow)),ts=temp(choice,ca.flatMap(r=>r.choiceRow?[r.choiceRow]:[]));
 return {tc,ts,predict:r=>{const q=transform(r),p=sm(classes.logits(q.classRow).map(x=>x/tc)),s=sm(choice.logits({xs:q.choiceXs}).map(x=>x/ts));return [p[0],...s.map(x=>x*p[1]),p[2]]}};
}
function evaluateSurfaced(sheets,model,nrDistribution,validNR,t=.95){
 const result={slots:{correct:0,wrong:0,review:0},blankSlots:{correct:0,wrong:0,review:0},valid:{correct:0,wrong:0,review:0},invalid:{withheld:0,accepted:0},whole:{exact:0,total:0},rows:[]};
 for(const sheet of sheets){let whole=true,allValid=true;for(let i=0;i<sheet.items.length;i++){
 const item=sheet.items[i],frames=sheet.frames.map(a=>a[i]),weights=frames.length===1?[1]:[.6,.2,.2],p=frames.map(a=>a.map(model.predict)),truth=frames[0].map((r,j)=>r.selected.length===0?" ":r.selected.length===1?item.slots[j].choices[r.selected[0]].symbol:"*").join("");
 for(let j=0;j<4;j++){const a=p[0][j].map((_,k)=>weights.reduce((v,w,l)=>v+w*p[l][j][k],0)),k=a.indexOf(Math.max(...a)),ans=a[k]<t||k===a.length-1?null:k===0?" ":item.slots[j].choices[k-1].symbol,out=ans===null?"review":ans===truth[j]?"correct":"wrong";result.slots[out]++;if(truth[j]===" ")result.blankSlots[out]++;}
 const q=nrDistribution(item.slots,p,weights),ans=q.bestP>=t?q.best:null,valid=validNR(truth),out=ans===null?"review":ans===truth?"correct":"wrong";if(valid)result.valid[out]++;else{allValid=false;result.invalid[ans===null?"withheld":"accepted"]++}if(out!=="correct")whole=false;result.rows.push({family:frames[0][0].family,id:item.id,truth,answer:ans,bestP:q.bestP,invalidMass:q.invalidFormatMass,exceptionMass:q.exceptionMass});
 }if(allValid){result.whole.total++;if(whole)result.whole.exact++;}}
 return result;
}
export {instrumentNRBaseline,surfacedNR,fitSurfaced,evaluateSurfaced};
