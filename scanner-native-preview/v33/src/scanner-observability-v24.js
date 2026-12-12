// v24: distinguish aggregate observability by registration pose from
// individual choice observability. The old aggregate remains the operational gate.
export function frameObservability(observations,maximumBackgroundSpread){
 const choiceObservable=observations.map(q=>Boolean(q?.quality?.usable&&
  (maximumBackgroundSpread===undefined||q.quality.backgroundSpread<=maximumBackgroundSpread)));
 return {observable:choiceObservable.every(Boolean),choiceObservable};
}
export function choiceObservabilityForSlot(aggregate,byPose,choiceCount){
 if(!Array.isArray(aggregate)||aggregate.length!==2||!aggregate.every(x=>typeof x==='boolean')||
  !Array.isArray(byPose)||byPose.length!==aggregate.length||!Number.isSafeInteger(choiceCount)||choiceCount<1)return null;
 if(byPose.some((p,k)=>!Array.isArray(p)||p.length!==choiceCount||
  !p.every(x=>typeof x==='boolean')||p.every(Boolean)!==aggregate[k]))return null;
 // The sampling coordinates are from pose 0, but a disagreement or a
 // failure on either pose requires the independent local ring check.
 return Array.from({length:choiceCount},(_,j)=>byPose.every(p=>p[j]));
}
export function prepareRecoveryObservation(observation){
 return {...observation,items:observation.items.map(item=>{
  if(item.kind!=='nr'||!item.recognitionTrace?.unobservable)return item;
  return {...item,slots:item.slots.map(g=>({...g,choices:g.choices.map(c=>({...c,evidence:{...c.evidence,
   observable:typeof c.evidence?.choiceObservable==='boolean'?c.evidence.choiceObservable:null}}))}))};
 })};
}
