import {invertProjective} from './projective.js';
// Portrait-only discovery. All locations are ephemeral PDF points in page-one space.
import { applyAffine,fitGridAffine } from './scanner-grid-fit.js';
import { pagePsaProposals,pageScale } from './psa-nr-discovery.js';
import { NRWorker } from './psa-nr/worker-client.js';

export const portrait=p=>p?.height>p?.width;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const inside=(p,b)=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y&&p.y<=b.y+b.height;
const cells=b=>b.items[0].slots.flatMap(s=>s.choices);
const convert=([x,y])=>({x:x/pageScale,y:y/pageScale});
const scale=4;

// Fit the digit lattice independently of the two decimal sites. Entire rows
// are held out by fitGridAffine. Only interpolate short interior gaps.
export function reconstructGrid(block,seen,stats={}){
 const reject=k=>{stats[k]=(stats[k]??0)+1;return null;};
 // Express lattice indices at a nominal ten points per step so the
 // shared fit's physical scale and handedness checks remain meaningful.
 const all=cells(block),pairs=[];
 for(const [column,slot] of block.items[0].slots.entries()){
  for(const c of slot.choices){
   if(c.symbol==='.'){if(!seen.has(c))return reject('missingDecimal');continue;}
   const row=Number(c.symbol);
   if(seen.has(c))pairs.push({from:{x:column*10,y:row*10},to:c,row:c.symbol});
   else if(row===0||row===9)return reject('missingEdge');
  }
 }
 if(pairs.length<38||new Set(pairs.map(p=>p.row)).size!==10)return reject('sparseDigits');
 const tolerance=Math.min(1.1,all[0].radius*.32);
 const fit=fitGridAffine(pairs,{tolerance});
 if(fit.status!=='fit'||fit.outliers.length||fit.heldOut.rms>tolerance*.8){
  const cause=fit.status==='held-out-contradiction'?'heldRowFailure':fit.status!=='fit'?'affineFailure':
   fit.outliers.length?'affineOutliers':'heldResidual';
  reject(cause);
  if(!localLattice(block,seen,stats))return null;
 }
 const result=structuredClone(block);
 for(const [i,c] of cells(result).entries()){
  if(seen.has(all[i])){c.provenance='observed';continue;}
  const x=block.items[0].slots.findIndex(s=>s.choices.includes(all[i]));
  const p=applyAffine(fit.matrix,{x:x*10,y:Number(c.symbol)*10});
  if(distance(c,p)>c.radius*.45)return reject('interpolationDrift');
  Object.assign(c,p,{provenance:'inferred'});
 }
 return result;
}

// Independent print check, insensitive to the contents of the ring.
// Demand contrast against paper around the circumference, not a dark centre.
export function ringWitness(tile,p,r){
 const {data,width,height,x,y}=tile;
 const at=(a,b)=>{
  const u=Math.floor((a-x)*scale),v=Math.floor((b-y)*scale);
  if(u<0||u>=width||v<0||v>=height)return NaN;
  const i=4*(v*width+u);
  return (data[i]+2*data[i+1]+data[i+2])/4;
 };
 for(const dx of [0,-.16,.16])for(const dy of [0,-.16,.16]){
  let hits=0;
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8;
   const read=f=>at(p.x+r*(dx+f*Math.cos(a)),p.y+r*(dy+f*Math.sin(a)));
   const paper=read(1.38),edge=Math.min(read(.81),read(.93),read(1.05),read(1.17));
   if(paper>155&&paper-edge>=35)hits++;
  }
  if(hits>=12)return true;
 }
 return false;
}

function crop(pts,pad,page){
 const x=Math.max(0,Math.floor(Math.min(...pts.map(p=>p.x))-pad));
 const y=Math.max(0,Math.floor(Math.min(...pts.map(p=>p.y))-pad));
 const width=Math.min(page.width,Math.ceil(Math.max(...pts.map(p=>p.x))+pad))-x;
 const height=Math.min(page.height,Math.ceil(Math.max(...pts.map(p=>p.y))+pad))-y;
 if(!(width>8&&height>8&&width<=400&&height<=500&&width*height<=120000))throw RangeError('Region budget');
 return {x,y,width,height};
}

