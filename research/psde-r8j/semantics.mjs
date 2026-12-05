// R8j: whole-ring evidence from measured raw tokens, not printed truth.
import {contextualMC} from '../psde-r8h/context.mjs';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const letters='ABCDE';
const reliable=g=>typeof g[4]==='string'&&g[5]<1.7&&g[6]>.05;
const near=(g,q)=>dist(g,q)<=Math.max(1.7,.70*q[2]);
const ringSized=(g,q)=>Math.max(g[2],g[3])>=1.5*q[2];
function associate(q,whole){
 // Measured independent ring site. Tight center and radius gate; uncertain
 // association yields no evidence rather than copying the nearest prediction.
 const a=whole.filter(o=>dist(q,[o.x,o.y])<=Math.min(1.25,.40*q[2])&&.75<=o.radius/q[2]&&o.radius/q[2]<=1.30);
 if(a.length!==1)return null;return a[0].label;
}
function interior(q,i,obs,whole,arm){
 const want=letters[i],r=associate(q,whole);
 const g=obs.filter(v=>near(v,q)&&reliable(v));
 // A blank whole-ring prediction cannot authorize a printed letter.
 if(r!==null&&r!==want&&r!=='_')return {conflict:true,hit:false,r};
 if(arm==='replacement')return {conflict:false,hit:r===want,r};
 const contradictions=g.filter(v=>(/^[A-E]$/.test(v[4])&&v[4]!==want)||(/^[0-9]$/.test(v[4])&&v[6]>.12));
 if(contradictions.some(v=>!(r===want&&ringSized(v,q))))return {conflict:true,hit:false,r};
 if(r==='_'&&g.some(v=>v[4]===want))return {conflict:true,hit:false,r};
 return {conflict:false,hit:r===want||g.some(v=>v[4]===want),r};
}
export function wholeMC(choices,obs,whole,peers,arm,printedMC){
 const a=[...choices].sort((p,q)=>p[0]-q[0]);
 const ev=a.map((q,i)=>interior(q,i,obs,whole,arm));
 if(ev.some(e=>e.conflict))return {reason:'whole-or-segmented-contradiction'};
 // Independently printed E to the right of a four-choice row is a veto,
 // even when interior classification appears satisfactory.
 if(a.length===4){
  const pitch=(a.at(-1)[0]-a[0][0])/3,q=a.at(-1),next=[q[0]+pitch,q[1]];
  if(obs.some(g=>reliable(g)&&g[4]==='E'&&dist(g,next)<=Math.min(4,.2*pitch)))return {reason:'extra-option-contradiction'};
 }
 if(ev.every(e=>e.hit))return {evidence:{type:arm+'-complete-interior',whole:ev.map(e=>e.r)}};
 const exterior=obs.filter(g=>!a.some(q=>near(g,q)));
 if(ev.every(e=>e.r==='_')&&printedMC(a,exterior)==='aligned-printed-header')return {evidence:{type:'empty-rings-with-measured-header'}};
 if(arm!=='contextual')return {reason:'insufficient-whole-ring-evidence'};
 // ContextualMC consumes a normalized evidence interface. Remove segmented
 // interior observations only where our explicit arbitration has approved
 // the column. Keep all exterior glyphs unmodified for printed numbering.
 // The adapter emits a label witness, not a new OCR observation.
 const aligned=peers.filter(p=>p.kind===1&&p.symbols?.join('')===letters.slice(0,a.length)&&p.points.length===a.length&&Math.abs(p.points[0][1]-a[0][1])>=8&&Math.abs(p.points[0][1]-a[0][1])<=90&&[...p.points].sort((u,v)=>u[0]-v[0]).every((q,i)=>Math.abs(q[0]-a[i][0])<=2.5));
 const rows=[a,...aligned.map(p=>[...p.points].sort((u,v)=>u[0]-v[0]))],adapt=[];
 for(const row of rows){
  const z=row.map((q,i)=>interior(q,i,obs,whole,'hybrid'));
  if(z.some(e=>e.conflict))return {reason:'context-peer-interior-contradiction'};
  for(const [i,e] of z.entries())if(e.hit){const q=row[i];adapt.push([q[0],q[1],q[2],q[2],letters[i],1,.2]);}
 }
 const external=obs.filter(g=>!rows.some(row=>row.some(q=>near(g,q))));
 const result=contextualMC(a,aligned,[...external,...adapt]);
 if(result.evidence)return {evidence:{type:'whole-ring-context',...result.evidence}};
 return result;
}
