// Template-guided completed-sheet discovery. A mark never changes the
// enrolled identity or creates a new answer. Observations propose geometry only.
import {outlines as psaOutlines} from './psa-mc/raster.js';
import {refinePartialRow} from './psa-mc/structure.js';
import {pageRingCandidates} from './profile-authoring.js';
import {grayAt} from './omr-image.js';
import {project,fitProjectiveSamples} from './projective.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:NaN};
const choices=b=>b.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices));
const allSites=p=>p.components.flatMap(b=>b.items.flatMap(i=>(i.kind==='mc'?[{choices:i.choices}]:i.slots).flatMap((slot,c)=>slot.choices.map((q,r)=>({q,block:b.id,item:i.id,c,r,hold:(r+c)%3===0})))));
function multiply(a,b){return Array.from({length:9},(_,i)=>{const r=Math.floor(i/3)*3,c=i%3;return a[r]*b[c]+a[r+1]*b[c+3]+a[r+2]*b[c+6]})}
function associate(sites,observed,map,tolerance,excluded=new Set()){
 const pairs=[];
 for(const s of sites){const p=map(s.q);if(!p)continue;for(const o of observed){
  if(excluded.has(o)||o.radius<s.q.radius*.58||o.radius>s.q.radius*1.65)continue;
  const error=dist(p,o);if(error<=tolerance(s))pairs.push({s,o,error});
 }}
 pairs.sort((a,b)=>a.error-b.error);
 const usedSites=new Set(),usedRings=new Set(excluded);
 return pairs.filter(({s,o})=>{if(usedSites.has(s)||usedRings.has(o))return false;usedSites.add(s);usedRings.add(o);return true;});
}
function split(sites,observed,map,tolerance){
 const training=associate(sites.filter(s=>!s.hold),observed,map,tolerance);
 const held=associate(sites.filter(s=>s.hold),observed,map,tolerance,new Set(training.map(p=>p.o)));
 return {training,held};
}
function spatialSpan(sites,k){return Math.max(...sites.map(s=>s.q[k]))-Math.min(...sites.map(s=>s.q[k]));}
function evidence(p){return {fit:p.training.length,heldOut:p.held.length,maxHeldOutErrorPt:Math.max(0,...p.held.map(m=>m.error)),medianHeldOutErrorPt:median(p.held.map(m=>m.error))};}
export function guidedObservations(gray,profile,matrix,{blockIds,padding=12}={}){
 const sites=profile.components.filter(b=>!blockIds||blockIds.includes(b.id)).flatMap(choices);
 if(sites.length<12)return [];
 const x=Math.max(0,Math.min(...sites.map(p=>p.x-p.radius))-padding),y=Math.max(0,Math.min(...sites.map(p=>p.y-p.radius))-padding);
 const right=Math.min(profile.page.width,Math.max(...sites.map(p=>p.x+p.radius))+padding),bottom=Math.min(profile.page.height,Math.max(...sites.map(p=>p.y+p.radius))+padding);
 const region={x,y,width:right-x,height:bottom-y};
 const scale=Math.min(2.7,2100/Math.max(region.width,region.height),Math.sqrt(3000000/(region.width*region.height)));
 const width=Math.ceil(region.width*scale),height=Math.ceil(region.height*scale);
 if(Math.min(width,height)<32)return [];
 const pixels=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const p=project(matrix,x+i/scale,y+j/scale),v=p?grayAt(gray,p.x,p.y):NaN;pixels[j*width+i]=Number.isFinite(v)?Math.round(v):255;}
 const radii=sites.map(s=>s.radius);
 const native=psaOutlines(pixels,width,height,{marked:true,minRadius:Math.max(1.5,Math.min(...radii)*.58*scale),maxRadius:Math.max(...radii)*1.65*scale});
 const observed=pageRingCandidates(gray,matrix,profile.page,{region,minRadius:Math.max(1.5,Math.min(...radii)*.58),maxRadius:Math.max(...radii)*1.65,printedCenters:true,markedCenters:true,fineOutlines:true,limit:480});
 // Prefer the full perimeter measurement over smaller glyph fragments.
 for(const [u,v,r] of native){const p={x:x+u/scale,y:y+v/scale,radius:r/scale};const k=observed.findIndex(o=>dist(o,p)<1.25);if(k<0)observed.push(p);else if(p.radius>observed[k].radius)observed[k]=p;}
 return observed.length<650?observed:[];
}
export function guidedGlobalFit(profile,observed){
 const sites=allSites(profile);if(sites.length<30||observed.length<30)return null;
 const tol=s=>Math.min(3.6,Math.max(1.8,s.q.radius*.85));
 const initial=split(sites,observed,q=>q,tol),train=initial.training;
 if(train.length<24||initial.held.length<12)return null;
 const m=fitProjectiveSamples(train.map(p=>p.s.q),train.map(p=>p.o));if(!m)return null;
 const map=q=>project(m,q.x,q.y);
 // This is a fine correction to a strong global content candidate, not a
 // search over unrelated page layouts or an unconstrained block warp.
 if(sites.some(s=>!map(s.q)||dist(s.q,map(s.q))>Math.min(3.8,s.q.radius*1.2)))return null;
 const fitted=split(sites,observed,map,tol);
 const groups=a=>new Set(a.map(p=>p.s.block)).size;
 if(fitted.training.length<train.length-2||fitted.held.length<initial.held.length-2||groups(fitted.training)<4||groups(fitted.held)<4)return null;
 for(const a of [fitted.training,fitted.held])for(const k of ['x','y'])if(spatialSpan(a.map(p=>p.s),k)<.68*spatialSpan(sites,k))return null;
 const before=median(initial.held.map(p=>p.error)),after=median(fitted.held.map(p=>p.error));
 if(!(after+.12<before))return null;
 return {transform:m,witnesses:{...evidence(fitted),before,after}};
}
export function guidedBlockFits(profile,observed,failedIds){
 const sites=allSites(profile),failed=new Set(failedIds);
 const proposals=[];
 for(const b of profile.components){
  if(!failed.has(b.id))continue;
  const group=sites.filter(s=>s.block===b.id),radius=median(group.map(s=>s.q.radius));
  const pitch=Math.min(...group.map(s=>Math.min(...sites.filter(t=>t!==s).map(t=>dist(t.q,s.q)))));
  // The confirmed lattice establishes correspondence. Allow for accumulated enrollment and print drift, but stay well inside half the minimum site pitch.
  const limit=Math.min(3.8,radius*.95,pitch*.30);if(!(limit>=.5))continue;
  const training=group.filter(s=>!s.hold),held=group.filter(s=>s.hold);
  if(training.length<2||held.length<1)continue;
  const seed=associate(training,observed,q=>q,()=>limit+1);
  if(seed.length<Math.max(2,Math.ceil(training.length*.66)))continue;
  const dx=median(seed.map(p=>p.o.x-p.s.q.x)),dy=median(seed.map(p=>p.o.y-p.s.q.y));
  if(Math.hypot(dx,dy)>limit||Math.hypot(dx,dy)<.18)continue;
  const map=q=>({x:q.x+dx,y:q.y+dy}),tol=s=>Math.max(.8,Math.min(1.6,s.q.radius*.42));
  const p=split(group,observed,map,tol);
  if(p.training.length<Math.max(2,Math.ceil(training.length*.66))||p.held.length<Math.max(1,Math.ceil(held.length*.66)))continue;
  const both=[...p.training,...p.held];
  if(b.kind==='nr'&&b.items.some(i=>{
    const found=both.filter(q=>q.s.item===i.id),expected=i.slots.flatMap(s=>s.choices);
    if(i.slots.some((slot,c)=>found.filter(q=>q.s.c===c).length<Math.ceil(slot.choices.length*.65)))return true;
    // Require boundary and decimal witnesses to rule out a whole-row alias.
    return [...new Set(expected.map(q=>q.symbol))].some(symbol=>found.filter(q=>q.s.q.symbol===symbol).length<Math.ceil(expected.filter(q=>q.symbol===symbol).length*.5));
  }))continue;
  if(b.kind==='mc'&&b.items.some(i=>both.filter(q=>q.s.item===i.id).length<Math.ceil(i.choices.length*.75)))continue;
  const before=median(p.held.map(q=>dist(q.s.q,q.o))),after=median(p.held.map(q=>q.error));
  if(!(before-after>=.16))continue;
  // SGI row completion is diagnostic only. No inferred site is a witness.
  const rows=b.kind==='mc'?b.items.map(i=>{
   const matches=i.choices.map(q=>both.find(a=>a.s.q===q)),row={points:i.choices.map((q,j)=>matches[j]?[matches[j].o.x,matches[j].o.y]:[q.x+dx,q.y+dy]),observed:matches.map(Boolean),decision:'review'};
   return refinePartialRow(row,observed.map(o=>[o.x,o.y,o.radius])).structuredRecovery??null;
  }):[];
  proposals.push({id:b.id,dx,dy,itemIds:b.items.map(i=>i.id),...evidence(p),before,after,rows,observations:both.map(q=>q.o)});
 }
 // Never let two blocks claim the same image observation.
 const counts=new Map();for(const p of proposals)for(const o of p.observations)counts.set(o,(counts.get(o)??0)+1);
 return proposals.filter(p=>p.observations.every(o=>counts.get(o)===1)).map(({observations,...p})=>p);
}
export function applyGuidedTransform(matrix,fit){return multiply(matrix,fit.transform??[1,0,fit.dx,0,1,fit.dy,0,0,1]);}

