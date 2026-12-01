// RRE-23b: research shadow adapters; preserve the original search and decisions.
function instrumentRingMetrology(source){
 const change=(a,b)=>{if(source.split(a).length!==2)throw Error("ring contract drift: "+a);source=source.replace(a,b)};
 change("function refinePrintedRing(sample,choice,neighbors,bounds,{strict=false,minRadius=0,maxRadius=Infinity,validationAligned=false}={}){","function refinePrintedRing(sample,choice,neighbors,bounds,{strict=false,minRadius=0,maxRadius=Infinity,validationAligned=false,trace=()=>{}}={}){");
 change("let hit=0,sum=0,inside=0;","let hit=0,sum=0,inside=0;const outerContrasts=[],innerContrasts=[];");
 change("const contrast=outer-mid,innerContrast=inner-mid;","const contrast=outer-mid,innerContrast=inner-mid;outerContrasts.push(contrast);innerContrasts.push(innerContrast);");
 change("if(validationAligned&&(hit<15||inside<8||ringScore<20))return null;","const qualified=!(validationAligned&&(hit<15||inside<8||ringScore<20));trace({kind:'candidate',x:X,y:Y,radius:R,hit,inside,ringScore,sectors,score:validationAligned?sectors*100+ringScore:ringScore,qualified,outerContrasts,innerContrasts,pitch,min,cap});if(!qualified)return null;");
 change("if(!best)return strict?null:choice;","if(!best){trace({kind:'decision',reason:'no-qualified-candidate'});return strict?null:choice;}");
 change("const baseline=evaluate(x,y,clamp(r,min,cap));","const baseline=evaluate(x,y,clamp(r,min,cap));trace({kind:'comparison',best,baseline,pitch,min,cap});");
 return source;
}
function instrumentNrAssociations(source){
 const change=(a,b)=>{if(source.split(a).length!==2)throw Error("association contract drift: "+a);source=source.replace(a,b)};
 change("function fitNrTranslation(block,outlines,allChoices){","function fitNrTranslation(block,outlines,allChoices,trace=()=>{}){");
 change("function associate(group,dx,dy,tolerance,excluded=new Set()){","function associate(group,dx,dy,tolerance,excluded=new Set(),stage='seed'){");
 change("const pairs=[];","const pairs=[],observations=[];");
 change("if(error<=tolerance(s))pairs.push({s,o,error});","const cap=tolerance(s);observations.push({column:s.c,row:s.r,symbol:s.choice.symbol,outline:outlines.indexOf(o),dx:o.x-s.choice.x,dy:o.y-s.choice.y,error,tolerance:cap,eligible:error<=cap});if(error<=cap)pairs.push({s,o,error});");
 change("return pairs.filter(({s,o})=>{if(usedSites.has(s)||usedOutlines.has(o))return false;usedSites.add(s);usedOutlines.add(o);return true;});","const selected=pairs.filter(({s,o})=>{if(usedSites.has(s)||usedOutlines.has(o))return false;usedSites.add(s);usedOutlines.add(o);return true;});trace({kind:'association',stage,dx,dy,observations,selected:selected.map(({s,o,error})=>({column:s.c,row:s.r,symbol:s.choice.symbol,outline:outlines.indexOf(o),error,dx:o.x-s.choice.x,dy:o.y-s.choice.y}))});return selected;");
 change("if(seed.length<15||[0,1,2,3].some(c=>seed.filter(p=>p.s.c===c).length<3))return null;","if(seed.length<15||[0,1,2,3].some(c=>seed.filter(p=>p.s.c===c).length<3)){trace({kind:'rejection',stage:'seed'});return null;}");
 change("if(shift<.12*radius||shift>.65*radius||limit.some(l=>shift>l))return null;","trace({kind:'shift',dx,dy,shift,radius,limit});if(shift<.12*radius||shift>.65*radius||limit.some(l=>shift>l)){trace({kind:'rejection',stage:'shift'});return null;}");
 change("associate(fitSites,dx,dy,s=>.28*s.choice.radius);","associate(fitSites,dx,dy,s=>.28*s.choice.radius,new Set(),'fit');");
 change("if(fitted.length<15||[0,1,2,3].some(c=>fitted.filter(p=>p.s.c===c).length<3))return null;","if(fitted.length<15||[0,1,2,3].some(c=>fitted.filter(p=>p.s.c===c).length<3)){trace({kind:'rejection',stage:'fit'});return null;}");
 change("associate(holdSites,dx,dy,s=>.28*s.choice.radius,used);","associate(holdSites,dx,dy,s=>.28*s.choice.radius,used,'held');");
 change("if(held.length<15||[0,1,2,3].some(c=>held.filter(p=>p.s.c===c).length<3))return null;","if(held.length<15||[0,1,2,3].some(c=>held.filter(p=>p.s.c===c).length<3)){trace({kind:'rejection',stage:'held'});return null;}");
 change("if(before-after<.12*radius)return null;","trace({kind:'validation',before,after,radius});if(before-after<.12*radius){trace({kind:'rejection',stage:'validation'});return null;}");
 return source;
}
function ringSummary(trace,choice,truth){
 const c=trace.filter(x=>x.kind==='candidate'),rank=[...c].sort((a,b)=>b.score-a.score),best=rank[0],qual=rank.filter(x=>x.qualified),top=qual[0],distinct=best&&rank.find(x=>Math.hypot(x.x-best.x,x.y-best.y)>.12*choice.radius||Math.abs(x.radius-best.radius)>.12*choice.radius);
 const simple=x=>x?{x:x.x,y:x.y,radius:x.radius,hit:x.hit,inside:x.inside,score:x.score,ringScore:x.ringScore,sectors:x.sectors,qualified:x.qualified,error:Math.hypot(x.x-truth.x,x.y-truth.y),radiusError:Math.abs(x.radius-truth.radius)}:null;
 return {evaluated:c.length,qualified:qual.length,rejected:c.length-qual.length,best:simple(best),bestQualified:simple(top),distinctMargin:distinct?best.score-distinct.score:null,comparison:trace.find(x=>x.kind==='comparison')??null};
}
function associationSummary(trace){
 const stages=trace.filter(x=>x.kind==='association').map(t=>({stage:t.stage,dx:t.dx,dy:t.dy,observed:t.observations.length,eligible:t.observations.filter(x=>x.eligible).length,selected:t.selected.length,columns:[0,1,2,3].map(c=>t.selected.filter(x=>x.column===c).length),residuals:t.selected.map(x=>x.error),vectors:t.selected.map(x=>[x.column,x.row,x.dx,x.dy])}));
 return {stages,shift:trace.find(x=>x.kind==='shift')??null,validation:trace.find(x=>x.kind==='validation')??null,rejection:trace.find(x=>x.kind==='rejection')?.stage??null};
}
function runGeometryControls(classroomFixture,gray,old,shadow,originalAssoc,newAssoc){
 const cases=["ordinary","seed-offset","radius-offset","weak-contrast","missing-ring","dense-core"],results=[];
 for(let i=0;i<cases.length;i++){
 const type=cases[i],family=85+i,f=classroomFixture(139131+family*7919,family,"ordinary"),block=f.rawProfile.components.find(b=>b.kind==="nr"),item=block.items[0],image=gray.toGrayImage(f.blank),all=item.slots.flatMap(s=>s.choices),rows=[];
 for(let j=0;j<4;j++){const original=item.slots[j].choices.find(c=>c.symbol===String(2+j)),target={...original,x:original.x+(type==="seed-offset"?1.4:0),y:original.y+(type==="seed-offset"?-.8:0),radius:original.radius*(type==="radius-offset"?.76:1)},neighbors=all.map(c=>c===original?target:c),sample=(x,y)=>{let v=gray.grayAt(image,x,y);if(type==="weak-contrast")v=245+(v-245)*.17;if(type==="missing-ring"&&Math.hypot(x-original.x,y-original.y)<original.radius*1.6)v=245;if(type==="dense-core"&&Math.hypot(x-original.x,y-original.y)<original.radius*.65)v=35;return v;};
 const trace=[],options={strict:true,validationAligned:true},a=old(sample,target,neighbors,item.bounds,options),b=shadow(sample,target,neighbors,item.bounds,{...options,trace:t=>trace.push(t)});if(JSON.stringify(a)!==JSON.stringify(b))throw Error("ring parity");
 rows.push({symbol:target.symbol,legacy:a,summary:ringSummary(trace,target,original)});
 }results.push({family,type,rows});
 }
 const association=[];
 for(let i=0;i<6;i++){const family=91+i,f=classroomFixture(149131+family*7919,family,"ordinary"),block=f.rawProfile.components.find(b=>b.kind==="nr"),all=block.items[0].slots.flatMap(s=>s.choices),kind=["ordinary-shift","small-shift","large-shift","missing-column","held-inconsistent","clutter"][i],shift=kind==="small-shift"?[.2,.1]:kind==="large-shift"?[4.5,0]:[1.6,-1.2];let outlines=block.items[0].slots.flatMap((s,c)=>s.choices.map((b,r)=>({...b,x:b.x+shift[0]+(kind==="held-inconsistent"&&(c+r)%2===0?2:0),y:b.y+shift[1]})).filter(()=>kind!=="missing-column"||c!==3));if(kind==="clutter")outlines=outlines.concat(all.slice(0,12).map(b=>({...b,x:b.x+.3,y:b.y-.2})));const trace=[],a=originalAssoc(block,outlines,all),b=newAssoc(block,outlines,all,t=>trace.push(t));if(JSON.stringify(a)!==JSON.stringify(b))throw Error("association parity");association.push({family,kind,shift,legacy:a,summary:associationSummary(trace)});}
 return {ring:results,association};
}
export {instrumentRingMetrology,instrumentNrAssociations,ringSummary,associationSummary,runGeometryControls};