export async function regional(seed,page,pdf,signal,stats,sample){
 const pts=(seed.centers??seed.frameCenters??[]).map(convert);
 if(pts.length!==40)return null;
 const pitch=distance(pts[0],pts[4]);
 if(!(pitch>=4&&pitch<=35))return null;
 const inverse=invertProjective(sample.matrix);
 if(!inverse){stats.badTransform++;return null;}
 const region=crop(pts.map(q=>applyAffine(sample.matrix,q)),5*pitch,page);
 const tile=await pdf.renderRegion(sample.index,region,scale);
 const gray=new Uint8Array(tile.width*tile.height);
 for(let i=0;i<gray.length;i++)gray[i]=(tile.data[4*i]+2*tile.data[4*i+1]+tile.data[4*i+2])/4;
 const worker=new NRWorker(),cancel=()=>worker.close();
 signal.throwIfAborted();
 signal.addEventListener('abort',cancel,{once:true});
 try{
  await worker.init();
  stats.regional++;
  const output=await worker.discover(gray.buffer,tile.width,tile.height,{referenceWidth:page.width*scale});
  const map=([x,y])=>{
   const q=applyAffine(inverse,{x:region.x+x/scale,y:region.y+y/scale});
   return [q.x*pageScale,q.y*pageScale];
  };
  const factor=Math.sqrt(Math.abs(inverse[0]*inverse[4]-inverse[1]*inverse[3]));
  if(output.status!=='ok'){stats.searchLimit++;return null;}
  const matches=output.proposals.filter(p=>p.decision==='accept'&&p.centers?.length===40&&p.decimals?.length===2&&
   p.centers.every((q,i)=>distance(convert(map(q)),pts[i])<pitch*.42));
  if(matches.length!==1){
   if(matches.length)stats.ambiguousCrop++;
   else if(output.proposals.some(p=>p.decision==='accept'))stats.displacedCrop++;
   else if(output.proposals.length)stats.unverifiedCrop++;
   else stats.emptyCrop++;
   return null;
  }
  const p=matches[0];
  stats.regionalAccepted++;
  return {...p,centers:p.centers.map(map),decimals:p.decimals.map(map),rasterShape:p.rasterShape.map(r=>r*factor*pageScale/scale)};
 }finally{signal.removeEventListener('abort',cancel);worker.close();}
}

// Keep the original first-page qualification. A rescue on later pages
// requires agreement from two distinct sheets including the decimal pair.
export async function retryIdentity(samples,probe,stats){
 const accepted=[],used=new Set();
 for(const sample of samples.slice(0,5)){
  if(used.has(sample.index))continue;
  used.add(sample.index);
  const p=await probe(sample);
  if(!p||!(p.evidence?.support>=32)||!(p.evidence.svm_margin>=0))continue;
  if(sample.index===1)return p;
  const points=[...p.centers,...p.decimals];
  const tolerance=Math.min(...p.rasterShape)*.55;
  if(accepted.some(q=>q.some((a,i)=>Math.hypot(a[0]-points[i][0],a[1]-points[i][1])>tolerance))){
   stats.cropConflict++;return null;
  }
  accepted.push(points);
  if(accepted.length===2){stats.peerIdentity++;return p;}
 }
 if(accepted.length)stats.singlePeer++;
 return null;
}

