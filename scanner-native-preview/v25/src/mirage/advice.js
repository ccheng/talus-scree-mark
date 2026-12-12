// Mirage is an advisory authoring-only source. No arbitrary OCR text is retained.
import {intersects} from '../profile-authoring.js';
import {minimumAssignment} from '../r8/association.js';
import {candidateConflict} from '../r8/arbitration.js';
import {boundsOf} from '../r8/reconstruct.js';
const point=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
const valid=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const keyFor=id=>id.startsWith('NR')?'nr:'+id.slice(2):'number:'+id.slice(2);
export function labelTokens(raw,region){
 const out=[];
 for(const t of raw.slice(0,300)){
  const m=/^\s*(?:(NR|Response|Numeric)\s*)?([1-9][0-9]{0,2})[.)]?\s*$/i.exec(t.string??'');
  if(!m||!Array.isArray(t.bbox)||t.bbox.length!==4||!t.bbox.every(v=>Number.isFinite(v)&&v>=0&&v<=1000))continue;
  const [x,y,X,Y]=t.bbox,bounds={x:region.x+x*region.width/1000,y:region.y+y*region.height/1000,width:(X-x)*region.width/1000,height:(Y-y)*region.height/1000};
  if(!valid(bounds))continue;
  const key=(m[1]?'nr:':'number:')+m[2];
  if(!out.some(q=>q.key===key&&Math.hypot(point(q.bounds).x-point(bounds).x,point(q.bounds).y-point(bounds).y)<2))out.push({key,bounds});
 }
 return out;
}
export function cropFor(bounds,page,kind){
 const x=Math.max(0,bounds.x-(kind==='mc'?42:12)),y=Math.max(0,bounds.y-(kind==='nr'?75:10));
 return {x,y,width:Math.min(page.width,bounds.x+(kind==='mc'?5:bounds.width+12))-x,height:Math.min(page.height,bounds.y+(kind==='mc'?bounds.height+10:12))-y};
}
export function labelFor(tokens,bounds,kind){
 if(!valid(bounds))return null;
 const hits=tokens.filter(t=>valid(t.bounds)&&(kind==='nr'?/^nr:/.test(t.key):/^number:/.test(t.key))).filter(t=>{
  const p=point(t.bounds),c=point(bounds);
  return kind==='nr'?Math.abs(p.x-c.x)<=Math.max(12,bounds.width*.47)&&p.y>=bounds.y-75&&p.y<=bounds.y+5:p.x>=bounds.x-42&&p.x<bounds.x-1&&Math.abs(p.y-c.y)<=Math.max(5,bounds.height*.35);
 });
 return hits.length===1?hits[0]:null;
}
export function locateMissingNr(tokens,id,page,blocks,locks,exclusions){
 const hits=tokens.filter(t=>t.key===keyFor(id));
 if(hits.length!==1)return null;
 const t=hits[0],p=point(t.bounds),peers=blocks.filter(b=>b.kind==='nr').map(b=>b.bounds).filter(valid);
 if(!peers.length)return null;
 const peer=peers.sort((a,b)=>Math.abs(a.y-p.y)-Math.abs(b.y-p.y))[0];
 if(peer.y-p.y<0||peer.y-p.y>75)return null;
 const w=peer.width+12,x=clamp(p.x-w/2,0,page.width-w),y=clamp(peer.y-5,0,page.height);
 const bounds={x,y,width:w,height:Math.min(page.height-y,peer.height+10)};
 if(!valid(bounds)||bounds.width>205||bounds.height>310||[...blocks.map(b=>b.bounds),...locks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds),...exclusions].some(b=>intersects(b,bounds)))return null;
 return {token:t,bounds};
}
// Preserve every matched site of an existing same-kind mapping. The native
// transaction still performs its own conflict, schema and geometry checks.
export function preserveMappedSites(alternative,blocks){
 const g=alternative.mapping,points=g.points.map(p=>p.slice()),same=blocks.flatMap(b=>b.items.map(i=>({i,b}))).filter(({i})=>i.kind===alternative.kind&&candidateConflict(g,{points:(i.choices??i.slots.flatMap(s=>s.choices)).map(c=>[c.x,c.y,c.radius])}));
 if(same.length>1)throw Error('Several existing responses overlap. Review them separately.');
 if(!same.length)return alternative;
 const i=same[0].i,old=i.choices??i.slots.flatMap(s=>s.choices),d=old.map(c=>points.map(p=>Math.hypot(c.x-p[0],c.y-p[1])));
 const pairs=minimumAssignment(d.map((r,k)=>r.map((v,j)=>v<=Math.max(1.25,.65*points[j][2])&&old[k].symbol===g.symbols[j]?v:1e6+v)));
 if(pairs.length!==old.length||pairs.some(([k,j])=>d[k][j]>Math.max(1.25,.65*points[j][2])||old[k].symbol!==g.symbols[j]))throw Error('The new mapping would change an existing printed choice. Use detailed correction instead.');
 for(const [k,j] of pairs){const c=old[k];points[j]=[c.x,c.y,c.radius];}
 return {...alternative,mapping:{...g,points,bounds:boundsOf(points,.25),frames:[]},bounds:boundsOf(points,.25)};
}
export const geometryBinding=i=>JSON.stringify([i.id,i.kind,i.choices??i.slots.map(s=>[s.id,s.choices])].map((v,k)=>k===2?JSON.parse(JSON.stringify(v,(key,val)=>['provenance','blankInk','blankInterior','observed'].includes(key)?undefined:val)):v));
export function confirmedReference(token,item,matrix){
 if(!token||token.key!==keyFor(item.id)||labelFor([token],item.bounds,item.kind)!==token)return null;
 return {token:{key:token.key,bounds:{...token.bounds}},id:item.id,geometry:geometryBinding(item),matrix:JSON.stringify(matrix)};
}
export function mergeConfirmedReferences(existing,confirmed,components,matrix){
 const result=new Map(existing.map(r=>[r.key,r]));
 for(const c of confirmed??[]){
  const i=components.flatMap(b=>b.items).find(i=>i.id===c.id);
  if(i&&c.matrix===JSON.stringify(matrix)&&c.geometry===geometryBinding(i)&&confirmedReference(c.token,i,matrix))result.set(c.token.key,c.token);
 }
 return [...result.values()].slice(0,120);
}
