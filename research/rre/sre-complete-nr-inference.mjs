// RRE-23f/g: complete NR hypotheses, retaining rejected-format and exception mass.
// Research only. Product's existing four-slot grammar is preserved.
function validNR(s,allowLeadingZeros=false){
 return s==="    "||(allowLeadingZeros?/^[0-9]+(?:\.[0-9]+)? *$/:/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/).test(s);
}
function nrDistribution(slots,poseRows,weights,allowLeadingZeros=false){
 if(slots.length!==4||weights.length!==poseRows.length||!weights.length||weights.some(w=>!Number.isFinite(w)||w<0)||Math.abs(weights.reduce((s,w)=>s+w,0)-1)>1e-8)throw Error("Invalid NR input");
 const symbols=slots.map(s=>[" ",...s.choices.map(c=>c.symbol)]);
 for(const a of symbols)if(new Set(a).size!==a.length||a.some(x=>x.length!==1))throw Error("Invalid NR symbol set");
 for(const row of poseRows)if(row.length!==4||row.some((p,j)=>p.length!==symbols[j].length+1||p.some(x=>!Number.isFinite(x)||x<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-8))throw Error("Invalid slot probability");
 let legal=0,best=null,bestP=-1,nonException=0;
 for(let i=0;i<poseRows.length;i++)nonException+=weights[i]*poseRows[i].reduce((p,q)=>p*(1-q.at(-1)),1);
 const visit=(j,word,indices)=>{if(j===4){if(!validNR(word,allowLeadingZeros))return;let p=0;for(let i=0;i<weights.length;i++)p+=weights[i]*indices.reduce((a,k,l)=>a*poseRows[i][l][k],1);legal+=p;if(p>bestP){bestP=p;best=word;}return;}for(let k=0;k<symbols[j].length;k++)visit(j+1,word+symbols[j][k],[...indices,k]);};
 visit(0,"",[]);
 return {best,bestP,legalMass:legal,invalidFormatMass:Math.max(0,nonException-legal),exceptionMass:Math.max(0,1-nonException)};
}
function slotDecision(slots,poseRows,weights,t,allowLeadingZeros=false){
 const word=slots.map((s,j)=>{const p=poseRows[0][j].map((_,k)=>weights.reduce((a,w,i)=>a+w*poseRows[i][j][k],0)),k=p.indexOf(Math.max(...p));return k===p.length-1||p[k]<t?null:k===0?" ":s.choices[k-1].symbol;});
 return word.includes(null)||!validNR(word.join(""),allowLeadingZeros)?null:word.join("");
}
function nrFixtureSource(source,spec){
 const old='truth.push({id:group.id,mode,selected});const draw=mode==="ghost"?[first]:selected;';
 const next='const spec='+JSON.stringify(spec)+';let actualMode=mode,actualSelected=selected;if(group.nr){const target=spec[group.id.slice(0,2)][Number(group.id.at(-1))];actualMode=target===" "?"blank":target==="*"?"multiple":"normal";actualSelected=target===" "?[]:target==="*"?[first,second]:[group.choices.findIndex(c=>c.symbol===target)];if(actualSelected.includes(-1))throw Error("Unsupported symbol "+target);}else{actualMode=j===5?"blank":"normal";actualSelected=j===5?[]:[first];}truth.push({id:group.id,mode:actualMode,selected:actualSelected});const draw=actualSelected;';
 if(source.split(old).length!==2)throw Error("Renderer drift");
 return source.replace(old,next).replace('amp=mode==="weak"?.11+.12*u():mode==="ghost"?.035+.08*u():.45+.40*u()','amp=.55+.30*u()');
}
function evaluateWholeSheet(f,api,prepare,predict,nodes,weights,t){
 const ids=f.groups.map(g=>g.id),p=prepare(f,api.spatial,api.base,api.soft,api.gray,ids),rows=nodes.map(x=>p.evaluate(x,ids.map((_,i)=>i)).map(predict)),eye=[1,0,0,0,1,0,0,0,1],ref=api.gray.toGrayImage(f.blank),photo=api.gray.toGrayImage(f.photo),components=api.base.measureNumericalBlankInk(ref,eye,f.profile.components);
 const results=[];for(const block of components)for(const item of block.items){
 const truthFor=id=>{const g=f.groups.find(q=>q.id===id),t=f.truth.find(q=>q.id===id);return t.selected.length===0?" ":t.selected.length===1?g.choices[t.selected[0]].symbol:"*";};
 const legacy=api.base.readBubbleRegions(photo,[1,0,nodes[0][0],0,1,nodes[0][1],0,0,1],[item])[0];
 if(item.kind==="mc"){const j=ids.indexOf(item.id),d=rows[0][j].map((_,k)=>weights.reduce((a,w,i)=>a+w*rows[i][j][k],0)),k=d.indexOf(Math.max(...d)),answer=k===d.length-1||d[k]<t?null:k===0?" ":item.choices[k-1].symbol;results.push({id:item.id,kind:item.kind,truth:truthFor(item.id),legacy:legacy.review?null:legacy.rawText??" ",slot:answer,joint:answer});}
 else{const truth=item.slots.map(s=>truthFor(s.id)).join(""),r=rows.map(a=>item.slots.map(s=>a[ids.indexOf(s.id)])),q=nrDistribution(item.slots,r,weights),slot=slotDecision(item.slots,r,weights,t),joint=q.bestP>=t?q.best:null;results.push({id:item.id,kind:item.kind,truth,valid:validNR(truth),legacy:legacy.review?null:legacy.rawText,slot,joint,...q});}
 }return results;
}
export {validNR,nrDistribution,slotDecision,nrFixtureSource,evaluateWholeSheet};
