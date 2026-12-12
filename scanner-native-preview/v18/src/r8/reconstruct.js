// Port of frozen R8l/R8m review-only geometry, not a grading decision.
import {validateAlbertaMapping} from '../alberta-nr-grid.js';
import {validatedWritingBoxes} from '../completed-handwriting.js';
import {inspectEnrollmentGeometry} from '../markerless-registration.js';
import {mcConvention,nrLattice,nrConvention} from './convention.js';
import {fitRing,ringEvidence,median} from './ring.js';
import {proposeHandwritingBoxes} from '../cpas-recognition/handwriting-boxes.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const overlap=(a,b)=>!a||!b||a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const points=c=>[c.x,c.y,c.radius];
const circles=g=>g.points;
const boundsOf=(a,pad=0)=>{const x=Math.max(0,Math.min(...a.map(p=>p[0]-p[2]))-pad),y=Math.max(0,Math.min(...a.map(p=>p[1]-p[2]))-pad),r=Math.min(page.width,Math.max(...a.map(p=>p[0]+p[2]))+pad),b=Math.min(page.height,Math.max(...a.map(p=>p[1]+p[2]))+pad);return {x,y,width:r-x,height:b-y};};
const conflict=(a,b)=>a.points.some(p=>b.points.some(q=>dist(p,q)<Math.max(2.7,.65*(p[2]+q[2]))));
const covers=(a,b)=>{const matches=[];for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){const d=dist(a[i],b[j]);if(d<=Math.max(1.25,.65*b[j][2]))matches.push([d,i,j]);}const x=new Set(),y=new Set();for(const [d,i,j] of matches.sort((a,b)=>a[0]-b[0]))if(!x.has(i)&&!y.has(j)){x.add(i);y.add(j);}return x.size>=.9*a.length&&y.size>=.9*b.length;};
const frameComplete=g=>g.kind===2&&g.frames?.length===4&&g.frames.every(Boolean);
const known=g=>g.symbols?.length===g.points.length&&(g.kind===1?g.symbols.join('')==='ABCDE'.slice(0,g.points.length)&&[4,5].includes(g.points.length):JSON.stringify(g.slotCounts)==='[10,11,11,10]'&&g.slotIds?.length===4&&g.symbols.join('')==='0123456789.0123456789.01234567890123456789');
function block(g,id){
 const choices=g.points.map(([x,y,radius],i)=>({x,y,radius,symbol:g.symbols[i],provenance:'observed'}));
 const bounds=boundsOf(g.points,.25);
 const item={id,kind:g.kind===1?'mc':'nr',bounds};
 if(g.kind===1)item.choices=choices;
 else{let n=0;item.slots=g.slotCounts.map((c,k)=>{const s={id:id+'.'+(k+1),choices:choices.slice(n,n+c)};n+=c;return s;});}
 return {id,kind:item.kind,bounds,items:[item]};
}
function flatten(b,frames={},origin='r8g'){
 const i=b.items[0],cs=i.choices??i.slots.flatMap(s=>s.choices);
 return {id:i.id,kind:i.kind==='mc'?1:2,points:cs.map(points),bounds:i.bounds,symbols:cs.map(c=>c.symbol),slotIds:i.slots?.map(s=>s.id)??[],slotCounts:i.slots?.map(s=>s.choices.length)??[],frames:i.slots?.map(s=>frames[s.id]??null)??[],origin};
}
function frameSafe(b,frames,others,locks){
 const g=flatten(b,frames);
 if(!frameComplete(g))return null;
 try{validatedWritingBoxes(frames,page,[b]);}catch{return null;}
 for(const f of g.frames){
  if(locks.some(l=>overlap(f,l))||others.some(o=>o.points.some(([x,y,r])=>Math.hypot(x-Math.max(f.x,Math.min(x,f.x+f.width)),y-Math.max(f.y,Math.min(y,f.y+f.height)))<=r))||others.some(o=>o.frames?.some(q=>q&&overlap(f,q))))return null;
 }
 return g.frames;
}

