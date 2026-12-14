import {fitGridAffine,applyAffine} from './scanner-grid-fit.js';
import {invertProjective} from './projective.js';

const med=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:NaN;};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const identity=[1,0,0,0,1,0,0,0,1];
const fail=(reason,stats)=>({status:'unresolved',reason,stats});
const box=(choices,page,pad=1.25)=>{
 const x=Math.max(0,Math.min(...choices.map(c=>c.x-c.radius))-pad),y=Math.max(0,Math.min(...choices.map(c=>c.y-c.radius))-pad);
 return {x,y,width:Math.min(page.width,Math.max(...choices.map(c=>c.x+c.radius))+pad)-x,height:Math.min(page.height,Math.max(...choices.map(c=>c.y+c.radius))+pad)-y};
};
const overlaps=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;
const compatible=(a,b,t=1.5)=>a.points.length===b.points.length&&a.points.every((p,j)=>distance(p,b.points[j])<=t);
const credible=r=>!r.conflict&&r.observed>=r.points.length-1;
const number=r=>Number.isSafeInteger(r.number)&&r.number>0&&r.number<=300?r.number:null;

// Retain only independently observed circles. Inferred coordinates can
// establish row hypotheses but cannot contribute to the final geometry.
export function scannerPageRows(result){
 const s=result.scale,mc=result.mc;
 if(!Number.isFinite(s)||s<=0||!Array.isArray(mc?.rows)||!Array.isArray(mc?.outlines))throw Error('Invalid marked MC observation');
 return mc.rows.flatMap(r=>{
  if(![4,5].includes(r.points?.length)||r.observed?.length!==r.points.length)return [];
  const pts=r.points.map(([x,y],j)=>{
   const hits=r.observed[j]?mc.outlines.filter(o=>Math.hypot(o[0]-x,o[1]-y)<.02):[];
   return {x:x/s,y:y/s,radius:hits.length===1&&Number.isFinite(hits[0][2])&&hits[0][2]>0?hits[0][2]/s:null};
  });
  if(pts.some((p,j)=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||j&&p.x<=pts[j-1].x))return [];
  const observed=pts.filter(p=>p.radius!==null).length;
  const pitch=med(pts.slice(1).map((p,j)=>p.x-pts[j].x));
  const header=(mc.headers??[]).some(h=>h.letters==='ABCDE'.slice(0,pts.length)&&h.centers?.length===pts.length&&h.centers.every(([x,y],j)=>Math.abs(x/s-pts[j].x)<.35*pitch&&pts[j].y>y/s&&pts[j].y-y/s<40*pitch));
  return [{number:number(r),points:pts,observed,header,conflict:Boolean(r.arbitration)||['choice-count-conflict','sequence-conflict'].includes(r.source)}];
 });
}

// Fit only unique printed identities on both pages, with near-scanner pose
// constraints and whole-row held-out validation. No marks drive the fit.
export function scannerPageFit(anchor,sample,page){
 const unique=rows=>{const map=new Map();for(const r of rows.filter(r=>credible(r)&&number(r))){const n=number(r);map.set(n,map.has(n)?null:r);}return map;};
 const a=unique(anchor),b=unique(sample),pairs=[];
 for(const [n,r] of a){const q=b.get(n);if(!r||!q||r.points.length!==q.points.length||!compatible(r,q,15))continue;
  for(let j=0;j<r.points.length;j++){const p=r.points[j],v=q.points[j];if(p.radius!==null&&v.radius!==null)pairs.push({row:String(n),from:p,to:v});}
 }
 if(new Set(pairs.map(p=>p.row)).size<4)return null;
 // An isolated misread printed number must not steer the global pose.
 const dx=med(pairs.map(p=>p.to.x-p.from.x)),dy=med(pairs.map(p=>p.to.y-p.from.y));
 const consistent=pairs.filter(p=>Math.hypot(p.to.x-p.from.x-dx,p.to.y-p.from.y-dy)<=3.5);
 if(consistent.length<.75*pairs.length||new Set(consistent.map(p=>p.row)).size<4)return null;
 const fit=fitGridAffine(consistent.slice(0,256),{tolerance:.85});
 if(fit.status!=='fit')return null;
 const m=fit.matrix;
 if(Math.abs(m[0]-1)>.035||Math.abs(m[4]-1)>.035||Math.abs(m[1])>.035||Math.abs(m[3])>.035)return null;
 if([{x:0,y:0},{x:page.width,y:0},{x:0,y:page.height},{x:page.width,y:page.height}].some(p=>distance(p,applyAffine(m,p))>15))return null;
 return {matrix:m,heldOutRms:fit.heldOut.rms,sites:fit.inliers};
}
export function alignMarkedScannerPages(samples,page){
 if(!samples.length||samples[0].index!==1)return [];
 const first=samples[0],aligned=[{...first,matrix:identity,heldOutRms:0,sites:0}];
 for(const s of samples.slice(1)){
  const fit=scannerPageFit(first.rows,s.rows,page);
  if(!fit)continue;
  const inverse=invertProjective(fit.matrix);
  if(!inverse)continue;
  const radiusScale=Math.sqrt(Math.abs(fit.matrix[0]*fit.matrix[4]-fit.matrix[1]*fit.matrix[3]));
  aligned.push({...s,...fit,rings:(s.rings??[]).map(p=>({...applyAffine(inverse,p),radius:p.radius/radiusScale})),rows:s.rows.map(r=>({...r,points:r.points.map(p=>({...applyAffine(inverse,p),radius:p.radius===null?null:p.radius/radiusScale}))}))});
 }
 return aligned;
}

