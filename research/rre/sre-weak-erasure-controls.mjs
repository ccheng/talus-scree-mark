// RRE-23c/g: overlapping weak mark and erased-mark image controls, known geometry.
function weakCorpusSource(source,variant){
 const old='amp=mode==="weak"?.11+.12*u():mode==="ghost"?.035+.08*u():.45+.40*u()';
 const next=variant==="overlap"?'amp=mode==="weak"?.065+.16*u():mode==="ghost"?.055+.16*u():.45+.40*u()':old;
 if(source.split(old).length!==2)throw Error("renderer drift");
 // Erasure texture is deliberately synthetic, not a physical model of all erasures.
 const pattern='ink=amp*Math.exp(-(d**4))*(.7+.3*u())';
 const revised=variant==="overlap"?'ink=amp*Math.exp(-(d**4))*(mode==="ghost"?(.35+.65*u())*(.65+.35*Math.sin((x-c.x)*1.8+(y-c.y)*.6)**2):(.7+.3*u()))':pattern;
 if(source.split(pattern).length!==2)throw Error("renderer pattern drift");
 return source.replace(old,next).replace(pattern,revised);
}
function weakRows(f,api,prepare,xy){
 const ids=f.groups.map(g=>g.id),p=prepare(f,api.spatial,api.base,api.soft,api.gray,ids);
 return p.evaluate(xy,ids.map((_,i)=>i));
}
function scoreWeak(rows,predict,threshold){
 const out={correct:0,wrong:0,review:0,falseBlank:0,falseSingle:0,byMode:{}};
 for(const r of rows){const p=predict(r),k=p.indexOf(Math.max(...p)),truth=r.selected.length===0?0:r.selected.length===1?r.selected[0]+1:p.length-1,d=k<p.length-1&&p[k]>=threshold?k:-1;
 const m=out.byMode[r.mode]??={n:0,correct:0,wrong:0,review:0,falseBlank:0,falseSingle:0};m.n++;
 const outcome=d<0?"review":d===truth?"correct":"wrong";out[outcome]++;m[outcome]++;
 if(d===0&&truth!==0){out.falseBlank++;m.falseBlank++;}if(d>0&&truth===0){out.falseSingle++;m.falseSingle++;}
 }
 return out;
}
export {weakCorpusSource,weakRows,scoreWeak};
