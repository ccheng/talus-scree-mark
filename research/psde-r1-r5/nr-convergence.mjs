// Isolated research-only native review candidate; no enrollment or acceptance authority.
import {grayAt} from '../../app/src/omr-image.js';
import {project} from '../../app/src/projective.js';
import {classifyIsolatedDigit} from '../../app/src/psa-mc/raster.js';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {validateAlbertaMapping} from '../../app/src/alberta-nr-grid.js';
import {validBounds,intersects} from '../../app/src/profile-authoring.js';
import {fitJoint} from './joint-ring-fit.mjs';
const med=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const ordinary=c=>/^[2-9]$/.test(c.symbol);
const directions=Array.from({length:36},(_,i)=>[Math.cos(2*Math.PI*i/36),Math.sin(2*Math.PI*i/36)]);
function evidence(sample,c,aspect=1){
 const q=[0,0,0,0];let sum=0;
 for(const [i,[u,v]] of directions.entries()){
  const at=t=>sample(c.x+t*c.radius*u,c.y+t*c.radius*aspect*v);
  const a=(at(.98)+at(1)+at(1.02))/3,b=(at(1.23)+at(1.35))/2;
  if(!Number.isFinite(a+b))return {score:0,quadrants:q};
  if(b-a>28)q[Math.floor(i/9)]++;
  sum+=clamp(b-a,0,130);
 }
 return {score:sum/36,quadrants:q};
}
function lattice(seed,peers){
 const stable=peers.filter(c=>c.column===seed.column&&ordinary(c));
 if(stable.length<6)return null;
 const slopes=[];for(const a of stable)for(const b of stable){const d=Number(b.symbol)-Number(a.symbol);if(d>=2)slopes.push({x:(b.x-a.x)/d,y:(b.y-a.y)/d});}
 const dx=med(slopes.map(v=>v.x)),dy=med(slopes.map(v=>v.y)),pitch=Math.hypot(dx,dy),x=med(stable.map(c=>c.x-Number(c.symbol)*dx)),y=med(stable.map(c=>c.y-Number(c.symbol)*dy)),r=med(stable.map(c=>c.radius));
 if(!Number.isFinite(x+y+dx+dy+r)||pitch<2*r||r<=0)return null;
 const support=stable.filter(c=>Math.hypot(c.x-x-Number(c.symbol)*dx,c.y-y-Number(c.symbol)*dy)<=.12*pitch&&c.radius>=.75*r&&c.radius<=1.28*r);
 if(support.length<6)return null;
 return {x:x+dx,y:y+dy,pitch,r,support:support.length};
}
// Classifier acts on actual sampled pixels, not an oracle symbol. Mask the outer
// ring, then use the existing native isolated-digit bank. Localized centroid
// is only a weak position observation; absence/uncertainty never proves identity.
function glyphObservation(sample,q,bank){
 const side=48,im=new Uint8Array(side*side).fill(255),coords=[];
 const rx=q.radius*.84,ry=rx*(q.aspect??1);
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const u=(2*(i+.5)/side-1),v=(2*(j+.5)/side-1);
  if(u*u+v*v>1)continue;
  const x=q.x+rx*u,y=q.y+ry*v,val=sample(x,y);
  if(!Number.isFinite(val))return null;
  im[j*side+i]=Math.round(val);coords.push({x,y,val});
 }
 const ordered=coords.map(c=>c.val).sort((a,b)=>a-b),bg=ordered[Math.floor(.85*(ordered.length-1))];
 const ink=coords.filter(c=>bg-c.val>Math.max(24,.22*bg));
 if(ink.length<20)return null;
 const cls=classifyIsolatedDigit(im,side,side,bank);
 if(!cls)return null;
 const x=(Math.min(...ink.map(c=>c.x))+Math.max(...ink.map(c=>c.x)))/2,y=(Math.min(...ink.map(c=>c.y))+Math.max(...ink.map(c=>c.y)))/2;
 return {...cls,x,y,dx:0,dy:0};
}
export function proposeDigitOneRepair(sample,seed,peers,bounds,{bank=null}={}){
 if(seed.symbol!=='1')return {status:'outside-scope',choice:seed};
 if(seed.provenance==='manual')return {status:'manual-preserved',choice:seed};
 const l=lattice(seed,peers);if(!l)return {status:'unstable-peers',choice:seed};
 const old=evidence(sample,seed),suspect=dist(seed,l)>.18*l.pitch||seed.radius<.72*l.r||seed.radius>1.32*l.r;
 if(!suspect)return {status:'preserved',choice:seed};
 const candidate=fitJoint(sample,seed,peers,bounds);
 if(candidate.status!=='review')return {status:candidate.status,choice:seed};
 const next=evidence(sample,candidate,candidate.aspect);
 if(Math.min(...next.quadrants)<5||next.score<old.score+8)return {status:'insufficient-gain',choice:seed};
 const observed=bank?glyphObservation(sample,candidate,bank):null;
 // A hard semantic disagreement must remain a review blocker, regardless of
 // ring alignment. No existing semantic lock is released by this function.
 if(observed&&observed.symbol!==seed.symbol)return {status:'glyph-contradiction',choice:seed,observed};
 // Measured glyph position did not improve the fit. Identity is advisory only.
 const fused=candidate;
 if(fused.status!=='review')return {status:fused.status,choice:seed,observed};
 // Store a circular candidate only if original radius convention is compatible.
 const choice={...seed,x:fused.x,y:fused.y,radius:fused.radius};
 if(peers.some(c=>c!==seed&&dist(c,choice)<=c.radius+choice.radius))return {status:'overlap',choice:seed,observed};
 return {status:'repair-proposal',choice,observed,oldScore:old.score,newScore:next.score};
}

