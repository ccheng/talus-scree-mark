import {mcConvention,nrLattice,nrConvention} from '../psde-r8k/convention.mjs';
import {distance,median} from './ring.mjs';
const raw=o=>[o.x,o.y,o.radius];
const good=g=>typeof g[4]==='string'&&g[5]<1.7&&g[6]>.05;
const known=g=>g.symbols?.length===g.points.length&&(g.kind===1?g.symbols.join('')==='ABCDE'.slice(0,g.points.length)&&[4,5].includes(g.points.length):JSON.stringify(g.slotCounts)==='[10,11,11,10]'&&g.slotIds?.length===4&&g.symbols.join('')==='0123456789.0123456789.01234567890123456789');
export {known};
function uniqueRing(q,whole){
 const hits=whole.filter(o=>distance(q,raw(o))<=Math.min(1.25,.4*q[2])&&o.radius/q[2]>=.75&&o.radius/q[2]<=1.3);
 return hits.length===1?hits[0]:null;
}
function mcTypes(g,whole){
 const q=g.points.map(p=>uniqueRing(p,whole)?.label);
 return {digits:q.filter(v=>v&&/^[0-9]$/.test(v)).length,letters:q.filter(v=>v&&/^[A-E]$/.test(v)).length,blank:q.filter(v=>v==='_').length};
}
function nrTypes(g,whole){
 const q=g.points.map(p=>uniqueRing(p,whole)?.label);
 return {digits:q.filter(v=>v&&/^[0-9]$/.test(v)).length,letters:q.filter(v=>v&&/^[A-E]$/.test(v)).length,blank:q.filter(v=>v==='_').length};
}
// Distinguish a credible competing interpretation from a lack of positive
// evidence. No OCR failure alone is grounds to remove a discovered group.
export function confidence(g,obs,whole,peers,measure){
 const p=g.points,shapes=p.map(measure),supported=shapes.filter(s=>s.valid).length;
 if(g.kind===1){
  const t=mcTypes(g,whole),z=mcConvention(p,obs,whole,peers,'corroborated'),geo=mcConvention(p,obs,whole,peers,'geometry');
  const sorted=[...p].sort((a,b)=>a[0]-b[0]),pitch=median(sorted.slice(1).map((q,i)=>q[0]-sorted[i][0])),r=median(p.map(q=>q[2])),y=median(p.map(q=>q[1]));
  const left=[sorted[0][0]-pitch,y,r],right=[sorted.at(-1)[0]+pitch,y,r];
  const extra=[left,right].filter(q=>Number.isFinite(q[0])&&measure(q).valid&&whole.some(o=>distance(q,raw(o))<=Math.max(1.5,.55*r)&&o.radius/r>=.75&&o.radius/r<=1.3));
  const aligned=peers.filter(o=>o.kind===1&&known(o)&&Math.abs(median(o.points.map(q=>q[1]))-y)>=8&&Math.abs(median(o.points.map(q=>q[1]))-y)<=110&&Math.abs(Math.min(...o.points.map(q=>q[0]))-sorted[0][0])<=2.5);
  const peerCount=aligned.filter(o=>o.points.length===p.length).length,otherCount=aligned.length-peerCount;
  const why={supported,total:p.length,...t,corroboration:z.evidence??z.reason,geometry:geo.evidence??geo.reason,extraRings:extra.length,peerCount,otherCount};
  if(t.digits>=Math.max(3,p.length-1)&&t.letters===0&&!z.evidence)return {state:'challenge',reason:'competing-digit-type',...why};
  if(extra.length&&otherCount>=2&&otherCount>peerCount)return {state:'challenge',reason:'competing-cardinality',...why};
  if(supported<p.length||!geo.evidence||!z.evidence)return {state:'review',reason:supported<p.length?'outline-evidence-incomplete':geo.reason??z.reason,...why};
  return {state:'corroborated',reason:'row-and-convention',...why};
 }
 const t=nrTypes(g,whole),l=nrLattice(p),z=nrConvention(p,obs,whole,'corroborated'),why={supported,total:p.length,...t,corroboration:z.evidence??z.reason,lattice:!!l};
 if(t.letters>=8&&t.letters>2*t.digits&&!z.evidence)return {state:'challenge',reason:'competing-letter-type',...why};
 if(!l||supported<p.length||!z.evidence)return {state:'review',reason:!l?'NR-lattice-unresolved':supported<p.length?'outline-evidence-incomplete':z.reason,...why};
 return {state:'corroborated',reason:'grid-and-convention',...why};
}
