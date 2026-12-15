import {readScannerSemantics} from './scanner-ocr.js';
import { pageTransform } from './markerless-registration.js';
import { requestCandidate, serializeImage } from './cp29/local.js';

import {openPdf} from './pdf-input.js';
import {regional,ringWitness,localLattice} from './scanner-full-page-v50.js';
import {pagePsaProposals,pageScale} from './psa-nr-discovery.js';
import {applyAffine} from './scanner-grid-fit.js';
import {inspectIndependentScannerKeyNR} from './scanner-key-independent.js';
import {nrDocumentLabel} from './document-semantics.js';
// Only structural label tokens are passed to the local worker.
export async function inspectScannerKeyGeometry(image,profile,signal,diagnostics,progress=()=>{},keyFile=null){
 signal?.throwIfAborted();
 const page=image.pdfPage,corners=image.pdfCorners;
 if(!page||!corners)return {status:'unresolved',reason:'key-native-page-missing'};
 const matrix=pageTransform(page,corners);
 if(!matrix)return {status:'unresolved',reason:'invalid-key-page-transform'};
 // Use the same local OCR backends as student discovery, without mixing
 // their metrics into the student report. Retain Tesseract's successful
 // NR labels; Tiny is an independent source for MC identity verification.
 const readers=await readScannerSemantics(image,{items:[],pending:[]},signal,progress);
 signal?.throwIfAborted();
 const t=readers.find(r=>r.name==='Tesseract'),tiny=readers.find(r=>r.name==='Tiny OCR');
 const tokens=t?.tokens?.some(v=>/^nr:/.test(v.key))?t.tokens:tiny?.tokens??[];
 diagnostics?.keyOcr({status:t?.status,tokens:t?.tokens?.length,nrLabels:t?.tokens?.filter(v=>/^nr:/.test(v.key)).length,readers:readers.map(r=>({name:r.name,status:r.status,ms:r.ms,tokens:r.tokens.length,nrLabels:r.tokens.filter(v=>/^nr:/.test(v.key)).length,numbers:r.tokens.filter(v=>/^number:/.test(v.key)).length}))});
 const regionalKey=!!keyFile&&page.height>page.width&&profile.page.height>profile.page.width;
 const result=await requestCandidate('inspect-scanner-key-geometry',{profile,regionalKey,image:serializeImage(image),corners,tokens,readers:readers.map(r=>({name:r.name,status:r.status,tokens:r.tokens}))},signal);

 const {nativeNr,mc}=result,stats={secondaryLabels:mc.stats?.secondaryLabels??0,manualIdentity:mc.stats?.manualIdentity??0};
 delete result.nativeNr;
 const pose=mc.keyPose;delete mc.keyPose;
 if(regionalKey&&nativeNr&&pose){
  let pdf;
  try{
   progress('Checking numerical grids directly on the answer key…');
   pdf=await openPdf(keyFile,signal);
   const recovered=await recoverRegionalKey(nativeNr,profile,page,tokens,pose,pdf,signal,stats,regional,verified=>{result.researchNr=verified;});
   if(recovered?.status==='review')result.nr=recovered;
  }catch(error){signal.throwIfAborted();stats.keyRegionError=1;}
  finally{await pdf?.close();}
 }
 if(result.nr?.status==='review')delete result.researchNr;
 diagnostics?.v59?.(stats);
 diagnostics?.v58?.(stats);
 diagnostics?.v54?.(stats);
 diagnostics?.v53?.(stats);
 return result;
}