/* DTR: bounded, robust affine residual model. Fit on training observations
 * only; score on reserved, one-to-one observations. No inferred site counts
 * as evidence. All final raster/semantic gates remain in the caller. */
function affineResidual(pairs){
 if(pairs.length<6)return null;
 const cx=pairs.reduce((s,p)=>s+p.s.q.x,0)/pairs.length,cy=pairs.reduce((s,p)=>s+p.s.q.y,0)/pairs.length;
 const scale=Math.max(1,...pairs.map(p=>Math.hypot(p.s.q.x-cx,p.s.q.y-cy)));
 const a=Array.from({length:3},()=>[0,0,0,0,0]);
 for(const {s,o} of pairs){
  const v=[1,(s.q.x-cx)/scale,(s.q.y-cy)/scale],x=o.x-s.q.x,y=o.y-s.q.y;
  for(let r=0;r<3;r++){for(let c=0;c<3;c++)a[r][c]+=v[r]*v[c];a[r][3]+=v[r]*x;a[r][4]+=v[r]*y;}
 }
 for(let j=0;j<3;j++){
  let k=j;for(let r=j+1;r<3;r++)if(Math.abs(a[r][j])>Math.abs(a[k][j]))k=r;
  if(Math.abs(a[k][j])<1e-6)return null;
  [a[j],a[k]]=[a[k],a[j]];const z=a[j][j];a[j]=a[j].map(v=>v/z);
  for(let r=0;r<3;r++)if(r!==j){const f=a[r][j];a[r]=a[r].map((v,c)=>v-f*a[j][c]);}
 }
 const u=a.map(r=>r[3]),v=a.map(r=>r[4]);
 const m=[1+u[1]/scale,u[2]/scale,u[0]-(u[1]*cx+u[2]*cy)/scale,v[1]/scale,1+v[2]/scale,v[0]-(v[1]*cx+v[2]*cy)/scale,0,0,1];
 return m.every(Number.isFinite)?m:null;
}
export function deformableAffineFit(profile,observed,{blockId,blockIds}={}){
 const all=allSites(profile),ids=blockIds??(blockId?[blockId]:null),sites=ids?all.filter(s=>ids.includes(s.block)):all;
 if(sites.length<(ids?20:30))return null;
 const pitch=Math.min(...sites.map(s=>Math.min(...all.filter(t=>t!==s).map(t=>dist(t.q,s.q)))));
 const bound=Math.min(ids?5:7,pitch*.43);
 if(!(bound>=1))return null;
 const seed=split(sites,observed,q=>q,()=>bound);
 if(seed.training.length<Math.max(12,sites.length*.28)||seed.held.length<Math.max(6,sites.length*.12))return null;
 let m=affineResidual(seed.training);if(!m)return null;
 let map=q=>project(m,q.x,q.y);
 const errors=seed.training.map(p=>dist(map(p.s.q),p.o)),cut=Math.max(.65,median(errors)*2.5);
 const clean=seed.training.filter((_,j)=>errors[j]<=cut);
 if(clean.length<12)return null;
 m=affineResidual(clean);if(!m)return null;
 map=q=>project(m,q.x,q.y);
 // Bound scale, shear, orientation, and displacements by the enrolled pitch.
 if(Math.abs(m[0]-1)>.12||Math.abs(m[4]-1)>.12||Math.abs(m[1])>.10||Math.abs(m[3])>.10||m[0]*m[4]-m[1]*m[3]<.75)return null;
 if(sites.some(s=>!map(s.q)||dist(map(s.q),s.q)>bound))return null;
 const tol=s=>Math.max(.8,Math.min(1.7,s.q.radius*.48));
 const after=split(sites,observed,map,tol);
 // Reserved correspondences must remain the same actual observations.
 const stable=seed.held.filter(p=>after.held.some(z=>z.s===p.s&&z.o===p.o));
 if(stable.length<Math.max(6,seed.held.length*.70)||after.training.length<Math.max(12,seed.training.length*.70))return null;
 const before=median(stable.map(p=>p.error)),residual=median(stable.map(p=>dist(map(p.s.q),p.o)));
 if(!(before-residual>=.18))return null;
 for(const k of ['x','y'])if(spatialSpan(stable.map(p=>p.s),k)<.55*spatialSpan(sites,k))return null;
 const groups=new Set([...after.training,...after.held].map(p=>p.s.block));
 if(!ids&&groups.size<4)return null;
 if(blockIds&&groups.size<Math.max(4,Math.ceil(blockIds.length*.70)))return null;
 if(blockId){
  const b=profile.components.find(b=>b.id===blockId),matched=[...after.training,...after.held];
  if(b.kind!=='nr'||b.items.some(i=>{
   const p=matched.filter(q=>q.s.item===i.id),expected=i.slots.flatMap(s=>s.choices);
   return i.slots.some((slot,c)=>p.filter(q=>q.s.c===c).length<Math.ceil(slot.choices.length*.60))||
    [...new Set(expected.map(q=>q.symbol))].some(symbol=>p.filter(q=>q.s.q.symbol===symbol).length<Math.ceil(expected.filter(q=>q.symbol===symbol).length*.50));
  }))return null;
 }
 return {transform:m,witnesses:{...evidence(after),before,after:residual,stable:stable.length},bound};
}
export function deformableBlockFits(profile,observed,failedIds){
 return profile.components.filter(b=>b.kind==='nr'&&failedIds.includes(b.id)).flatMap(b=>{
  const fit=deformableAffineFit(profile,observed,{blockId:b.id});if(!fit)return [];
  const x=b.bounds.x+b.bounds.width/2,y=b.bounds.y+b.bounds.height/2,p=project(fit.transform,x,y);
  return [{id:b.id,itemIds:b.items.map(i=>i.id),dx:p.x-x,dy:p.y-y,...fit}];
 });
}

