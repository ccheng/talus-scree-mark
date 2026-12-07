// ITA: blank-only evidence and conservative recovery queue reconciliation.
// Never grant enrollment, clear printed locks, or change a confirmed mapping.
import {intersects} from '../profile-authoring.js';
import {mappingContract} from '../r8/association.js';
const cells=i=>i.choices??i.slots?.flatMap(s=>s.choices)??[];
const pt=c=>[c.x,c.y,c.radius];
const all=(blocks)=>blocks.flatMap(b=>b.items);
const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const active=locks=>locks.filter(l=>!l.reviewed&&!l.omitted);
const near=(p,q)=>d(p,q)<=Math.max(1.25,.65*q[2]);
const contains=(b,p)=>p[0]>=b.x&&p[0]<=b.x+b.width&&p[1]>=b.y&&p[1]<=b.y+b.height;
export function equivalentMC(a,item){
 const old=cells(item);
 return a.kind==='mc'&&item.kind==='mc'&&mappingContract(a.mapping)&&old.length===a.mapping.points.length&&old.every((c,j)=>c.symbol===a.mapping.symbols[j]&&d(pt(c),a.mapping.points[j])<=.35&&Math.abs(c.radius-a.mapping.points[j][2])<=.35&&c.provenance!=='inferred');
}
export function nrRow(a,blocks,conflicts){
 if(a.kind!=='mc'||!mappingContract(a.mapping))return false;
 const grids=[...all(blocks).filter(i=>i.kind==='nr').map(cells),...conflicts.filter(c=>c.recovery==='nr'&&c.semanticRecovery?.mapping?.semantic&&!c.semanticBlocked).map(c=>c.semanticRecovery.mapping.slots?.flatMap(s=>s.choices)??[])];
 return grids.some(g=>g.length===42&&a.mapping.points.every(p=>g.some(c=>near(p,pt(c))))&&new Set(a.mapping.points.map(p=>g.find(c=>near(p,pt(c)))?.symbol)).size===1);
}
const box=(page,x,y,w,h)=>{const l=Math.max(0,x),t=Math.max(0,y),r=Math.min(page.width,x+w),b=Math.min(page.height,y+h);return r-l>=3&&b-t>=3?{x:l,y:t,width:r-l,height:b-t}:null};
export function requestsFor(blocks,alternatives,page){
 const out=[];
 const add=(id,role,region,mode='rec')=>{if(region&&out.length<420)out.push({id,role,region,mode});};
 const label=(id,kind,b,points)=>{
  if(kind==='mc'){
   const p=points[0];if(!p)return;
   const right=p[0]-p[2]-1,h=Math.max(10,p[2]*3);
   add(id,'label',box(page,right-32,p[1]-h/2,32,h));
  }else add(id,'label',box(page,b.x-8,b.y-60,b.width+16,Math.min(58,b.y)), 'full');
 };
 for(const b of blocks)for(const i of b.items)label('item:'+b.id+':'+i.id,i.kind,i.bounds,cells(i).map(pt));
 for(const a of alternatives){
  if(!mappingContract(a.mapping))continue;
  label('alt:'+a.id,a.kind,a.bounds,a.mapping.points);
  if(a.kind==='mc'&&!all(blocks).some(i=>equivalentMC(a,i)))for(const [j,p] of a.mapping.points.entries()){
   const r=p[2]*.68;add('alt:'+a.id,'site:'+j,box(page,p[0]-r,p[1]-r,2*r,2*r));
  }
 }
 return out;
}
export function readLabel(reads,id,kind){
 const rows=reads.filter(r=>r.id===id&&r.role==='label').flatMap(r=>r.text.map(t=>({...t,region:r.region}))).filter(t=>t.score>=.90);
 const re=kind==='mc'?/^\s*([1-9][0-9]{0,2})[.)]?\s*$/:/^\s*(?:NR|Response|Numeric)\s*([1-9][0-9]{0,2})[.)]?\s*$/i;
 const hits=rows.flatMap(t=>{const m=re.exec(t.string);if(!m)return [];const [x,y,X,Y]=t.bbox,b=t.region;return [{key:(kind==='mc'?'number:':'nr:')+m[1],bounds:{x:b.x+x*b.width/1000,y:b.y+y*b.height/1000,width:(X-x)*b.width/1000,height:(Y-y)*b.height/1000},confidence:t.score*100}];});
 return hits.length===1?hits[0]:null;
}
export function reconcileITA({blocks,alternatives,conflicts=[],locks=[],reads=[],diagnostics=[]}){
 const kept=[],audit=[],labels={},items=all(blocks);
 for(const a of alternatives){
  const locked=a.locked||active(locks).some(l=>intersects(l.bounds,a.bounds));
  const match=items.filter(i=>i.kind===a.kind&&intersects(i.bounds,a.bounds));
  const token=readLabel(reads,'alt:'+a.id,a.kind);
  if(token)labels[a.id]=token;
  const sites=reads.filter(r=>r.id==='alt:'+a.id&&r.role.startsWith('site:')).map(r=>r.text.length===1&&r.text[0].score>=.90?r.text[0].string.trim():null);
  const digits=sites.length===a.mapping.points.length&&sites.every(s=>/^[0-9]$/.test(s??'')&&s===sites[0]);
  // An actual same-symbol row of a measured NR grid is positive structural
  // evidence. OCR alone cannot dismiss a candidate outside known NR geometry.
  if(!locked&&nrRow(a,blocks,conflicts)){audit.push({id:a.id,decision:'nr-grid-sites',digitWitness:digits});continue;}
  const old=match.length===1?match[0]:null;
  const labelConflict=old&&token&&token.key!=='number:'+old.id.replace(/^MC/,'');
  if(!locked&&old&&!labelConflict&&equivalentMC(a,old)){audit.push({id:a.id,decision:'equivalent-mc'});continue;}
  kept.push(a);audit.push({id:a.id,decision:'review',digitWitness:digits,optionalLetters:sites.join('')==='ABCDE'.slice(0,sites.length)&&sites.length>=4});
 }
 // Only preserve label evidence that agrees with an independent, confirmed
 // native MC label. Other high confidence readings are suggestions, not identities.
 const corroborated=[];
 for(const b of blocks)for(const i of b.items){
  const t=readLabel(reads,'item:'+b.id+':'+i.id,i.kind);
  if(!t||active(locks).some(l=>intersects(l.bounds,i.bounds)))continue;
  if(i.kind==='mc'&&diagnostics.some(d=>d.id===b.id&&d.row===i.id&&d.decision==='confirmed'&&'number:'+d.number===t.key))corroborated.push(t);
 }
 return {alternatives:kept,audit,labels,corroborated};
}
