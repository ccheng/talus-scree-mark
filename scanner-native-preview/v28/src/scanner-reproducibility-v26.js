// Ephemeral reproducibility controls. Only aggregate counts/errors are
// exported; no row identities, coordinates, or profile fingerprints.
const finite=Number.isFinite;
const rowKey=r=>JSON.stringify([r.number,r.observed,r.header,r.conflict,r.points.map(p=>[p.x,p.y,p.radius])]);
export function compareRepeatRows(a,b){
 const counts=new Map();for(const r of a){const k=rowKey(r);counts.set(k,(counts.get(k)??0)+1);}
 let identical=0;for(const r of b){const k=rowKey(r),n=counts.get(k)??0;if(n){identical++;counts.set(k,n-1);}}
 return {firstRows:a.length,repeatRows:b.length,identicalRows:identical,firstObserved:a.reduce((s,r)=>s+r.observed,0),repeatObserved:b.reduce((s,r)=>s+r.observed,0),identical:a.length===b.length&&identical===a.length};
}
function stats(a){
 const v=a.filter(finite).sort((x,y)=>x-y);if(!v.length)return {min:null,median:null,max:null};
 return {min:v[0],median:(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2,max:v.at(-1)};
}
export function profileGeometrySummary(profile){
 const out={};
 for(const kind of ['mc','nr']){
  const items=profile.components.filter(b=>b.kind===kind).flatMap(b=>b.items),sites=items.flatMap(i=>kind==='mc'?i.choices:i.slots.flatMap(g=>g.choices));
  out[kind]={items:items.length,sites:sites.length,measured:sites.filter(c=>['measured','observed'].includes(c.provenance)).length,fitted:sites.filter(c=>['fitted','inferred'].includes(c.provenance)).length,manual:sites.filter(c=>c.provenance==='manual').length,unspecified:sites.filter(c=>!['measured','observed','fitted','inferred','manual'].includes(c.provenance)).length,geometryValid:sites.filter(c=>[c.x,c.y,c.radius].every(finite)&&c.radius>0).length,radius:stats(sites.map(c=>c.radius)),nearestGap:stats(sites.map(c=>Math.min(...sites.filter(n=>n!==c).map(n=>Math.hypot(n.x-c.x,n.y-c.y)-n.radius-c.radius))))};
 }
 return out;
}