// Keep conflicts in plausible MC columns for the existing review path.
// A sequence, a shared header, or a recurring column with regular pitch
// constitutes evidence. Only isolated unsupported fragments are discarded.
export function classifyRows(samples,blocks,stats){
 const anchors=new Map();
 for(const s of samples)for(const r of s.rows){
  if(!r.header||!r.number||r.conflict||r.observed!==r.points.length||
     blocks.some(b=>r.points.some(p=>inside(p,b.bounds))))continue;
  const list=anchors.get(r.number)??[];
  list.push({index:s.index,r});anchors.set(r.number,list);
 }
 return samples.map(s=>{
  const outside=s.rows.filter(r=>{
   if(blocks.some(b=>r.points.every(p=>inside(p,b.bounds)))){stats.nrRows++;return false;}
   return true;
  });
  const rows=outside.filter(r=>{
   const pitch=(r.points.at(-1).x-r.points[0].x)/(r.points.length-1);
   const peers=outside.filter(q=>q!==r&&q.points.length===r.points.length&&
    q.points.every((p,i)=>Math.abs(p.x-r.points[i].x)<.22*pitch)&&
    Math.abs(q.points[0].y-r.points[0].y)>.35*pitch);
   const ordered=peers.some(q=>q.number&&r.number&&Math.abs(q.number-r.number)<=2&&
    (q.points[0].y-r.points[0].y)/(q.number-r.number)>0);
   const repeat=peers.some(a=>peers.some(b=>a!==b&&
    Math.abs(a.points[0].y+b.points[0].y-2*r.points[0].y)<.15*pitch));
   if(r.header||ordered||repeat||peers.some(q=>q.header))return true;
   if(r.number&&r.observed>=r.points.length-1){
    // Only suppress a stray number when a different, unambiguous printed
    // row owns it across three pages. Competing plausible blocks abstain.
    const votes=anchors.get(r.number)??[],owner=votes[0]?.r;
    if(peers.length||new Set(votes.map(v=>v.index)).size<3||
       !votes.every(v=>v.r.points.length===owner.points.length&&
        v.r.points.every((p,i)=>distance(p,owner.points[i])<=1.5))||
       distance(r.points[0],owner.points[0])<pitch)return true;
    stats.duplicateLabels++;return false;
   }
   if(r.observed===r.points.length)return true;
   stats.fragments++;return false;
  });
  return {...s,rows};
 });
}

export async function fullPageEvidence(native,page,samples,pdf,signal,diagnostics,defer=false){
 const stats={badTransform:0,searchLimit:0,ambiguousCrop:0,displacedCrop:0,unverifiedCrop:0,emptyCrop:0,
  cropConflict:0,peerIdentity:0,singlePeer:0,cropFailure:0,duplicateLabels:0,unmappedSeeds:0,reviewSeeds:0,rejectedSeeds:0,regional:0,regionalAccepted:0,missingMap:0,weakIdentity:0,insufficientPages:0,
  renderFailure:0,ringSites:0,geometryRejected:0,recovered:0,inferred:0,nrRows:0,fragments:0,retained:0};
 const recovered=new Map(),blocks=[],qualified=[];
 for(const [i,seed] of native.proposals.entries()){
  signal.throwIfAborted();
  const id='psa-nr-'+(i+1);
  const mapped=p=>pagePsaProposals({proposals:[p]},page)[0]?.block;
  let p=seed,b=mapped(p);
  const position=blocks.length;
  if(b)blocks.push(b);else stats.unmappedSeeds++;
  if(b&&seed.completeOutlines&&seed.decision==='accept')qualified.push(b);
  if(seed.decision==='review')stats.reviewSeeds++;
  if(seed.decision==='reject')stats.rejectedSeeds++;
  if(seed.completeOutlines||i>=8||seed.decision==='reject')continue;
  if(samples.length<3){stats.insufficientPages++;continue;}
  try{
   if(!b||p.decision!=='accept'){
    p=await retryIdentity(samples,async sample=>{
     signal.throwIfAborted();
     try{
      const candidate=await regional(seed,page,pdf,signal,stats,sample);
      return candidate&&mapped(candidate)?candidate:null;
     }catch(error){signal.throwIfAborted();stats.cropFailure++;return null;}
    },stats)??seed;
    b=mapped(p);
   }
   if(!b){stats.missingMap++;continue;}
   if(p.decision!=='accept'||!(p.evidence?.svm_margin>=0)||!(p.evidence.support>=32)){
    stats.weakIdentity++;continue;
   }
   const all=cells(b),votes=all.map(()=>0);
   for(const s of samples.slice(0,5)){
    const points=all.map(c=>applyAffine(s.matrix,c));
    const tile=await pdf.renderRegion(s.index,crop(points,3*all[0].radius,page),scale);
    signal.throwIfAborted();
    points.forEach((q,j)=>{if(ringWitness(tile,q,all[j].radius))votes[j]++;});
   }
   const seen=new Set(all.filter((_,j)=>votes[j]>=3));
   stats.ringSites+=seen.size;
   const grid=reconstructGrid(b,seen,stats);
   if(!grid){stats.geometryRejected++;continue;}
   grid.id=id;recovered.set(id,grid);stats.recovered++;stats.inferred+=42-seen.size;
   blocks[position]=grid;qualified.push(grid);
  }catch(error){signal.throwIfAborted();stats.renderFailure++;}
 }
 if(defer){
  diagnostics?.fullPage?.(stats);
  return {recovered,blocks,qualified};
 }
 const filtered=classifyRows(samples,blocks,stats);
 const aligned=separateStructures(filtered,qualified,stats);
 stats.retained=aligned.reduce((n,s)=>n+s.rows.length,0);
 diagnostics?.fullPage?.(stats);
 return {aligned,recovered,blocks};
}