// A column discovered as individual MC rows is one geometric region, not a
// set of unrelated translation estimates. Cluster only overlapping x ranges
// of comparable width. Reserved observations span both axes of the region.
export function deformableMcFits(profile,observed,failedIds){
 const blocks=profile.components.filter(b=>b.kind==='mc');
 const groups=[];
 for(const b of blocks){
  const x=b.bounds.x+b.bounds.width/2;
  const group=groups.find(g=>Math.abs(g.x-x)<Math.min(g.width,b.bounds.width)*.23&&Math.abs(g.width-b.bounds.width)<Math.min(g.width,b.bounds.width)*.35);
  if(group)group.blocks.push(b);else groups.push({x,width:b.bounds.width,blocks:[b]});
 }
 return groups.flatMap(g=>{
  const ids=g.blocks.map(b=>b.id);
  if(ids.length<5||!ids.some(id=>failedIds.includes(id)))return [];
  const fit=deformableAffineFit(profile,observed,{blockIds:ids});if(!fit)return [];
  return g.blocks.map(b=>{
   const x=b.bounds.x+b.bounds.width/2,y=b.bounds.y+b.bounds.height/2,p=project(fit.transform,x,y);
   return {id:b.id,itemIds:b.items.map(i=>i.id),dx:p.x-x,dy:p.y-y,...fit};
  });
 });
}

