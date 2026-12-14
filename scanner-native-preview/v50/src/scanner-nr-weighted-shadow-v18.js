// v18 experimental measurement only. No answers, keys, grades or raw
// assessment pixels are exported. Same registered source geometry as v17.
export const weightedGlyphModes=Object.freeze(['feathered','empirical']);
const clamp=x=>Math.max(0,Math.min(1,x));
const sum=a=>a.reduce((s,x)=>s+x,0);
const mean=a=>sum(a)/a.length;
const quantile=(a,q)=>{const b=[...a].sort((x,y)=>x-y),k=q*(b.length-1),j=Math.floor(k);return b[j]+(b[Math.min(j+1,b.length-1)]-b[j])*(k-j);};
const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
const distance=(a,b)=>mean(a.map((v,i)=>Math.abs(v-b[i])));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function glyphWitnessCohort(target,sites,offsets){
 const n=offsets.length;
 if(!n||!target?.ink||!target.region||!valid(target.ink.pattern,n)||!Number.isFinite(target.region.radius)||target.region.radius<=0)return null;
 const candidates=sites.filter(s=>s!==target&&s.slot!==target.slot&&s.symbol===target.symbol&&s.region&&s.ink&&s.ink.paperFraction>=.20&&s.ink.score<=.70&&s.region.radius/target.region.radius>=.75&&s.region.radius/target.region.radius<=1.34&&valid(s.ink.pattern,n)).sort((a,b)=>a.ink.score-b.ink.score);
 for(const a of candidates.slice(0,4)){
  const near=[...new Map(candidates.filter(b=>Math.abs(a.ink.score-b.ink.score)<=.12&&distance(a.ink.pattern,b.ink.pattern)<=.22).map(b=>[b.slot,b])).values()];
  // At least three other distinct slots; no self-calibration.
  if(near.length>=3)return near;
 }
 return null;
}
export function buildGlyphWeights(patterns,offsets,mode){
 const n=offsets.length;
 if(!weightedGlyphModes.includes(mode)||patterns.length<3||!patterns.every(p=>valid(p,n)))return null;
 const columns=offsets.map((_,i)=>patterns.map(p=>p[i]));
 const baseline=columns.map(v=>quantile(v,.5)),upper=columns.map(v=>quantile(v,.85)),spread=columns.map(v=>quantile(v,.85)-quantile(v,.15));
 const print=offsets.filter((_,i)=>baseline[i]>=.35);
 const weights=offsets.map(([x,y],i)=>{
  if(mode==='feathered'){
   const d=print.length?Math.min(...print.map(([u,v])=>Math.hypot(x-u,y-v))):Infinity;
   // Fractional weight at the boundary; transition over ~2 sample spacings.
   return (1-baseline[i])*smooth(d/.30);
  }
  // Data-derived upper ink and dispersion, not a chosen glyph outline.
  // Upper ink captures plausible print; dispersion penalizes unstable sites.
  return (1-upper[i])**2/(1+9*spread[i]**2);
 });
 const capacity=weights.map((w,i)=>w*(1-baseline[i])),denom=sum(capacity),mass=sum(weights),squares=sum(capacity.map(v=>v*v));
 const effectiveSamples=squares>0?denom*denom/squares:0;
 if(!Number.isFinite(denom)||denom<Math.max(10,.10*n)||effectiveSamples<12||mass<=0)return null;
 return {baseline,weights,capacity:denom,effectiveSamples,weightMass:mass,weightedPrint:sum(baseline.map((b,i)=>b*weights[i]))/mass,uncertainty:sum(spread.map((v,i)=>v*weights[i]))/mass};
}
export function weightedGlyphMeasurement(target,sites,offsets,mode,cohort=null){
 const near=cohort??glyphWitnessCohort(target,sites,offsets);
 if(!near)return null;
 const patterns=near.map(v=>v.ink.pattern),w=buildGlyphWeights(patterns,offsets,mode);
 if(!w||!valid(target?.ink?.pattern,offsets.length))return null;
 const residual=p=>clamp(sum(p.map((v,i)=>w.weights[i]*Math.max(0,v-w.baseline[i])))/w.capacity);
 // Positive residual has an upward noise bias even on unmarked witnesses.
 // Estimate it on the calibration cohort; this is not independent truth.
 const blanks=patterns.map(residual),bias=quantile(blanks,.5),blankSpread=Math.max(...blanks)-Math.min(...blanks);
 if(bias>.20||blankSpread>.18)return null;
 return {baseline:w.weightedPrint,signal:clamp((residual(target.ink.pattern)-bias)/(1-bias)),weightMass:w.weightMass,effectiveSamples:w.effectiveSamples,capacity:w.capacity,uncertainty:w.uncertainty,bias,witnesses:near.length};
}