// Portrait discovery only. Work in the original reference frame, before
// any question numbering, review decisions or ink measurements.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const count=(s,k)=>{s[k]=(s[k]??0)+1;};

// A second model is only available for fully witnessed grids. Predict
// each digit independently from its two vertical neighbours, extrapolating
// at the ends. Test lateral spacing and row straightness separately.
// This permits smooth scan curvature without accepting isolated row jumps.
export function localLattice(block,seen,stats){
 const slots=block.items[0].slots;
 if(!slots.every(s=>s.choices.every(c=>seen.has(c))))return false;
 const cols=slots.map(s=>s.choices.filter(c=>c.symbol!=='.'));
 const steps=cols.flatMap(col=>col.slice(1).map((p,i)=>p.y-col[i].y));
 const dy=median(steps);
 const dx=median(cols.slice(1).flatMap((col,j)=>col.map((p,i)=>p.x-cols[j][i].x)));
 if(!(dy>0&&dx>0))return false;
 let squared=0;
 for(const [j,col] of cols.entries()){
  for(const [i,p] of col.entries()){
   const a=col[i===0?1:i===9?8:i-1],b=col[i===0?2:i===9?7:i+1];
   const edge=i===0||i===9;
   const predicted=edge?{x:2*a.x-b.x,y:2*a.y-b.y}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   const err=dist(predicted,p)/(edge?2:1);
   if(err>Math.min(.145*dy,.48*p.radius)){count(stats,'rowJump');return false;}
   squared+=err*err;
   if(i&&(Math.abs(p.y-a.y-dy)>.16*dy||Math.abs(p.x-a.x)>.16*dy)){
    count(stats,'columnPitch');return false;
   }
   if(j){
    const left=cols[j-1][i];
    if(Math.abs(p.x-left.x-dx)>.15*dx||Math.abs(p.y-left.y)>.16*dy){
     count(stats,'rowPitch');return false;
    }
   }
  }
  if(j===1||j===2){
   const dot=slots[j].choices[0];
   if(Math.abs(dot.x-col[0].x)>.17*dx||Math.abs(col[0].y-dot.y-dy)>.32*dy){
    count(stats,'decimalOffset');return false;
   }
  }
 }
 if(Math.sqrt(squared/40)>.085*dy){count(stats,'localResidual');return false;}
 count(stats,'localFits');return true;
}

