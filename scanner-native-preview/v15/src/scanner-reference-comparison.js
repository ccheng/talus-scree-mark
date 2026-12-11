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

// Supplementary NR layout evidence is distinct from a good recognition result.
export function compareNumericalGeometry(profile,candidates){
 const expected=profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items),stats={expected:expected.length,proposals:candidates.length,matched:0,sites:0,aligned:0,ambiguous:0};
 const flatten=i=>i.slots.flatMap(s=>s.choices);
 for(const i of expected){
  const a=flatten(i);stats.sites+=a.length;
  const matches=candidates.filter(c=>c.usable&&!c.incomplete&&c.block?.items?.length===1).map(c=>flatten(c.block.items[0])).filter(b=>b.length===a.length&&a.every((p,j)=>p.symbol===b[j].symbol)&&a.filter((p,j)=>Math.hypot(p.x-b[j].x,p.y-b[j].y)<=1.5).length>=Math.ceil(.8*a.length));
  if(matches.length>1){stats.ambiguous++;continue;}
  if(matches.length===1){const n=a.filter((p,j)=>Math.hypot(p.x-matches[0][j].x,p.y-matches[0][j].y)<=1.5).length;stats.aligned+=n;if(n===a.length)stats.matched++;}
 }
 return stats;
}
