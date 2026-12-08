// Frozen R8g and R8k local reconstruction functions, dependency injection only.
import {rectifiedRegion} from '../psa-nr-discovery.js';
import {ellipseCandidates} from '../psa-nr/pixels.js';
import {observeBubble} from '../cp29/observations.js';
import {resolveSemanticOutput} from '../semantic-review.js';
import {validateAlbertaMapping} from '../alberta-nr-grid.js';
import {validatedWritingBoxes} from '../completed-handwriting.js';
import {inspectEnrollmentGeometry} from '../markerless-registration.js';
import {proposeNrReview} from '../cp29/nr-convergence.js';
import {mcConvention,nrLattice,nrConvention} from './convention.js';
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
function printedMC(c,obs){
 const valid=obs.filter(g=>typeof g[4]==='string'&&/^[A-E]$/.test(g[4])&&g[5]<1.7&&g[6]>.05);
 const labels='ABCDE'.slice(0,c.length),pitch=med(c.slice(1).map((q,i)=>q[0]-c[i][0]));
 function at(x,y,tol){return valid.filter(g=>Math.hypot(g[0]-x,g[1]-y)<=tol);}
 const inner=c.map(q=>at(q[0],q[1],Math.max(1.7,.70*q[2])));
 if(inner.some((a,i)=>a.some(g=>g[4]!==labels[i])))return null;
 if(inner.every((a,i)=>a.some(g=>g[4]===labels[i])))return 'inner-letters';
 const headers=[];
 for(const a of valid.filter(g=>g[4]==='A'&&Math.abs(g[0]-c[0][0])<=Math.min(4,.20*pitch)&&c[0][1]-g[1]>=7&&c[0][1]-g[1]<=180)){
  const matches=c.map((q,i)=>valid.filter(g=>Math.abs(g[0]-q[0])<=Math.min(4,.20*pitch)&&Math.abs(g[1]-a[1])<=2.5));
  if(!matches.every((m,i)=>m.some(g=>g[4]===labels[i])&&!m.some(g=>g[4]!==labels[i])))continue;
  if(c.length===4&&valid.some(g=>g[4]==='E'&&Math.abs(g[0]-c.at(-1)[0]-pitch)<=Math.min(4,.20*pitch)&&Math.abs(g[1]-a[1])<=2.5))continue;
  headers.push(a);
 }
 return headers.length?'aligned-printed-header':null;
}
function recoverMCStrict(g,im,gray,matrix,obs,locks,whole,peers){
 const crop=boundsOf(g.points,5);
 if(locks.some(l=>overlap(l,crop)))return {reason:'locked-crop'};
 const scale=3,{pixels,width,height}=rectifiedRegion(im,matrix,crop,scale);
 if(width<32||height<32||width>1000||height>500)return {reason:'crop-bounds'};
 let raw;
 try{raw=ellipseCandidates(pixels,width,height,false,page.width*scale);}catch(e){return {reason:'ellipse-search-limit'};}
 const ell=raw.filter(q=>Math.min(q[2],q[3])/Math.max(q[2],q[3])>=.67).map(q=>[crop.x+q[0]/scale,crop.y+q[1]/scale,(q[2]+q[3])/(2*scale)]);
 const seeds=[...g.points].sort((a,b)=>a[0]-b[0]),choices=[],used=new Set();
 for(const a of seeds){
  const options=[];
  for(const [j,q] of ell.entries()){
   if(used.has(j)||dist(a,q)>Math.max(1.25,.65*a[2])||q[2]<.60*a[2]||q[2]>1.45*a[2])continue;
   const o=observeBubble(gray,matrix,{x:q[0],y:q[1],radius:q[2],symbol:''});
   if(!o.quality?.usable||o.quality.outlineSupport<.65)continue;
   options.push({j,q,score:o.quality.outlineSupport+Math.min(1,o.quality.contrast/100)-.15*dist(a,q)});
  }
  options.sort((a,b)=>b.score-a.score||a.j-b.j);
  if(!options.length)return {reason:'missing-measured-ring'};
  if(options.slice(1).some(o=>options[0].score-o.score<.15&&dist(o.q,options[0].q)>.8))return {reason:'ambiguous-ring'};
  used.add(options[0].j);choices.push(options[0].q);
 }
 if(![4,5].includes(choices.length)||choices.some((q,i)=>i&&q[0]<=choices[i-1][0]))return {reason:'invalid-row'};
 const evidence=printedMC(choices,obs);
 if(!evidence)return {reason:'printed-MC-symbols-unresolved'};
 return {candidate:{...g,points:choices,bounds:boundsOf(choices,.25),symbols:[...'ABCDE'].slice(0,choices.length),origin:'r8g-mc'},evidence};
}
function recoverNR(g,im,gray,matrix,locks,others,id,engine,bank){
 const b=boundsOf(g.points,8);const top=Math.max(0,b.y-54),crop={...b,y:top,height:b.height+b.y-top};
 if(crop.width>205||crop.height>310||locks.some(l=>overlap(l,crop)))return {reason:'locked-or-oversize-crop'};
 const {pixels,width,height}=rectifiedRegion(im,matrix,crop,3);
 const q=engine.discoverNRRegion(pixels,width,height);
 if(q.status==='blocked')return {reason:'new-semantic-contradiction',blockedCrop:crop};
 if(q.status!=='review')return {reason:'NR-region-unresolved'};
 const candidates=[];
 for(const path of [q.initial,q.recovered,q.structuralFirst].filter(Boolean)){
  const m=resolveSemanticOutput(path,crop,3);
  if(!m?.semantic||m.semanticBlocked)continue;
  const a=m.slots?.flatMap(s=>s.choices)??[];
  if(a.length!==42||a.some(c=>![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0)||!covers(g.points,a.map(points)))continue;
  const bounds=boundsOf(a.map(points),.25),slots=m.slots.map((s,k)=>({...s,id:id+'.'+(k+1)}));
  try{validateAlbertaMapping(slots,bounds);}catch{continue;}
  const item={id,kind:'nr',bounds,slots},original={id,kind:'nr',bounds,items:[item]};
  const r=proposeNrReview(gray,page,[original],{status:'registered',pageToSource:matrix},{blankDraft:true,semanticLocks:locks.map(bounds=>({bounds,reviewed:false})),bank});
  if(r.mappingDiagnostics.some(v=>v.status==='printed-symbol-review'||v.status==='mapping-rejected')||r.repairs.some(v=>v.status==='glyph-contradiction'))return {reason:'digit-repair-contradiction',blockedCrop:crop};
  const block=r.components[0],candidate=flatten(block,{},'r8g-nr');
  if(!known(candidate)||!covers(g.points,candidate.points)||others.some(o=>conflict(candidate,o))||locks.some(l=>overlap(l,candidate.bounds)))continue;
  const o=inspectEnrollmentGeometry(gray,{page,components:[block]},matrix).blocks[0];
  if(!o||o.inFrame===false||o.supported<30||o.extraRows||o.relocatedChoices||o.missingSlots)continue;
  const frames=frameSafe(block,r.frames??{},others,locks);
  if(frames)candidate.frames=frames;
  candidates.push({candidate,evidence:{outlines:o.supported,frame:!!frames,semantic:path.status}});
 }
 if(!candidates.length)return {reason:'NR-mapping-or-outline-gate'};
 const first=candidates[0];
 if(candidates.some(z=>z.candidate.symbols.join('')!==first.candidate.symbols.join('')||z.candidate.points.some((p,i)=>dist(p,first.candidate.points[i])>1.25)))return {reason:'competing-NR-mappings',blockedCrop:crop};
 return candidates.sort((a,b)=>Number(b.evidence.frame)-Number(a.evidence.frame)||b.evidence.outlines-a.evidence.outlines)[0];
}
function retryFrame(g,gray,matrix,locks,others,id,bank){
 const b=block(g,id),r=proposeNrReview(gray,page,[b],{status:'registered',pageToSource:matrix},{blankDraft:true,semanticLocks:locks.map(bounds=>({bounds,reviewed:false})),bank});
 if(r.mappingDiagnostics.some(v=>v.status==='printed-symbol-review'||v.status==='mapping-rejected')||r.repairs.some(v=>v.status==='glyph-contradiction'))return {reason:'frame-retry-symbol-contradiction',blockedCrop:b.bounds};
 // Validate against original mapping, never move already mapped rings.
 const frames=frameSafe(b,r.frames??{},others,locks);
 if(!frames)return {reason:r.frameDiagnostics[0]?.reason??'no-valid-frame'};
 return {candidate:{...g,frames},evidence:'frame-only'};
}
function recoverMC(g,im,gray,matrix,obs,locks,whole,peers,arm='geometry'){
 const crop=boundsOf(g.points,5);
 if(locks.some(l=>overlap(l,crop)))return {reason:'locked-crop'};
 const scale=3,{pixels,width,height}=rectifiedRegion(im,matrix,crop,scale);
 if(width<32||height<32||width>1000||height>500)return {reason:'crop-bounds'};
 let raw;
 try{raw=ellipseCandidates(pixels,width,height,false,page.width*scale);}catch(e){return {reason:'ellipse-search-limit'};}
 const ell=raw.filter(q=>Math.min(q[2],q[3])/Math.max(q[2],q[3])>=.67).map(q=>[crop.x+q[0]/scale,crop.y+q[1]/scale,(q[2]+q[3])/(2*scale)]);
 const seeds=[...g.points].sort((a,b)=>a[0]-b[0]),choices=[],used=new Set();
 for(const a of seeds){
  const options=[];
  for(const [j,q] of ell.entries()){
   if(used.has(j)||dist(a,q)>Math.max(1.25,.65*a[2])||q[2]<.60*a[2]||q[2]>1.45*a[2])continue;
   const o=observeBubble(gray,matrix,{x:q[0],y:q[1],radius:q[2],symbol:''});
   if(!o.quality?.usable||o.quality.outlineSupport<.65)continue;
   options.push({j,q,score:o.quality.outlineSupport+Math.min(1,o.quality.contrast/100)-.15*dist(a,q)});
  }
  options.sort((a,b)=>b.score-a.score||a.j-b.j);
  if(!options.length)return {reason:'missing-measured-ring'};
  if(options.slice(1).some(o=>options[0].score-o.score<.15&&dist(o.q,options[0].q)>.8))return {reason:'ambiguous-ring'};
  used.add(options[0].j);choices.push(options[0].q);
 }
 if(![4,5].includes(choices.length)||choices.some((q,i)=>i&&q[0]<=choices[i-1][0]))return {reason:'invalid-row'};
 const result=mcConvention(choices,obs,whole,peers,arm);
 if(!result.evidence)return result;
 const evidence=result.evidence;
 return {candidate:{...g,points:choices,bounds:boundsOf(choices,.25),symbols:[...'ABCDE'].slice(0,choices.length),origin:'r8k-mc'},evidence};
}

function recoverNRConvention(g,im,gray,matrix,obs,whole,locks,others,id,bank,arm='geometry'){
 const seed=nrLattice(g.points);
 if(!seed)return {reason:'NR-seed-lattice-unresolved'};
 const expected=seed.expected.map(e=>e.point),crop=boundsOf(expected,6);
 if(crop.width>205||crop.height>270||locks.some(l=>overlap(l,crop)))return {reason:'NR-locked-or-oversize-crop'};
 const scale=3,{pixels,width,height}=rectifiedRegion(im,matrix,crop,scale);
 let raw;try{raw=ellipseCandidates(pixels,width,height,false,page.width*scale);}catch{return {reason:'NR-ellipse-search-limit'};}
 const ell=raw.filter(q=>Math.min(q[2],q[3])/Math.max(q[2],q[3])>=.67).map(q=>[crop.x+q[0]/scale,crop.y+q[1]/scale,(q[2]+q[3])/(2*scale)]);
 const measured=[],used=new Set();
 for(const a of expected){
  const options=[];
  for(const [j,q] of ell.entries()){
   if(used.has(j)||dist(a,q)>Math.max(1.25,.65*a[2])||q[2]<.60*a[2]||q[2]>1.45*a[2])continue;
   const o=observeBubble(gray,matrix,{x:q[0],y:q[1],radius:q[2],symbol:''});
   if(!o.quality?.usable||o.quality.outlineSupport<.65)continue;
   options.push({j,q,score:o.quality.outlineSupport+Math.min(1,o.quality.contrast/100)-.15*dist(a,q)});
  }
  options.sort((a,b)=>b.score-a.score||a.j-b.j);
  if(!options.length)return {reason:'NR-missing-measured-ring'};
  if(options.slice(1).some(o=>options[0].score-o.score<.15&&dist(o.q,options[0].q)>.8))return {reason:'NR-ambiguous-ring'};
  used.add(options[0].j);measured.push(options[0].q);
 }
 const z=nrConvention(measured,obs,whole,arm);
 if(!z.evidence)return z;
 const bounds=boundsOf(measured,.25),slots=Array.from({length:4},(_,k)=>({id:id+'.'+(k+1),choices:z.ordered.filter(e=>e.column===k).map(({point:[x,y,radius],symbol})=>({x,y,radius,symbol,provenance:'observed'}))}));
 try{validateAlbertaMapping(slots,bounds);}catch{return {reason:'NR-validator-rejected'};}
 const item={id,kind:'nr',bounds,slots},b={id,kind:'nr',bounds,items:[item]};
 const o=inspectEnrollmentGeometry(gray,{page,components:[b]},matrix).blocks[0];
 if(!o||o.inFrame===false||o.supported<30||o.extraRows||o.relocatedChoices||o.missingSlots)return {reason:'NR-enrollment-geometry'};
 const candidate=flatten(b,{},'r8k-nr');
 if(!known(candidate)||!covers(g.points,candidate.points)||others.some(o=>conflict(candidate,o)))return {reason:'NR-association-or-conflict'};
 // Frame proposal uses unchanged production validators and original measured
 // rings. No digit repair output is copied, no missing writing box invented.
 const r=proposeNrReview(gray,page,[b],{status:'registered',pageToSource:matrix},{blankDraft:true,semanticLocks:locks.map(bounds=>({bounds,reviewed:false})),bank});
 const frames=frameSafe(b,r.frames??{},others,locks);
 if(frames)candidate.frames=frames;
 return {candidate,evidence:{...z.evidence,outlineCount:o.supported,frames:!!frames,advisoryGlyphDisagreement:r.mappingDiagnostics.some(v=>v.status==='printed-symbol-review')||r.repairs.some(v=>v.status==='glyph-contradiction')}};
}

export {recoverMCStrict,recoverNR,retryFrame,recoverMC,recoverNRConvention};