// Consensus is spatial first; printed identities and headers are independent
// votes. No guessed centers, question IDs, or hardcoded assessment count.
export function corroborateScannerMc(aligned,page,numerical=[],{recover=null,semantic=null,decisions=null,blankRows=[]}={}){
 const stats={sampled:aligned.length,clusters:0,accepted:0,unresolved:0,transient:0,extra:0,labelConflicts:0,missingLabelVotes:0,missingHeaderVotes:0,missingSiteVotes:0,partialNrOverlap:0};
 if(aligned.length<2)return fail('insufficient-aligned-pages',stats);
 const clusters=[];
 // Finish counting independent portrait rows before reporting the first
 // conflict. Never submit a partial set for marking.
 let blocked=null;
 for(const s of aligned)for(const r of s.rows){
  if(!credible(r))continue;
  if(numerical.some(b=>r.points.every(p=>inside(p,b.bounds))))continue;
  if(numerical.some(b=>r.points.some(p=>inside(p,b.bounds)))){stats.partialNrOverlap++;
   if(page.height<=page.width)return fail('overlapping-mc-blocks',stats);
   blocked??='overlapping-mc-blocks';continue;}
  const hits=clusters.filter(c=>compatible(c.seed,r));
  if(hits.length>1){
   if(page.height<=page.width)return fail('ambiguous-spatial-cluster',stats);
   blocked??='ambiguous-spatial-cluster';continue;
  }
  const cluster=hits[0]??{seed:r,observations:[]};
  if(!hits.length)clusters.push(cluster);
  if(cluster.observations.some(o=>o.index===s.index)){
   if(page.height<=page.width)return fail('duplicate-spatial-row',stats);
   blocked??='duplicate-spatial-row';continue;
  }
  cluster.observations.push({...r,index:s.index});
 }
 if(blocked){stats.clusters=clusters.length;return fail(blocked,stats);}
 // Corroborate existing spatial clusters before counting votes. Do not
 // create a new student row from the blank alone or pass a fictitious page
 // index into PDF rendering / targeted searches.
 stats.blankMatched=0;stats.blankConflicts=0;stats.blankRecovered=0;
 for(const r of blankRows){
  if(!credible(r)||!number(r)||!r.header||r.points.some(p=>!Number.isFinite(p.radius)||p.radius<=0)||numerical.some(b=>r.points.some(p=>inside(p,b.bounds))))continue;
  const hits=clusters.filter(c=>compatible(c.seed,r));
  if(hits.length!==1)continue;
  const c=hits[0];
  if(c.observations.some(o=>o.index===0||number(o)&&o.number!==r.number)){stats.blankConflicts++;continue;}
  // Recover a missing observation only from a unique measured ring on
  // that same student page. Do not turn the blank into a student witness.
  const matches=(p,q)=>Number.isFinite(q?.radius)&&distance(p,q)<=Math.min(1.5,.55*p.radius)&&Math.abs(p.radius-q.radius)<=.35*p.radius;
  const enhanced=c.observations.map(o=>({...o,points:o.points.map((q,j)=>{
   if(Number.isFinite(q.radius))return q;
   const hits=(aligned.find(s=>s.index===o.index)?.rings??[]).filter(v=>matches(r.points[j],v));
   return hits.length===1?hits[0]:q;
  })}));
  if(r.points.some((p,j)=>!enhanced.some(o=>matches(p,o.points[j]))))continue;
  c.observations=enhanced;
  c.observations.push({...r,index:0});stats.blankMatched++;
 }
 stats.clusters=clusters.length;
 const items=[],pending=[];
 for(const [index,c] of clusters.entries()){
  const obs=c.observations,numbered=obs.filter(r=>number(r));
  if(obs.length<2){if(numbered.length){stats.unresolved++;pending.push({index,seed:c.seed,observations:obs,reason:'single-observation'});}else stats.transient++;continue;}
  const votes=new Map();for(const r of numbered)votes.set(r.number,(votes.get(r.number)??0)+1);
  const labelConflict=votes.size>1,missingLabel=numbered.length<2,missingHeader=obs.filter(r=>r.header).length<2,missingSite=c.seed.points.some((_,j)=>obs.filter(r=>r.points[j].radius!==null).length<2);
  if(labelConflict)stats.labelConflicts++;
  if(missingLabel)stats.missingLabelVotes++;
  if(missingHeader)stats.missingHeaderVotes++;
  if(missingSite)stats.missingSiteVotes++;
  if(labelConflict||missingLabel||missingHeader||missingSite){stats.unresolved++;pending.push({index,seed:c.seed,observations:obs,reason:'insufficient-evidence',labelConflict,missingLabel,missingHeader,missingSite});continue;}
  const n=numbered[0].number;
  const choices=c.seed.points.map((_,j)=>{
   const sites=obs.map(r=>r.points[j]).filter(p=>p.radius!==null);
   const x=med(sites.map(p=>p.x)),y=med(sites.map(p=>p.y)),radius=med(sites.map(p=>p.radius));
   return {x,y,radius,symbol:'ABCDE'[j],provenance:'observed'};
  });
  if(choices.some((p,j)=>!Number.isFinite(p.radius)||p.radius<=0||p.x-p.radius<0||p.y-p.radius<0||p.x+p.radius>page.width||p.y+p.radius>page.height||j&&distance(p,choices[j-1])<=p.radius+choices[j-1].radius)){return fail('invalid-recovered-geometry',stats);}
  const bounds=box(choices,page);
  if(numerical.some(b=>overlaps(bounds,b.bounds))){return fail('overlapping-mc-blocks',stats);}
  if(obs.some(o=>o.index===0)){const student=obs.filter(o=>o.index!==0);if(student.filter(o=>number(o)).length<2||student.filter(o=>o.header).length<2||c.seed.points.some((_,j)=>student.filter(o=>o.points[j].radius!==null).length<2))stats.blankRecovered++;}
  items.push({id:'MC'+n,kind:'mc',bounds,choices,number:n});
 }
 stats.accepted=items.length;
 // Preserve the accepted rows; recover only pending clusters.
 let remaining=pending;
 if(recover&&pending.length){
  const result=recover({items,pending,aligned,page,numerical});
  remaining=result.pending;items.push(...result.recovered);
  stats.targetedRecovered=result.recovered.length;
  stats.unresolved=remaining.length;
 }
 if(semantic&&remaining.length){
  const result=semantic({items,pending:remaining,page,numerical});
  remaining=result.pending;items.push(...result.recovered);stats.semanticDiscarded=result.discarded;stats.semanticRecovered=result.recovered.length;stats.unresolved=remaining.length;
 }
 if(decisions&&remaining.length){
  const result=decisions({items,pending:remaining,page,numerical});
  remaining=result.pending;items.push(...result.recovered);
  stats.teacherRecovered=result.recovered.length;stats.teacherDiscarded=result.discarded;
  stats.unresolved=remaining.length;
 }
 stats.finalAccepted=items.length;
 if(stats.unresolved)return {...fail('unresolved-marked-row',stats),items,pending:remaining};
 if(!items.length)return fail('no-corroborated-mc',stats);
 items.sort((a,b)=>a.number-b.number);
 if(items.some((r,i)=>r.number!==i+1))return fail('nonconsecutive-printed-identities',stats);
 // Group by physical column and choice pitch, preserving printed order.
 const blocks=[];
 for(const item of items){
  const previous=blocks.at(-1),last=previous?.items.at(-1),pitch=med(item.choices.slice(1).map((p,j)=>p.x-item.choices[j].x));
  const same=last&&item.choices.length===last.choices.length&&item.choices.every((p,j)=>Math.abs(p.x-last.choices[j].x)<.4*pitch)&&item.choices[0].y>last.choices[0].y&&item.choices[0].y-last.choices[0].y<4*pitch;
  if(!same)blocks.push({id:'scanner-mc-'+(blocks.length+1),kind:'mc',items:[],bounds:item.bounds});
  const block=blocks.at(-1);const {number:ignored,...publicItem}=item;block.items.push(publicItem);block.bounds=box(block.items.flatMap(i=>i.choices),page);
 }
 if(blocks.some((b,i)=>blocks.slice(i+1).some(q=>overlaps(b.bounds,q.bounds))||numerical.some(q=>overlaps(b.bounds,q.bounds))))return fail('overlapping-mc-blocks',stats);
 return {status:'corroborated',blocks,stats};
}