// Header-backed rows that recur on independent sheets and form consecutive
// runs establish the MC columns. Never assume a particular question count.
const compatible=(r,q)=>r.points.length===q.points.length&&r.points.every((p,i)=>dist(p,q.points[i])<=1.5);
const lane=(r,q)=>r.points.length===q.points.length&&r.points.every((p,i)=>Math.abs(p.x-q.points[i].x)<=2);
export function separateStructures(samples,qualified,stats){
 const grids=qualified.map(b=>b.items[0].slots.flatMap(s=>s.choices));
 const anchors=[];
 for(const s of samples)for(const r of s.rows){
  if(!r.header||!r.number||r.conflict||r.observed<r.points.length-1||
    qualified.some(b=>r.points.some(p=>inside(p,b.bounds))))continue;
  let a=anchors.find(a=>a.r.number===r.number&&compatible(a.r,r));
  if(!a){a={r,pages:new Set()};anchors.push(a);}
  a.pages.add(s.index);
 }
 const stable=anchors.filter(a=>a.pages.size>=3).map(a=>a.r);
 const runs=stable.filter(r=>stable.some(q=>lane(r,q)&&Math.abs(r.number-q.number)===1&&
  (r.points[0].y-q.points[0].y)*(r.number-q.number)>0));
 stats.headerClusters=stable.length;stats.sequenceRows=runs.length;
 return samples.map(s=>({...s,rows:s.rows.filter(r=>{
  if(r.conflict||r.observed<r.points.length-1)return true;
  const partial=qualified.some(b=>r.points.some(p=>inside(p,b.bounds))&&!r.points.every(p=>inside(p,b.bounds)));
  if(partial)count(stats,'partialCandidates');
  const anchored=r.header||runs.some(q=>lane(q,r));
  if(!anchored){
   // A window straddling two known structures must have every measured
   // circle uniquely owned. Preserve competing headers and unknown sites.
   if(partial){
    const measured=r.points.filter(p=>p.radius>0);
    const owned=measured.map(p=>[
     ...grids.flatMap(g=>g.filter(q=>dist(p,q)<=Math.min(2,q.radius*.6))),
     ...runs.flatMap(q=>q.points.filter(c=>c.radius>0&&dist(p,c)<=1.5))
    ]);
    if(measured.length>=3&&owned.every(a=>a.length===1)&&new Set(owned.flat()).size===measured.length&&
       grids.filter(g=>owned.some(([p])=>g.includes(p))).length+
       runs.filter(q=>owned.some(([p])=>q.points.includes(p))).length>=2){
     count(stats,'mixedWindows');return false;
    }
   }
   // Count only actual circles assigned to distinct sites on a single
   // digit row. Bounds intersection alone is never a reason to discard.
   for(const grid of grids){
    const matched=new Set();
    for(const p of r.points){
     if(!(p.radius>0))continue;
     const hits=grid.filter(c=>dist(p,c)<=Math.min(2,c.radius*.60));
     if(hits.length===1)matched.add(hits[0]);
    }
    if(matched.size>=2&&new Set([...matched].map(c=>c.symbol)).size===1){
     count(stats,'nrAliases');return false;
    }
   }
   // Suppress shifted windows on a confirmed MC line only when the
   // alternative contributes no independently observed circle.
   if(runs.some(q=>q.number===r.number&&!compatible(q,r)&&
     r.points.filter(p=>p.radius>0).every(p=>q.points.some(c=>dist(p,c)<=1.5)))){
    count(stats,'mcAliases');return false;
   }
  }
  if(partial)count(stats,'unresolvedOverlap');
  return true;
 })}));
}

// A missing header observation may inherit the physical column header
// only between two numbered, equally spaced rows on the same sheet.
// Require the same complete numbered row on three distinct sheets.
export function filterValidatedRows(samples,grids,diagnostics){
 const stats={duplicateLabels:0,nrRows:0,fragments:0,validatedGrids:grids.length,bracketed:0};
 const aligned=separateStructures(classifyRows(rebuildLanes(samples,grids,stats),grids,stats),grids,stats);
 const complete=r=>!r.conflict&&r.number&&r.observed===r.points.length;
 const result=aligned.map(s=>({...s,rows:s.rows.map(r=>{
  if(r.header||!complete(r)||grids.some(b=>r.points.some(p=>inside(p,b.bounds))))return r;
  const peers=s.rows.filter(q=>q!==r&&q.header&&complete(q)&&lane(r,q));
  const above=peers.filter(q=>q.number===r.number-1),below=peers.filter(q=>q.number===r.number+1);
  if(above.length!==1||below.length!==1)return r;
  const upper=above[0].points,lower=below[0].points;
  if(!r.points.every((p,i)=>p.y-upper[i].y>2*p.radius&&lower[i].y-p.y>2*p.radius&&
    Math.abs(p.y-(upper[i].y+lower[i].y)/2)<1.2))return r;
  const voters=new Set();
  for(const page of aligned){
   const hits=page.rows.filter(q=>complete(q)&&compatible(q,r));
   if(hits.length>1||hits.some(q=>q.number!==r.number))return r;
   if(hits.length)voters.add(page.index);
  }
  if(voters.size<3)return r;
  stats.bracketed++;return {...r,header:true};
 })}));
 stats.retained=result.reduce((n,s)=>n+s.rows.length,0);
 diagnostics?.fullPage?.(stats);
 diagnostics?.v54?.(stats);
 diagnostics?.v53?.(stats);
 return result;
}

