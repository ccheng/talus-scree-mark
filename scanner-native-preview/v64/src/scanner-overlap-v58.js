import {filterValidatedRows} from './scanner-full-page-v50.js';
import {corroborateScannerMc} from './scanner-marked-consensus.js';
import {recoverScannerTargets} from './scanner-targeted-recovery.js';

// Count observations, not distinct questions. Neither trial can return a profile.
export function validatedTrial(samples,grids,page,witnessed){
 const stats={grids:grids.length,witnessedTrial:Number(witnessed),partial:0};
 const sites=grids.flatMap(b=>b.items.flatMap(i=>i.slots.flatMap(s=>s.choices)));
 const filtered=filterValidatedRows(samples,grids);
 const run=s=>corroborateScannerMc(s,page,grids,{recover:recoverScannerTargets});
 const before=run(filtered);
 const inc=k=>stats[k]=(stats[k]??0)+1;
 const partial=new Set(),owned=new Set();
 for(const s of filtered)for(const r of s.rows){
  if(r.conflict||r.observed<r.points.length-1)continue;
  const inside=(p,{bounds:b})=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;
  if(grids.some(b=>r.points.every(p=>inside(p,b)))||!grids.some(b=>r.points.some(p=>inside(p,b))))continue;
  partial.add(r);inc('partial');
  if(r.header)inc('header');
  if(r.number)inc('numbered');
  const measured=r.points.filter(p=>p.radius>0);
  const matched=new Set();
  for(const p of measured){
   const hits=sites.filter(c=>Math.hypot(c.x-p.x,c.y-p.y)<=Math.min(2,.6*c.radius));
   if(hits.length===1)matched.add(hits[0]);
  }
  inc(!matched.size?'noSite':matched.size===1?'oneSite':'severalSites');
  if(!r.header&&!r.number&&matched.size===measured.length&&measured.length>=3&&
     new Set([...matched].map(c=>c.symbol)).size===1)owned.add(r);
 }
 // The last replay deliberately excludes ALL overlaps, even conflicts.
 // This is a sensitivity experiment only. It cannot establish correctness.
 for(const [label,set] of [['owned',owned],['excluded',partial]]){
  const result=run(filtered.map(s=>({...s,rows:s.rows.filter(r=>!set.has(r))})));
  stats[label+'Reason']=result.reason??'verified';
  stats[label+'Rows']=result.stats.finalAccepted??result.stats.accepted;
  stats[label+'Pending']=result.stats.unresolved;
  stats[label+'Complete']=Number(result.status==='corroborated');
 }
 return {...stats,validatedReason:before.reason??'verified',owned:owned.size,validatedRows:before.stats.finalAccepted??before.stats.accepted,
  validatedComplete:Number(before.status==='corroborated')};
}