// A projected student grid is a search region only. Require every printed
// key label and every key ring. Never synthesize a missing key site.
const sites=b=>b.items[0].slots.flatMap(s=>s.choices);
const identity=[1,0,0,0,1,0,0,0,1];
export async function recoverRegionalKey(native,profile,page,tokens,pose,pdf,signal,stats,search=regional,onExpected=()=>{}){
 const expected=profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items);
 const stop=k=>{stats[k]=1;return null;};
 if(!expected.length||expected.length>8||native.proposals.length>16)return stop('keyBudget');
 const retained=[],unresolved=[];
 const map=p=>pagePsaProposals({proposals:[p]},page)[0];
 for(const p of native.proposals){
  const entry=map(p);
  if(!entry)continue;
  if(entry.block&&p.completeOutlines&&entry.usable)retained.push(p);
  else unresolved.push(p);
 }
 const label=p=>nrDocumentLabel(tokens,map(p).block.bounds);
 const counters={regional:0,regionalAccepted:0,searchLimit:0,ambiguousCrop:0,displacedCrop:0,unverifiedCrop:0,emptyCrop:0};
 for(const item of expected){
  const number=Number(item.id.slice(2));
  const matches=retained.filter(p=>label(p)===number);
  if(matches.length>1)stats.keyDuplicate=1;
  if(matches.length)continue;
  const point=c=>{const q=applyAffine(pose,c);return [q.x*pageScale,q.y*pageScale];};
  const centers=Array.from({length:40},(_,i)=>point(item.slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4)))));
  const seeds=[{centers},...unresolved.filter(p=>map(p)?.block&&label(p)===number)];
  let found=false;
  for(const seed of seeds.slice(0,3)){
   signal.throwIfAborted();
   stats.keyCrops=(stats.keyCrops??0)+1;
   const p=await search(seed,page,pdf,signal,counters,{index:1,matrix:identity});
   if(!p||p.decision!=='accept'||!(p.evidence?.svm_margin>=0)||!(p.evidence.support>=32))continue;
   const b=map(p)?.block;
   if(!b||label(p)!==number)continue;
   const margin=6,x=Math.max(0,b.bounds.x-margin),y=Math.max(0,b.bounds.y-margin);
   const tile=await pdf.renderRegion(1,{x,y,width:Math.min(page.width-x,b.bounds.width+2*margin),height:Math.min(page.height-y,b.bounds.height+2*margin)},4);
   if(!sites(b).every(q=>ringWitness(tile,q,q.radius))){stats.keyRingFailure=1;continue;}
   retained.push({...p,completeOutlines:true});
   stats.keyRegionalGrids=(stats.keyRegionalGrids??0)+1;
   found=true;break;
  }
  if(!found)stats.keyCropUnconfirmed=1;
 }
 if(stats.keyDuplicate||stats.keyCropUnconfirmed)return null;
 const inspect=source=>inspectIndependentScannerKeyNR({status:'ok',proposals:retained},source,page,tokens);
 let check=inspect(profile);
 const measured=r=>r.status==='review'&&r.blocks.every(b=>sites(b).every(c=>c.provenance==='measured'));
 if(!measured(check)){
  const reason=check.status==='review'?'inferred-site':check.reason;
  stats[reason]=1;
  if(!['inferred-site','fit-failed','held-out-contradiction'].includes(reason))return stop('keyFitRejected');
  // Isolate distortion in the student template by fitting a regular
  // unit lattice to the actual key. Never substitute projected sites.
  const canonical={components:profile.components.filter(b=>b.kind==='nr').map(b=>({...b,
   items:b.items.map(i=>({...i,slots:i.slots.map((s,j)=>({...s,choices:s.choices.map(c=>({...c,
    x:20+j*12,y:20+(c.symbol==='.'?0:1+Number(c.symbol))*12}))}))}))}))};
  let alternative=inspect(canonical);
  if(!measured(alternative)){
   stats.canonicalReason=alternative.status==='review'?'inferred-site':alternative.reason;
   const seed=alternative.status==='review'?alternative:check;
   if(seed.status==='review'){
    const repaired=await repairInferred(seed,retained,label,pdf,page,stats,signal);
    if(repaired){
     const refit=inspectIndependentScannerKeyNR({status:'ok',proposals:repaired},canonical,page,tokens);
     if(measured(refit)){retained.splice(0,retained.length,...repaired);alternative=refit;stats.refitAccepted=1;}
     else stats.refitRejected=1;
    }
   }
  }
  if(!measured(alternative)){stats.canonicalFailed=1;return stop('keyFitRejected');}
  for(const p of retained){
   signal.throwIfAborted();
   const b=map(p).block,all=sites(b);
   if(!localLattice(b,new Set(all),stats))return stop('keyFitRejected');
   const x=Math.max(0,b.bounds.x-6),y=Math.max(0,b.bounds.y-6);
   const tile=await pdf.renderRegion(1,{x,y,width:Math.min(page.width-x,b.bounds.width+12),
    height:Math.min(page.height-y,b.bounds.height+12)},4);
   if(!all.every(c=>ringWitness(tile,c,c.radius)))return stop('keyRingFailure');
  }
  stats.canonicalWitnessed=retained.length;
  check=alternative;
 }
 stats.keyExpectedVerified=check.blocks.length;
 onExpected(check);
 // Invalid slot mappings sometimes carry raw digit centres instead of a
 // fallback frame. These can prove coincidence only, never supply new sites.
 const validPair=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&
  v[0]>=0&&v[1]>=0&&v[0]<=page.width*pageScale&&v[1]<=page.height*pageScale;
 for(const p of unresolved){
  const entry=map(p),b=entry.block;
  const digits=p.centers??p.frameCenters,decimals=p.decimals??[];
  if(!Array.isArray(digits)||digits.length!==40||!Array.from(digits).every(validPair)||
     !Array.isArray(decimals)||![0,2].includes(decimals.length)||!Array.from(decimals).every(validPair))
   return stop('keyUnlocalized');
  const hits=retained.filter(q=>{
   const tol=Math.min(...q.rasterShape)*.75;
   const matches=(points,targets)=>points.every(([x,y],i)=>Math.hypot(x-targets[i][0],y-targets[i][1])<=tol);
   return matches(digits,q.centers)&&matches(decimals,q.decimals);
  });
  if(hits.length!==1)return stop('keyExtraGrid');
  const target=label(hits[0]);
  const region=b?.bounds??(p.centers?entry.invalidBounds:map(hits[0]).block.bounds);
  if(tokens.some(t=>{const id=nrDocumentLabel([t],region);return id!=null&&id!==target;}))
   return stop('keyExtraGrid');
  if(!b&&p.centers)stats.keyRawDuplicate=(stats.keyRawDuplicate??0)+1;
  stats.keyRedundant=(stats.keyRedundant??0)+1;
 }
 stats.keyValidated=check.blocks.length;
 return check;
}

