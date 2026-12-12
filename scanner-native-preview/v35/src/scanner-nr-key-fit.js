import { applyAffine, fitGridAffine } from './scanner-grid-fit.js';

const symbols=c=>c===1||c===2?'.0123456789':'0123456789';
const validChoice=p=>p&&[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0;
const expectedSlots=slots=>Array.isArray(slots)&&slots.length===4&&slots.every((slot,c)=>
 Array.isArray(slot.choices)&&slot.choices.map(p=>p.symbol).join('')===symbols(c)&&slot.choices.every(validChoice));

export function matchNumberedNr(studentBlocks,observedGrids,page) {
 const fail=(reason,details={})=>({status:'unresolved',reason,...details});
 const expected=studentBlocks.filter(b=>b.kind==='nr').flatMap(b=>b.items);
 if(!expected.length)return {status:'not-required',blocks:[]};
 if(expected.some(i=>!/^NR[1-9][0-9]*$/.test(i.id)||!expectedSlots(i.slots)))return fail('unsupported-student-nr');
 const ids=new Set(expected.map(i=>i.id));
 if(ids.size!==expected.length)return fail('duplicate-student-identity');
 const observed=new Map();
 for(const grid of observedGrids){
  if(!grid.completeOutlines||!grid.structureSupported)return fail('unverified-key-grid');
  if(!Number.isSafeInteger(grid.number)||grid.number<1)return fail('unverified-key-nr-number');
  const id='NR'+grid.number;
  if(!ids.has(id))return fail('unexpected-key-question',{id});
  if(observed.has(id))return fail('duplicate-key-question',{id});
  if(!expectedSlots(grid.slots))return fail('invalid-key-grid',{id});
  observed.set(id,grid);
 }
 const missing=expected.filter(i=>!observed.has(i.id)).map(i=>i.id);
 if(missing.length)return fail('missing-key-question',{missing});
 const blocks=[];
 for(const item of expected){
  const g=observed.get(item.id),pairs=[];
  for(let c=0;c<4;c++)for(const p of item.slots[c].choices){
   const q=g.slots[c].choices.find(q=>q.symbol===p.symbol);
   pairs.push({row:p.symbol==='.'?'decimal':'digit-'+p.symbol,from:p,to:q});
  }
  // The two inner decimal sites are real geometry. No outside decimal sites
  // are generated or allowed to influence the fit.
  const radii=pairs.map(p=>p.to.radius).sort((a,b)=>a-b),radius=radii[Math.floor(radii.length/2)];
  const tolerance=Math.max(.6,Math.min(2,.65*radius)),fit=fitGridAffine(pairs,{tolerance});
  if(fit.status!=='fit')return fail(fit.status,{id:item.id,fit});
  const slots=item.slots.map((slot,c)=>({id:slot.id,choices:slot.choices.map(p=>{
   const q=g.slots[c].choices.find(q=>q.symbol===p.symbol),pred=applyAffine(fit.matrix,p);
   const measured=Math.hypot(q.x-pred.x,q.y-pred.y)<=tolerance,v=measured?q:pred;
   return {symbol:p.symbol,x:v.x,y:v.y,radius:measured?q.radius:radius,provenance:measured?'measured':'fitted'};
  })}));
  const all=slots.flatMap(s=>s.choices);
  if(all.some(c=>c.x-c.radius<0||c.y-c.radius<0||c.x+c.radius>page.width||c.y+c.radius>page.height))return fail('key-choice-outside-page',{id:item.id});
  // Distinct NR cells must not share a center. Include the actual decimals.
  if(all.some((a,i)=>all.slice(i+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<Math.max(a.radius,b.radius))))return fail('overlapping-key-choices',{id:item.id});
  blocks.push({id:item.id,kind:'nr',items:[{id:item.id,kind:'nr',slots}],fit});
 }
 return {status:'review',authorization:'geometry-proposal-only',reason:'digit-mapping-and-key-identity-require-verification',blocks};
}
