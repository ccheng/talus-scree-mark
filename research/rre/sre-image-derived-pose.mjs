// RRE-23f/g research: image-derived pose distribution, no oracle supplied to predictor.
function imagePoseEvidence(f,api){
 // Existing translationEvidence uses truth only as returned metadata, not for feature extraction.
 const s=api.translationEvidence(api,()=>f,0,f.family,f.condition,null);
 if(s.truth!==null)throw Error("Oracle metadata unexpectedly present");
 return s;
}
function poseSummary(s,model,truth){
 const q=model.predict(s),dist=c=>Math.hypot(c.dx-truth[0],c.dy-truth[1]);
 const massWithin=r=>s.candidates.reduce((a,c,i)=>a+(dist(c)<=r?q.p[i]:0),0);
 const edgeMass=s.candidates.reduce((a,c,i)=>a+(Math.abs(c.dx)===3||Math.abs(c.dy)===3?q.p[i]:0),0);
 const entropy=-q.p.reduce((a,p)=>a+(p>0?p*Math.log(p):0),0);
 return {map:q.map,mean:q.mean,mapError:Math.hypot(q.map[0]-truth[0],q.map[1]-truth[1]),meanError:Math.hypot(q.mean[0]-truth[0],q.mean[1]-truth[1]),massWithinHalf:massWithin(.5),massWithinOne:massWithin(1),edgeMass,entropy,maxProbability:Math.max(...q.p),observedSites:s.observedSites,siteCount:s.siteCount};
}
function clearPrintedWitnesses(f){
 // Remove only the printed surroundings outside answer blocks; preserve the bubble data.
 const {width:w,height:h,pixels}=f.photo,copy=new Uint8ClampedArray(pixels);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const inside=f.profile.components.some(b=>x>=b.bounds.x-8&&x<=b.bounds.x+b.bounds.width+8&&y>=b.bounds.y-8&&y<=b.bounds.y+b.bounds.height+8);
  if(!inside){const k=(y*w+x)*4;copy[k]=copy[k+1]=copy[k+2]=245;}
 }
 return {...f,photo:{width:w,height:h,pixels:copy},condition:"printedWitnessOcclusion"};
}
function compareImagePose(f,truth,api,poseModel,predict,lazy,pixelCase,prepare,ids,threshold=.95){
 const t=Date.now(),s=imagePoseEvidence(f,api),geometryMs=Date.now()-t,q=poseModel.predict(s);
 const nodes=s.candidates.map(c=>[c.dx,c.dy]);
 const result=pixelCase(f,ids,nodes,q.p,predict,api,lazy,threshold,"lazy-first");
 const p=prepare(f,api.spatial,api.base,api.soft,api.gray,ids),active=ids.map((_,i)=>i);
 const evaluate=xy=>p.evaluate(xy,active).map(predict).map((v,j)=>{
   const k=v.indexOf(Math.max(...v)),d=k<v.length-1&&v[k]>=threshold?k:-1,e=result.decisions[j].expected;
   return {id:ids[j],decision:d,outcome:d<0?"review":d===e?"correct":"wrong"};
 });
 return {family:f.family,condition:f.condition,truth,geometryMs,geometry:poseSummary(s,poseModel,truth),result,nominal:evaluate([0,0]),mean:evaluate(q.mean),map:evaluate(q.map),oracle:evaluate(truth)};
}
export {imagePoseEvidence,poseSummary,clearPrintedWitnesses,compareImagePose};
