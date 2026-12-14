import {localLattice,separateStructures} from './scanner-structure-v51.js';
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

async function regional(seed,page,pdf,signal,stats,sample){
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

export async function fullPageEvidence(native,page,samples,pdf,signal,diagnostics){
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
 const filtered=classifyRows(samples,blocks,stats);
 const aligned=separateStructures(filtered,qualified,stats);
 stats.retained=aligned.reduce((n,s)=>n+s.rows.length,0);
 diagnostics?.fullPage?.(stats);
 return {aligned,recovered,blocks};
}
