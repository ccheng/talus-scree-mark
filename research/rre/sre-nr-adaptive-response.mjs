// RRE-23f/g: incremental partial-support probability bounds, no truncation renormalization.
function adaptiveResponse(f,geometry,itemIndex,api,localFrames,predict,responseBounds,validNR,{threshold=.95,budgets=[8,16,24,32,48,81]}={}){
 const rows=geometry.rows.slice(itemIndex*4,itemIndex*4+4),order=rows.map(r=>r.candidates.map((c,i)=>({i,w:Math.max(c.p,c.g)})).sort((a,b)=>b.w-a.w).map(v=>v.i));
 const probs=rows.map(r=>Array(r.candidates.length).fill(null));let previous=0,item=null,count=0;
 const history=[],start=Date.now(),observable=rows.every(r=>r.support>=.8);
 if(!observable)return {status:'insufficient-direct-outline-evidence',history,ms:Date.now()-start,count};
 for(const n of budgets){
 const upto=Math.min(n,rows[0].candidates.length),nodes=[];
 for(let k=previous;k<upto;k++)nodes.push(Object.fromEntries(rows.map((r,j)=>[r.id,r.candidates[order[j][k]].xy])));
 const batch=localFrames(f,api,nodes);item=batch.items[itemIndex];
 if(item.slots.some((s,j)=>s.id!==rows[j].id))throw Error('slot alignment');
 for(let k=previous;k<upto;k++)for(let j=0;j<4;j++)probs[j][order[j][k]]=predict(batch.frames[k-previous][itemIndex][j]);
 count+=batch.counts.poseBubbleParity;previous=upto;
 const independent=responseBounds(item,rows,probs,validNR,false),graph=responseBounds(item,rows,probs,validNR,true);
 for(const q of [independent,graph])q.answer=q.lower>=threshold&&validNR(q.word)?q.word:null;
 history.push({nodesPerSlot:upto,independent,graph,count,elapsed:Date.now()-start});
 if(independent.answer!==null&&graph.answer!==null)return {status:'both-certified',history,ms:Date.now()-start,count};
 if(upto===rows[0].candidates.length)break;
 }return {status:'budget-exhausted-or-review',history,ms:Date.now()-start,count};
}
export {adaptiveResponse};
