// Checkpoint 16: retain hypothesis-indexed local geometry probabilities and direct outline evidence.
function geometryForRecognition(rows,model,smoothChain){
 const ps=rows.map(r=>model.predict(r).p),graph=[];
 for(let i=0;i<rows.length;i+=4)graph.push(...smoothChain(rows.slice(i,i+4),ps.slice(i,i+4)));
 return rows.map((r,i)=>{
 const candidates=r.candidates.map((c,j)=>({xy:[c.dx,c.dy],p:ps[i][j],g:graph[i][j],outline:c.ring[2],available:c.ring[3]}));
 const mean=p=>candidates.reduce((a,c)=>[a[0]+c.xy[0]*c[p],a[1]+c.xy[1]*c[p]],[0,0]);
 const support=Math.max(...candidates.map(c=>c.outline*c.available));
 return {id:r.id,block:r.block,col:r.col,truth:r.truth,erased:r.erased,legacyState:r.legacyState,legacyShift:r.legacyShift,mean:mean('p'),graphMean:mean('g'),support,candidates};
 });
}
function recognitionGeometryPlans(){
 return [{family:115,condition:'ordinary',kind:'none',spec:{N1:'12.3',N2:'8   '}},{family:116,condition:'ordinary',kind:'smooth',spec:{N1:'    ',N2:'0.25'}},{family:117,condition:'shadow',kind:'alternating',spec:{N1:'42  ',N2:'7.89'}},{family:118,condition:'combined',kind:'offset',spec:{N1:'6.25',N2:'3   '}},{family:119,condition:'ordinary',kind:'occluded',spec:{N1:'1.23',N2:'    '}},{family:120,condition:'lowContrast',kind:'smooth',spec:{N1:'0   ',N2:'1*23'}}];
}
export {geometryForRecognition,recognitionGeometryPlans};