const inside=(p,b)=>p[0]-p[2]>=b.x&&p[1]-p[2]>=b.y&&p[0]+p[2]<=b.x+b.width&&p[1]+p[2]<=b.y+b.height;
const ringBox=(p,f)=>Math.hypot(p[0]-Math.max(f.x,Math.min(p[0],f.x+f.width)),p[1]-Math.max(f.y,Math.min(p[1],f.y+f.height)))<=p[2];
const pointOverlap=a=>a.some((p,i)=>a.slice(i+1).some(q=>dist(p,q)<=p[2]+q[2]));
function check(g,old,others,locks,gray,matrix){
 if(!known(g)||g.points.some(q=>!inside(q,{x:0,y:0,width:page.width,height:page.height}))||pointOverlap(g.points)||!covers(old.points,g.points)||others.some(o=>conflict(g,o))||locks.some(l=>overlap(l,boundsOf(g.points))))return false;
 if(g.points.some(p=>[...others,g].some(o=>o.frames?.some(f=>f&&ringBox(p,f)))))return false;
 if(g.kind===1)return !!mcConvention(g.points,[],[],[],'geometry').evidence;
 const b=block(g,g.id??'review');
 try{validateAlbertaMapping(b.items[0].slots,b.bounds);}catch{return false;}
 const o=inspectEnrollmentGeometry(gray,{page,components:[b]},matrix).blocks[0];
 return !!o&&o.inFrame!==false&&o.supported>=30&&!o.extraRows&&!o.relocatedChoices&&!o.missingSlots;
}
function anchorFor(g,i){
 const p=g.points[i];
 if(g.kind===1){
  const a=g.points,others=a.filter((_,j)=>j!==i),slopes=[];
  for(let j=0;j<a.length;j++)for(let k=j+1;k<a.length;k++)if(j!==i&&k!==i)slopes.push((a[k][0]-a[j][0])/(k-j));
  const pitch=median(slopes),x=median(a.flatMap((q,j)=>j===i?[]:[q[0]-j*pitch]))+i*pitch,y=median(others.map(q=>q[1])),r=median(others.map(q=>q[2]));
  return [x,y,r];
 }
 let n=0,col=-1;
 for(const [k,count] of g.slotCounts.entries()){if(i<n+count){col=k;break;}n+=count;}
 const symbol=g.symbols[i],rows=[];
 for(let j=0;j<g.points.length;j++)if(j!==i&&g.symbols[j]===symbol)rows.push(g.points[j]);
 const column=g.points.slice(n,n+g.slotCounts[col]).filter((_,j)=>n+j!==i);
 return [median(column.map(q=>q[0])),rows.length?median(rows.map(q=>q[1])):p[1],median(column.map(q=>q[2]))];
}
function refitKnown(g,sample,gray,matrix,others,locks){
 const attempts=[],points=g.points.map((p,i)=>{
  const q=anchorFor(g,i);
  // Do not fit to an unreliable peer anchor; original center remains a
  // bounded alternative. Radius support comes from actual ring pixels.
  const anchor=q.every(Number.isFinite)&&dist(p,q)<=1.5&&q[2]>=.65*p[2]&&q[2]<=1.4*p[2]?q:p;
  const z=fitRing(sample,p,anchor);
  attempts.push({index:i,status:z.status,gain:z.gain??0,old:z.old?.score??null,new:z.evidence?.score??z.best?.score??null});
  return z.point??p;
 });
 if(points.every((p,i)=>p===g.points[i]))return {reason:'no-strong-fit-gain',attempts};
 const candidate={...g,points,bounds:boundsOf(points,.25)};
 if(!check(candidate,g,others,locks,gray,matrix))return {reason:'refit-geometry-or-conflict',attempts};
 return {candidate,attempts};
}
function recoverMissingMC(g,p,sample,gray,others,locks){
 if(![4,5].includes(g.points.length))return {reason:'MC-cardinality-unresolved'};
 const seeds=[...g.points].sort((a,b)=>a[0]-b[0]),attempts=[],points=[];
 for(const q of seeds){
  const z=fitRing(sample,q,q,{missing:true});attempts.push({status:z.status,gain:z.gain??0});
  if(!z.point)return {reason:'MC-no-complete-measured-row',attempts};points.push(z.point);
 }
 const geometry=mcConvention(points,p.glyphObservations,p.wholeRing,others,'geometry');
 if(!geometry.evidence)return {reason:geometry.reason,attempts};
 const corroborated=mcConvention(points,p.glyphObservations,p.wholeRing,others,'corroborated');
 const candidate={...g,points,bounds:boundsOf(points,.25),symbols:[...'ABCDE'].slice(0,points.length),origin:'r8l-mc'};
 if(!check(candidate,g,others,locks,gray,p.matrix))return {reason:'MC-refit-geometry-or-conflict',attempts};
 return {candidate,attempts,corroborated:!!corroborated.evidence};
}
function recoverMissingNR(g,p,sample,gray,others,locks){
 const l=nrLattice(g.points);if(!l)return {reason:'NR-seed-lattice-unresolved'};
 const attempts=[],points=[];
 for(const e of l.expected){
  const z=fitRing(sample,e.point,e.point,{missing:true});attempts.push({status:z.status,gain:z.gain??0});
  if(!z.point)return {reason:'NR-no-complete-measured-grid',attempts};points.push(z.point);
 }
 const z=nrConvention(points,p.glyphObservations,p.wholeRing,'corroborated');
 if(!z.evidence)return {reason:z.reason,attempts};
 const ordered=z.ordered,slotIds=Array.from({length:4},(_,k)=>(g.id??'r8l-nr')+'.'+(k+1));
 const candidate={...g,points:ordered.map(e=>e.point),symbols:ordered.map(e=>e.symbol),slotIds,slotCounts:[10,11,11,10],frames:[],bounds:boundsOf(points,.25),origin:'r8l-nr'};
 if(!check(candidate,g,others,locks,gray,p.matrix))return {reason:'NR-refit-geometry-or-conflict',attempts};
 return {candidate,attempts,corroborated:true};
}
function frameRetry(g,gray,matrix,others,locks){
 if(g.kind!==2||!known(g)||frameComplete(g))return {reason:'not-required'};
 const b=block(g,g.id??'r8l-frame'),registration={status:'registered',pageToSource:matrix},proxy=structuredClone(b);
 const axes=proxy.items[0].slots.map(s=>median(s.choices.map(c=>c.x)));
 if(proxy.items[0].slots.some((s,k)=>s.choices.filter(c=>Math.abs(c.x-axes[k])<=1.1).length<Math.ceil(.8*s.choices.length)))return {reason:'frame-unstable-axes'};
 for(const [k,s] of proxy.items[0].slots.entries())for(const c of s.choices)c.x=axes[k];
 const options=[b,proxy].map(z=>proposeHandwritingBoxes(gray,{page,components:[z]},registration,{extendedFrame:true}).items[0]).filter(Boolean);
 const proposals=options.filter(r=>r.status==='proposed');
 if(!proposals.length)return {reason:options.map(o=>o.reason).join('|')||'frame-unavailable'};
 if(proposals.length===2&&proposals[0].boxes.some((q,i)=>['x','y','width','height'].some(k=>Math.abs(q[k]-proposals[1].boxes[i][k])>.6)))return {reason:'competing-measured-frame'};
 const measured=proposals[0].boxes;
 // Require full physical rectangle, not only the inset, to avoid original
 // bubble footprints, other structures, existing frames and semantic locks.
 if(measured.some(f=>locks.some(l=>overlap(f,l))||[g,...others].some(o=>o.points.some(q=>ringBox(q,f)))||others.some(o=>o.frames?.some(q=>q&&overlap(f,q)))))return {reason:'frame-physical-overlap'};
 const map=Object.fromEntries(measured.map(q=>[q.id,{x:q.x+.35,y:q.y+.35,width:q.width-.7,height:q.height-.7}]));
 const frames=frameSafe(b,map,others,locks);
 if(!frames||g.frames?.some((f,i)=>f&&['x','y','width','height'].some(k=>Math.abs(f[k]-frames[i][k])>.6)))return {reason:'frame-validator-or-existing-frame-conflict'};
 return {candidate:{...g,frames},reason:'proposed'};
}