// Local circumference search only. Do not choose by center darkness.
export function recenterRing(tile,p){
 const r=p.radius;
 const at=(x,y)=>{
  const a=Math.floor(4*(x-tile.x)),b=Math.floor(4*(y-tile.y));
  if(a<0||a>=tile.width||b<0||b>=tile.height)return NaN;
  const i=(b*tile.width+a)*4,d=tile.data;
  return (d[i]+2*d[i+1]+d[i+2])/4;
 };
 const options=[];
 for(let u=-5;u<=5;u++)for(let v=-5;v<=5;v++){
  const q={...p,x:p.x+u/4,y:p.y+v/4};
  let hits=0,score=0;
  for(let i=0;i<32;i++){
   const t=i*Math.PI/16;
   const read=f=>at(q.x+Math.cos(t)*f*r,q.y+Math.sin(t)*f*r);
   const paper=read(1.35),contrast=paper-Math.min(read(.93),read(1),read(1.07));
   if(paper>155&&contrast>35){hits++;score+=contrast;}
  }
  if(hits>=25)options.push({q,score});
 }
 options.sort((a,b)=>b.score-a.score);
 const best=options[0];
 if(!best||options.some(o=>o.score>=best.score*.92&&Math.hypot(o.q.x-best.q.x,o.q.y-best.q.y)>.85))return null;
 return best.q;
}
async function repairInferred(check,retained,label,pdf,page,stats,signal){
 const next=[];
 for(const original of retained){
  const p={...original,centers:original.centers.slice(),decimals:original.decimals.slice()};
  const block=check.blocks.find(b=>b.items[0].id==='NR'+label(original));
  if(!block)return null;
  for(const [j,s] of block.items[0].slots.entries())for(const c of s.choices){
   if(c.provenance==='measured')continue;
   signal.throwIfAborted();
   stats.searched=(stats.searched??0)+1;
   if(stats.searched>8)return null;
   const x=Math.max(0,c.x-12),y=Math.max(0,c.y-12);
   const tile=await pdf.renderRegion(1,{x,y,width:Math.min(page.width-x,24),height:Math.min(page.height-y,24)},4);
   const q=recenterRing(tile,c);
   if(!q){stats.ambiguousRing=1;return null;}
   const pair=[q.x*pageScale,q.y*pageScale];
   if(c.symbol==='.')p.decimals[j-1]=pair;else p.centers[4*Number(c.symbol)+j]=pair;
   stats.recentered=(stats.recentered??0)+1;
  }
  next.push(p);
 }
 return next;
}