// R2: local, multi-start bounded geometry proposals. A sub-pitch search
// seed is not evidence; reserve sites before fitting, and retain actual
// one-to-one observation identities. Final raster/semantic checks are external.
export function regionalNrFits(profile,observed,id){
 const all=allSites(profile),sites=all.filter(s=>s.block===id),b=profile.components.find(b=>b.id===id);
 if(b?.kind!=='nr'||b.items.length!==1||sites.length!==42||observed.length<24)return [];
 const pitch=Math.min(...sites.map(s=>Math.min(...all.filter(t=>t!==s).map(t=>dist(t.q,s.q)))));
 const limit=Math.min(6,pitch*.44);
 if(!(limit>=.8))return [];
 const hypotheses=[{x:0,y:0}];
 for(const s of sites.filter(s=>!s.hold))for(const o of observed){
  if(o.radius<s.q.radius*.65||o.radius>s.q.radius*1.45)continue;
  const x=o.x-s.q.x,y=o.y-s.q.y;if(Math.hypot(x,y)>limit)continue;
  if(!hypotheses.some(q=>Math.hypot(q.x-x,q.y-y)<.55))hypotheses.push({x,y});
 }
 const training=sites.filter(s=>!s.hold),held=sites.filter(s=>s.hold),tol=s=>Math.max(.85,Math.min(1.7,s.q.radius*.48));
 const seeds=hypotheses.map(h=>({h,pairs:associate(training,observed,q=>({x:q.x+h.x,y:q.y+h.y}),()=>Math.min(2.6,limit))})).filter(x=>x.pairs.length>=14).sort((a,b)=>b.pairs.length-a.pairs.length||median(a.pairs.map(q=>q.error))-median(b.pairs.map(q=>q.error))).slice(0,5);
 const proposals=[];
 for(const {pairs} of seeds){
  const dx=median(pairs.map(p=>p.o.x-p.s.q.x)),dy=median(pairs.map(p=>p.o.y-p.s.q.y));
  for(const m of [[1,0,dx,0,1,dy,0,0,1],affineResidual(pairs)]){
   if(!m||Math.abs(m[0]-1)>.12||Math.abs(m[4]-1)>.12||Math.abs(m[1])>.10||Math.abs(m[3])>.10||m[0]*m[4]-m[1]*m[3]<.75)continue;
   const map=q=>project(m,q.x,q.y);
   if(sites.some(s=>!map(s.q)||dist(map(s.q),s.q)>limit))continue;
   const after=split(sites,observed,map,tol),both=[...after.training,...after.held];
   if(after.training.length<14||after.held.length<8||both.length<28)continue;
   if([0,1,2,3].some(c=>both.filter(q=>q.s.c===c).length<5||after.held.filter(q=>q.s.c===c).length<1))continue;
   if([...Array(10)].some((_,r)=>!both.some(q=>q.s.q.symbol===String(r)))||both.filter(q=>q.s.q.symbol==='.').length<2)continue;
   if(['x','y'].some(k=>spatialSpan(after.held.map(p=>p.s),k)<.50*spatialSpan(sites,k)))continue;
   const before=median(after.held.map(p=>dist(p.s.q,p.o))),residual=median(after.held.map(p=>p.error));
   if(before-residual<.12||residual>1.1)continue;
   if(proposals.some(p=>sites.every(s=>dist(project(p.transform,s.q.x,s.q.y),map(s.q))<.35)))continue;
   const center={x:b.bounds.x+b.bounds.width/2,y:b.bounds.y+b.bounds.height/2},q=map(center);
   proposals.push({id,itemIds:b.items.map(i=>i.id),dx:q.x-center.x,dy:q.y-center.y,transform:m,witnesses:{...evidence(after),before,after:residual},bound:limit});
  }
 }
 return proposals.sort((a,b)=>b.witnesses.fit+b.witnesses.heldOut-a.witnesses.fit-a.witnesses.heldOut||a.witnesses.after-b.witnesses.after).slice(0,3);
}
