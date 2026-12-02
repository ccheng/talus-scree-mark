// RRE-23g: add a point estimate and one deterministic probability-weighted pose sample per development response, never use test families in fitting.
function augmentedTraining(train,dev){
 const groups=new Map();for(const r of dev){const k=r.family+"/"+r.id;const a=groups.get(k)??[];a.push(r);groups.set(k,a)}
 const aug=[];let i=0;for(const a of groups.values()){const center=a.find(r=>r.pose==="mean"),nodes=a.filter(r=>r.pose==="node");if(!center||!nodes.length)throw Error("Missing pose observations");const u=((i++*0.61803398875+.31)%1);let cum=0,chosen=nodes.at(-1);for(const n of nodes){cum+=n.weight;if(u<cum){chosen=n;break}}aug.push(center,chosen)}
 return [...train,...aug];
}
function compareAugmented(train,cal,dev,test,fit,fusion,evaluate){
 const augmented=augmentedTraining(train,dev),out={originalTrain:train.length,augmentedTrain:augmented.length,calibration:cal.length,distinctTestGroups:test.filter(r=>r.pose==="mean").length,results:{}};
 for(const [name,rows] of [["fixed",train],["augmented",augmented]]){const p=fusion(rows,cal,test,fit).predictions;out.results[name]=evaluate(test,p)}
 return out;
}
export {augmentedTraining,compareAugmented};