const allChoices=components=>components.flatMap(b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)));
const overlapsBubble=(b,c)=>Math.hypot(c.x-Math.max(b.x,Math.min(c.x,b.x+b.width)),c.y-Math.max(b.y,Math.min(c.y,b.y+b.height)))<=c.radius;
// Caller must supply blank-draft context and current semantic locks.
// This result cannot authorize enrollment or discharge locks.
export function proposeNrReview(gray,page,components,registration,{blankDraft=false,semanticLocks=null,bank=null}={}){
 const out={status:'review-only',automaticAcceptance:false,components,repairs:[],frames:{},frameDiagnostics:[],mappingDiagnostics:[]};
 if(!blankDraft||!Array.isArray(semanticLocks)||registration?.status!=='registered'||!registration.pageToSource)return {...out,status:'unavailable',reason:'blank-draft-registration-and-locks-required'};
 if(semanticLocks.some(l=>!l.reviewed&&!validBounds(l.bounds)))return {...out,status:'unavailable',reason:'unlocalized-semantic-lock'};
 const locked=i=>semanticLocks.some(l=>!l.reviewed&&intersects(i.bounds,l.bounds));
 const next=components.map(b=>{
  if(b.kind!=='nr')return b;
  const matrix=registration.refinedBlocks?.find(v=>v.id===b.id)?.matrix??registration.pageToSource;
  const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
  const items=b.items.map(i=>{
   if(locked(i)){out.mappingDiagnostics.push({id:i.id,status:'semantic-lock'});return i;}
   if(i.slots?.length!==4||i.slots.some((s,c)=>s.choices.map(q=>q.symbol).join('')!==(c===1||c===2?'.0123456789':'0123456789'))){out.mappingDiagnostics.push({id:i.id,status:'unsupported-layout'});return i;}
   const peers=i.slots.flatMap((s,column)=>s.choices.map(c=>({...c,column}))),repairs=[];
   const slots=i.slots.map((s,column)=>({...s,choices:s.choices.map(c=>{
    if(c.symbol!=='1')return c;
    const r=proposeDigitOneRepair(sample,peers.find(q=>q.column===column&&q.symbol==='1'),peers,i.bounds,{bank});
    repairs.push({item:i.id,column,symbol:'1',status:r.status,observed:r.observed?.symbol??null});
    return r.status==='repair-proposal'?{...c,x:r.choice.x,y:r.choice.y,radius:r.choice.radius}:c;
   })}));
   // Validate the complete circular geometry, not the ellipse search proxy.
   try{validateAlbertaMapping(slots,i.bounds);}
   catch(e){out.mappingDiagnostics.push({id:i.id,status:'mapping-rejected',reason:e.message});out.repairs.push(...repairs.map(r=>r.status==='repair-proposal'?{...r,status:'rolled-back'}:r));return i;}
   out.repairs.push(...repairs);
   out.mappingDiagnostics.push({id:i.id,status:repairs.some(r=>r.status==='glyph-contradiction')?'printed-symbol-review':'geometry-valid-only'});
   return repairs.some(r=>r.status==='repair-proposal')?{...i,slots}:i;
  });
  return items.some((i,k)=>i!==b.items[k])?{...b,items}:b;
 });
 out.components=next;
 const originalBubbles=[...allChoices(components),...allChoices(next)],proxy=structuredClone(next);
 const first=proposeHandwritingBoxes(gray,{page,components:next},registration,{extendedFrame:true}),fallback=new Set();
 for(const b of proxy.filter(b=>b.kind==='nr'))for(const i of b.items){
  const d=first.items.find(q=>q.id===i.id);
  if(locked(i)||d?.reason!=='unsupported-column-geometry'||i.slots?.length!==4)continue;
  const axes=i.slots.map(s=>med(s.choices.map(c=>c.x)));
  if(i.slots.some((s,k)=>s.choices.length<10||s.choices.filter(c=>Math.abs(c.x-axes[k])<=1.1).length<Math.ceil(.8*s.choices.length)))continue;
  for(const [k,s] of i.slots.entries())for(const c of s.choices)c.x=axes[k];
  fallback.add(i.id);
 }
 const second=fallback.size?proposeHandwritingBoxes(gray,{page,components:proxy},registration,{extendedFrame:true}):{items:[]};
 let boxes={};
 for(const d of first.items){
  const i=next.flatMap(b=>b.items).find(i=>i.id===d.id);
  if(!i||locked(i)){out.frameDiagnostics.push({id:d.id,status:'semantic-lock'});continue;}
  const r=d.status==='proposed'?d:fallback.has(d.id)?second.items.find(q=>q.id===d.id)??d:d;
  if(r.status!=='proposed'){out.frameDiagnostics.push({id:d.id,status:'unavailable',reason:r.reason});continue;}
  // Full physical rectangles must avoid both old and proposed bubbles;
  // the inset map must separately satisfy the unchanged production validator.
  if(r.boxes.some(b=>originalBubbles.some(c=>overlapsBubble(b,c))||semanticLocks.some(l=>!l.reviewed&&intersects(l.bounds,b)))){
   out.frameDiagnostics.push({id:d.id,status:'unavailable',reason:'original-bubble-or-lock-overlap'});continue;
  }
  const raw=Object.fromEntries(r.boxes.map(b=>[b.id,{x:b.x+.35,y:b.y+.35,width:b.width-.7,height:b.height-.7}]));
  try{const trial={...boxes,...raw};validatedWritingBoxes(trial,page,components);boxes=validatedWritingBoxes(trial,page,next);out.frameDiagnostics.push({id:d.id,status:'review-only',path:r===d?'existing':'robust-axis'});}
  catch(e){out.frameDiagnostics.push({id:d.id,status:'unavailable',reason:e.message});}
 }
 out.frames=boxes;
 return out;
}
