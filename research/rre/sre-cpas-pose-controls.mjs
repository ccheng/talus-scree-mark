// Research diagnostic: paired identical rasters with nominal vs known translation. Never use oracle pose in deployment.
function poseAwareCollector(source){
 const start=source.indexOf("function collectMarkEvidence("),end=source.indexOf("\nexport {",start);
 if(start<0||end<0)throw Error("collector source drift");
 let body=source.slice(start,end);
 const replace=(a,b)=>{if(body.split(a).length!==2)throw Error("collector source mismatch: "+a);body=body.replace(a,b)};
 replace("condition){","condition,completedPose=[1,0,0,0,1,0,0,0,1]){");
 replace("soft.observeBubble(photo,eye,c)","soft.observeBubble(photo,completedPose,c)");
 replace("spatial.samplePatch(photo,eye,c,g.nr)","spatial.samplePatch(photo,completedPose,c,g.nr)");
 replace("base.readBubbleRegions(photo,eye,","base.readBubbleRegions(photo,completedPose,");
 return Function(body+"\nreturn collectMarkEvidence;")();
}
function collectPairedPose(collector,fixture,spatial,base,soft,gray,families,conditions,seedBase=122131){
 const rows=[];for(const family of families)for(const condition of conditions){
 const known=condition==="shift"?[1,0,2,0,1,-1.6,0,0,1]:condition==="combined"?[1,0,-1.7,0,1,1.4,0,0,1]:[1,0,0,0,1,0,0,0,1];
 const seed=seedBase+family*7919;
 for(const [pose,m] of [["nominal",[1,0,0,0,1,0,0,0,1]],["oracle",known]]){
 const r=collector(fixture,spatial,base,soft,gray,seed,family,condition,m);
 rows.push(...r.map(q=>({...q,pose,seed})));
 }}
 return rows;
}
function compactPoseRows(rows){
 return JSON.stringify(rows,(_,v)=>typeof v==="number"?Math.round(v*1e6)/1e6:v);
}
export {poseAwareCollector,collectPairedPose,compactPoseRows};