export {known,frameComplete,block,flatten,boundsOf,overlap,conflict,covers,refitKnown,recoverMissingMC,recoverMissingNR,frameRetry};
export function translatedNR(g,p,sample,gray,others,locks){
 const l=nrLattice(g.points);if(!l)return {reason:'NR-seed-lattice-unresolved',trials:[]};
 const trials=[],valid=[];
 for(const offset of [-1,0,1]){
  const pts=[],statuses=[];
  for(const e of l.expected){
   const seed=[e.point[0],e.point[1]+offset*l.py,e.point[2]],z=fitRing(sample,seed,seed,{missing:true});
   statuses.push(z.status);if(z.point)pts.push(z.point);
  }
  const audit={offset,measured:pts.length,statuses};trials.push(audit);
  if(pts.length!==42)continue;
  const z=nrConvention(pts,p.glyphObservations,p.wholeRing,'corroborated');
  if(!z.evidence){audit.reason=z.reason;continue;}
  const candidate={...g,points:z.ordered.map(e=>e.point),symbols:z.ordered.map(e=>e.symbol),slotCounts:[10,11,11,10],slotIds:[0,1,2,3].map(i=>(g.id??'r8-shadow')+'.'+(i+1)),frames:[],origin:'r8m-measured-shadow'};
  candidate.bounds=boundsOf(candidate.points);
  const b=candidate.bounds;
  if(candidate.points.some(q=>!inside(q,{x:0,y:0,width:page.width,height:page.height}))||pointOverlap(candidate.points)||others.some(o=>conflict(candidate,o))||locks.some(q=>overlap(q,b))){audit.reason='page-or-peer-conflict';continue;}
  try{validateAlbertaMapping(block(candidate,candidate.id??'shadow').items[0].slots,b);}catch{audit.reason='mapping-validator';continue;}
  valid.push(candidate);
 }
 return {reason:valid.length===1?'unique-measured-alternative':valid.length?'competing-measured-alternatives':'no-complete-measured-alternative',candidate:valid.length===1?valid[0]:null,trials};
}