// Recover gaps in a printed lane. The model proposes search windows only.
// Every replacement requires a unique measured circle in each column.
export function rebuildLanes(samples,grids,stats={},research=false){
 const anchors=[];
 const eligible=r=>!r.conflict&&Number.isSafeInteger(r.number)&&r.number>0&&r.number<=300&&
  r.observed>=r.points.length-1&&!grids.some(b=>r.points.some(p=>inside(p,b.bounds)));
 for(const s of samples)for(const r of s.rows){
  if(!eligible(r)||!r.header||!r.points.every(p=>p.radius>0))continue;
  let a=anchors.find(a=>a.r.number===r.number&&compatible(a.r,r));
  if(!a){a={r,votes:new Set()};anchors.push(a);}
  a.votes.add(s.index);
 }
 const stable=anchors.filter(a=>a.votes.size>=3).map(a=>a.r);
 const result=samples.map(s=>({...s,rows:[...s.rows]}));
 if(stable.length<3||stable.length>300)return result;
 const proposed=new Map();
 for(const a of stable)for(const b of stable){
  const gap=b.number-a.number;
  if(gap<2||gap>6||!lane(a,b))continue;
  if(research&&stable.some(c=>c.number>a.number&&c.number<b.number&&!lane(a,c)))continue;
  if(stable.some(c=>c.number>a.number&&c.number<b.number&&lane(a,c)))continue;
  if(!research&&gap===2&&!samples.some(s=>s.rows.some(r=>r.number===a.number+1&&lane(r,a)&&r.observed<r.points.length)))continue;
  const step=(b.points[0].y-a.points[0].y)/gap;
  if(step<2.2*a.points[0].radius||step>3*(a.points[1].x-a.points[0].x))continue;
  // A third printed row must independently predict this spacing.
  if(!stable.some(c=>lane(a,c)&&[a.number-1,b.number+1].includes(c.number)&&
    c.points.every((p,i)=>Math.abs(p.y-a.points[i].y-step*(c.number-a.number))<1.2)))continue;
  for(let n=a.number+1;n<b.number;n++){
   if(stable.some(r=>r.number===n))continue;
   const t=(n-a.number)/gap;
   const model={number:n,points:a.points.map((p,i)=>({x:p.x+t*(b.points[i].x-p.x),
    y:p.y+t*(b.points[i].y-p.y),radius:(p.radius+b.points[i].radius)/2}))};
   const prior=proposed.get(n);
   if(!proposed.has(n))proposed.set(n,model);
   else if(!prior||!compatible(prior,model))proposed.set(n,null);
  }
 }
 for(const [n,model] of proposed){
  if(!model||grids.some(b=>model.points.some(p=>inside(p,b.bounds))))continue;
  count(stats,'laneProposals');
  const changes=[];
  let conflict=false;
  for(const s of result){
   const matches=s.rows.filter(r=>compatible(r,model));
   if(matches.length>1||matches.some(r=>r.conflict||r.number&&r.number!==n)||
      s.rows.some(r=>r.header&&r.number===n&&!compatible(r,model))){conflict=true;break;}
   const r=matches[0];
   const inferred=!r||!r.number;
   if(inferred&&research){
    // Reject nearby shifted windows, competing identities and alternate
    // option counts. Require a complete, unique physical row on each voter.
    if(s.rows.some(q=>q!==r&&(q.number===n||q.points.some(p=>model.points.some(v=>dist(p,v)<1.5))))){
     conflict=true;break;
    }
    const pitch=model.points[1].x-model.points[0].x;
    const ends=[{...model.points[0],x:model.points[0].x-pitch},
     {...model.points.at(-1),x:model.points.at(-1).x+pitch}];
    if((s.rings??[]).some(q=>ends.some(p=>dist(q,p)<1.5))){conflict=true;break;}
   }else if(!r||!eligible(r)||r.number!==n)continue;
   const points=model.points.map((p,i)=>{
    const hits=(s.rings??[]).filter(q=>dist(q,p)<=1.5&&Math.abs(q.radius-p.radius)<=.3*p.radius);
    if(hits.length)return hits.length===1?hits[0]:null;
    if(inferred)return null;
    const q=r.points[i];
    return q.radius>0&&Math.abs(q.radius-p.radius)<=.3*p.radius?q:null;
   });
   if(points.every(Boolean))changes.push({s,r,points});
  }
  if(conflict||new Set(changes.map(c=>c.s.index)).size<3){count(stats,'laneBlocked');continue;}
  for(const {s,r,points} of changes){
   const row={...r,header:true,observed:points.length,points,number:n};
   if(!r||!r.number){row.structuralIdentity=true;count(stats,'inferredVotes');}
   if(r)s.rows[s.rows.indexOf(r)]=row;
   else s.rows.push(row);
  }
  count(stats,'laneRecovered');
 }
 return result;
}
