// v17 scanner student NR: nuisance-tolerant print masks and conservative
// arbitration. No answer key, grades or assessment-specific constants.
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor((b.length-1)/2)];};
const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
const distance=(a,b)=>mean(a.map((v,i)=>Math.abs(v-b[i])));
export function tolerantGlyphMask(target,sites,offsets){
 const n=offsets.length;
 if(!target?.ink||!target.region||!valid(target.ink.pattern,n)||!Number.isFinite(target.region.radius)||target.region.radius<=0)return null;
 // Target slot cannot provide its own blank witness. Require at least two
 // other slots with similar sparse print; exclude the halo of ALL witnesses.
 const cohort=sites.filter(s=>s!==target&&s.slot!==target.slot&&s.symbol===target.symbol&&s.region&&s.ink&&s.ink.paperFraction>=.20&&s.ink.score<=.70&&s.region.radius/target.region.radius>=.75&&s.region.radius/target.region.radius<=1.34&&valid(s.ink.pattern,n)).sort((a,b)=>a.ink.score-b.ink.score);
 for(const a of cohort.slice(0,4)){
  const near=cohort.filter(b=>Math.abs(a.ink.score-b.ink.score)<=.12&&distance(a.ink.pattern,b.ink.pattern)<=.22);
  if(new Set(near.map(v=>v.slot)).size<2)continue;
  const mask=offsets.map(([x,y],i)=>near.every(s=>s.ink.pattern[i]<=.25&&offsets.every(([u,v],j)=>Math.hypot(x-u,y-v)>.178||s.ink.pattern[j]<=.35)));
  const kept=mask.filter(Boolean).length;if(kept<Math.max(12,Math.ceil(.12*n)))continue;
  const m=s=>mean(s.ink.pattern.filter((_,i)=>mask[i]));
  const baselines=near.map(m),baseline=med(baselines);
  if(!Number.isFinite(baseline)||baseline>.20||Math.max(...baselines)-Math.min(...baselines)>.08)continue;
  return {baseline,signal:Math.max(0,Math.min(1,(m(target)-baseline)/(1-baseline))),kept,witnesses:new Set(near.map(v=>v.slot)).size};
 }
 return null;
}
const multiple=r=>!!r&&(r.status==='multiple'||r.provisionalWrong===true||r.nrEnsembleTrace?.multiple===true||r.slots?.some(s=>s.status==='multiple'));
const conflict=r=>!!r&&(r.nrEnsembleTrace?.conflict===true||r.nrJointTrace?.initialConflict===true);
const decisive=r=>!!r&&r.review===false&&['single','blank'].includes(r.status)&&typeof r.rawText==='string'&&r.rawText.length===4;
const signal=c=>c?.signal??c?.score;
export function qualifyNrMaskRecovery(primary,one,residual,cross,ensemble,oldMask,newMask){
 const fail=reason=>({accepted:false,reason});
 if(!multiple(oldMask))return fail('not-applicable');
 if(primary?.recognitionTrace?.unobservable||[primary,one,residual,cross,ensemble,newMask].some(multiple)||[primary,one,residual,cross,ensemble,oldMask,newMask].some(conflict))return fail('contrary-evidence');
 if(![one,residual,ensemble,newMask].every(decisive))return fail('reader-unresolved');
 const raw=one.rawText;
 if([residual,ensemble,newMask,primary,cross].some(r=>decisive(r)&&(r.rawText!==raw||r.status!==one.status)))return fail('reader-disagreement');
 if(![one,residual,newMask,oldMask].every(r=>r.slots?.length===4))return fail('missing-slots');
 for(let j=0;j<4;j++){
  const expected=raw[j],groups=[one,residual,newMask].map(r=>r.slots[j]),old=oldMask.slots[j];
  const symbols=groups[0].choices?.map(c=>c.symbol)??[];
  if(symbols.length<10||new Set(symbols).size!==symbols.length||groups.some(g=>g.review||g.status!==(expected===' '?'blank':'single')||(g.symbol??' ')!==expected||g.choices?.length!==symbols.length||symbols.some(s=>!Number.isFinite(signal(g.choices.find(c=>c.symbol===s))))))return fail('missing-measurements');
  for(const g of groups){
   if(expected!==' '&&signal(g.choices.find(c=>c.symbol===expected))<.45)return fail('weak-winner');
   if(g.choices.some(c=>c.symbol!==expected&&signal(c)>(expected===' '?.105:.144)))return fail('substantial-rival');
  }
  if(old.review===false&&['single','blank'].includes(old.status)&&(old.symbol??' ')!==expected)return fail('reader-disagreement');
  if(old.status==='multiple'){
   if(expected===' '||!Number.isFinite(signal(old.choices?.find(c=>c.symbol===expected)))||signal(old.choices.find(c=>c.symbol===expected))<.265)return fail('mask-winner-unsupported');
   const rivals=old.choices.filter(c=>c.symbol!==expected&&Number.isFinite(signal(c))&&signal(c)>=.265);
   if(!rivals.length)return fail('mask-veto-unexplained');
   if(rivals.some(c=>groups.some(g=>!Number.isFinite(signal(g.choices.find(v=>v.symbol===c.symbol)))||signal(g.choices.find(v=>v.symbol===c.symbol))>.105)))return fail('substantial-rival');
  }
 }
 return {accepted:true,reason:'glyph-mask-tolerance-recovery'};
}
