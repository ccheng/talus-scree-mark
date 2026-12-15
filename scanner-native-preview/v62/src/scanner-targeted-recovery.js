const med=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:NaN;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const bounds=(choices,page)=>{const x=Math.max(0,Math.min(...choices.map(p=>p.x-p.radius))-1.25),y=Math.max(0,Math.min(...choices.map(p=>p.y-p.radius))-1.25);return {x,y,width:Math.min(page.width,Math.max(...choices.map(p=>p.x+p.radius))+1.25)-x,height:Math.min(page.height,Math.max(...choices.map(p=>p.y+p.radius))+1.25)-y};};
const numbered=obs=>[...new Set(obs.map(r=>r.number).filter(n=>Number.isSafeInteger(n)&&n>0&&n<=300))];
function columnNeighbors(candidate,items){
 const points=candidate.seed.points,pitch=med(points.slice(1).map((p,j)=>p.x-points[j].x));
 return items.filter(i=>i.choices.length===points.length&&i.choices.every((p,j)=>Math.abs(p.x-points[j].x)<=Math.min(1.8,.15*pitch))).sort((a,b)=>a.choices[0].y-b.choices[0].y);
}
export function inferInteriorNumber(candidate,items){
 const neighbors=columnNeighbors(candidate,items),y=med(candidate.seed.points.map(p=>p.y));
 const above=neighbors.filter(i=>med(i.choices.map(p=>p.y))<y).at(-1),below=neighbors.find(i=>med(i.choices.map(p=>p.y))>y);
 if(!above||!below||below.number!==above.number+2)return null;
 const a=med(above.choices.map(p=>p.y)),b=med(below.choices.map(p=>p.y));
 const spacing=med(neighbors.slice(1).map((i,j)=>{const prev=neighbors[j];return i.number===prev.number+1?i.choices[0].y-prev.choices[0].y:NaN;}).filter(v=>Number.isFinite(v)&&v>0));
 if(!Number.isFinite(spacing)||Math.abs(y-a-spacing)>.25*spacing||Math.abs(b-y-spacing)>.25*spacing)return null;
 return above.number+1;
}
export function recoverTargetedChoices(candidate,aligned,items){
 const neighbors=columnNeighbors(candidate,items),points=candidate.seed.points;
 const typical=med(neighbors.flatMap(i=>i.choices.map(p=>p.radius)));
 if(!Number.isFinite(typical)||typical<=0)return null;
 const choices=points.map((p,j)=>{
  const sites=[];
  for(const sample of aligned){
   const observed=candidate.observations.find(r=>r.index===sample.index)?.points[j];
   if(Number.isFinite(observed?.radius)&&dist(p,observed)<=1.5&&Math.abs(observed.radius-typical)<=.35*typical){sites.push(observed);continue;}
   const hits=(sample.rings??[]).filter(q=>dist(p,q)<=Math.min(1.5,.55*typical)&&Math.abs(q.radius-typical)<=.30*typical&&
     !items.some(i=>i.choices.some(v=>dist(v,q)<Math.min(1.5,.55*typical))));
   if(hits.length===1)sites.push(hits[0]);
  }
  if(sites.length<2)return null;
  const x=med(sites.map(q=>q.x)),y=med(sites.map(q=>q.y)),radius=med(sites.map(q=>q.radius));
  if(sites.some(q=>dist(q,{x,y})>1.5))return null;
  return {x,y,radius,symbol:'ABCDE'[j],provenance:'observed'};
 });
 return choices.every(Boolean)?choices:null;
}
export function makeItem(n,choices,page,items,numerical){
 if(!Number.isSafeInteger(n)||n<1||n>300||items.some(i=>i.number===n)||!choices||![4,5].includes(choices.length))return null;
 if(choices.some((p,j)=>![p.x,p.y,p.radius].every(Number.isFinite)||p.radius<=0||p.x-p.radius<0||p.y-p.radius<0||p.x+p.radius>page.width||p.y+p.radius>page.height||j&&(p.x<=choices[j-1].x||dist(p,choices[j-1])<=p.radius+choices[j-1].radius)))return null;
 const b=bounds(choices,page);
 if(items.some(i=>overlap(b,i.bounds))||numerical.some(i=>overlap(b,i.bounds)))return null;
 return {id:'MC'+n,kind:'mc',number:n,bounds:b,choices};
}
export function recoverScannerTargets({items,pending,aligned,page,numerical}){
 const recovered=[],remaining=[];
 for(const c of pending){
  const labels=numbered(c.observations),choices=recoverTargetedChoices(c,aligned,items),inferred=inferInteriorNumber(c,items);
  const labelVotes=c.observations.filter(o=>o.number===labels[0]).length;
  const n=labels.length===1&&labelVotes>=2?labels[0]:inferred&&labels.length<=1&&(!labels.length||labels[0]===inferred)?inferred:null;
  const header=c.observations.filter(o=>o.header).length>=2||Boolean(inferred);
  const item=!c.labelConflict&&header?makeItem(n,choices,page,[...items,...recovered],numerical):null;
  if(item)recovered.push(item);else remaining.push({...c,choices,suggestedNumber:n??inferred??(labels.length===1?labels[0]:null)});
 }
 return {recovered,pending:remaining};
}
export function resolveScannerTargets({items,pending,page,numerical},review){
 const recovered=[],remaining=[];let discarded=0;
 // Every unresolved proposal is explicitly rejectable by the teacher, but
 // only in a transaction that confirms the full resulting question count.
 if(review?.confirmedCoverage!==true||!Number.isSafeInteger(review.expectedCount)||review.expectedCount<1)return {recovered,pending,discarded};
 for(const c of pending){
  const d=review.decisions?.[c.index];
  if(d?.action==='discard'){discarded++;continue;}
  if(d?.action==='accept'){
   const labels=numbered(c.observations);
   const item=labels.length<=1&&(!labels.length||labels[0]===d.number)?makeItem(d.number,c.choices,page,[...items,...recovered],numerical):null;
   if(item){recovered.push(item);continue;}
  }
  remaining.push(c);
 }
 const ids=[...items,...recovered].map(i=>i.number).sort((a,b)=>a-b);
 if(!remaining.length&&(ids.length!==review.expectedCount||ids.some((n,i)=>n!==i+1)))return {recovered:[],pending,discarded:0};
 return {recovered,pending:remaining,discarded};
}
