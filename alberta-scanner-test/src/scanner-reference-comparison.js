// Compare two reference paths without exporting answers or treating agreement
// as ground truth. The genuine reference remains authoritative.
export function compareReferenceReadings(primary,secondary){
 const r={compared:0,primaryOnly:0,secondaryOnly:0,agree:0,conflict:0,bothReview:0,mc:0,nr:0};
 const map=new Map((secondary?.items??[]).map(i=>[i.id,i]));
 for(const i of primary?.items??[]){
  const j=map.get(i.id);if(!j||j.kind!==i.kind)continue;
  r.compared++;if(i.kind==='mc')r.mc++;else if(i.kind==='nr')r.nr++;
  const clear=x=>x.review===false&&['single','blank'].includes(x.status);
  if(clear(i)&&clear(j)){if(i.rawText===j.rawText)r.agree++;else r.conflict++;}
  else if(clear(i))r.primaryOnly++;else if(clear(j))r.secondaryOnly++;else r.bothReview++;
 }
 return r;
}
