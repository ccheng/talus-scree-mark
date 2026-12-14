// Browser-local R8 review pipeline. The baseline and locks are immutable.
import {rectifiedRegion,pageScale} from '../psa-nr-discovery.js';
import {outlines,glyphs,loadBank} from '../psa-mc/raster.js';
import {ellipseCandidates} from '../psa-nr/pixels.js';
import {observeBubble} from '../cp29/observations.js';
import {toGrayImage,grayAt} from '../omr-image.js';
import {project} from '../projective.js';
import {browserAsset,verifiedAsset,json} from '../cp29/assets.js';
import {proposeNrReview} from '../cp29/nr-convergence.js';
import {searchCountDiscrepancy} from './count-recovery.js';
import {featurePool,selectPool,candidateConflict} from './arbitration.js';
import {classifyRing} from './whole-ring.js';
import {representation,lockedAlternatives,locked,mappingContract,associate} from './association.js';
import {known,frameComplete,block,boundsOf,overlap,conflict,covers,refitKnown,recoverMissingMC,recoverMissingNR,frameRetry,translatedNR} from './reconstruct.js';
import {recoverMCStrict,recoverNR,retryFrame,recoverMC,recoverNRConvention} from './targeted.js';
import {validateAlbertaMapping} from '../alberta-nr-grid.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
let cached;
export function loadR8Models(load=browserAsset){
 const fetch=async()=>{
  const asset=(p,h,gitBlob=false)=>verifiedAsset(load,p,h,gitBlob);
  const bank=loadBank(json(await asset('psa-mc/glyph-bank.json','82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4')),await asset('psa-mc/glyph-bank.f32','7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'));
  const group=json(await asset('r8/group-stable.json','76c0ed355fd0d07fb1d7454ea27e851821f387ae',true)),whole=json(await asset('r8/whole-ring.json','771bf487a946fb30b127335bc453e3e4930b5b8c',true));
  if(group.version!==2||group.protocol!=='r8-numerical-conditioning-v1'||group.run!==47543548318||group.affine[1].w.length!==113||group.affine[2].w.length!==113||group.affine[2].w.some(w=>!Number.isFinite(w)||Math.abs(w)>=1e6)||group.removedNRFeatures.some(i=>group.affine[2].w[i]!==0))throw Error('R8 group model schema');
  return {bank,group,whole};
 };
 return load===browserAsset?(cached??=fetch().catch(e=>{cached=null;throw e;})):fetch();
}
export function extractObservations(image,matrix,page,bank,whole){
 const gray=toGrayImage(image),{pixels,width,height}=rectifiedRegion(image,matrix,{x:0,y:0,width:page.width,height:page.height},pageScale);
 const mc=outlines(pixels,width,height),nr=ellipseCandidates(pixels,width,height,false,Math.min(width,height)),gs=glyphs(pixels,width,height,bank);
 const glyphObservations=gs.map(g=>[g[0]/pageScale,g[1]/pageScale,g[2]/pageScale,g[3]/pageScale,g[6],g[7],g[8]]),tokens=[],wholeRing=[];
 for(const [source,list] of [['mc-outline',mc.map(([x,y,r])=>[x,y,r,r])],['nr-ellipse',nr]])for(const [px,py,rx,ry] of list){
  const x=px/pageScale,y=py/pageScale,r=(rx+ry)/(2*pageScale);
  if(r<.9||r>8.5||Math.min(rx,ry)/Math.max(rx,ry)<.65||x-r<0||y-r<0||x+r>page.width||y+r>page.height||tokens.some(q=>dist(q,{x,y})<.35*Math.min(q.radius,r)))continue;
  if(tokens.length>=5000)throw Error('R8 physical outline limit; narrow the region or use the existing discovery');
  const o=observeBubble(gray,matrix,{x,y,radius:r,symbol:''}),g=gs.filter(v=>Math.hypot(v[0]-px,v[1]-py)<.75*r*pageScale).sort((a,b)=>Math.hypot(a[0]-px,a[1]-py)-Math.hypot(b[0]-px,b[1]-py))[0],label=g?.[6]??null,confidence=clamp((g?.[8]??0)/.5),digit=label===null?.5:/^[0-9]$/.test(label)?.5+.5*confidence:.5-.5*confidence,symbol=label===null?.5:/^[0-9]$/.test(label)?Number(label)/10:'ABCDE'.includes(label)?'ABCDE'.indexOf(label)/10:.5;
  tokens.push({x,y,radius:r,source,features:[x/page.width,y/page.width,r/page.width,clamp((o.quality?.outlineSupport??0)*Math.min(1,(o.quality?.contrast??0)/45)),digit,symbol,clamp(o.research?.rawScore??0)],glyph:label,outlineUsable:!!o.quality?.usable});
  const side=2.75*r,scale=31.999999/side,patch=new Uint8Array(1024);
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){
   const q=project(matrix,x-side/2+i/scale,y-side/2+j/scale),v=q?grayAt(gray,q.x,q.y):NaN;patch[j*32+i]=Number.isFinite(v)?Math.round(v):255;
  }
  const z=classifyRing(patch,whole);wholeRing.push({x,y,radius:r,raw:z.raw,label:z.label,margin:z.margin});
 }
 return {tokens,glyphObservations,wholeRing,raster:{pixels,width,height,scale:pageScale},gray,matrix};
}
export function flattenGroups(components,frames={},origin='native'){
 return components.flatMap(b=>b.items.map(i=>{const c=i.choices??i.slots.flatMap(s=>s.choices);
  return {id:i.id,blockId:b.id,kind:i.kind==='mc'?1:2,points:c.map(c=>[c.x,c.y,c.radius]),bounds:i.bounds,symbols:c.map(c=>c.symbol),slotIds:i.slots?.map(s=>s.id)??[],slotCounts:i.slots?.map(s=>s.choices.length)??[],frames:i.slots?.map(s=>frames[s.id]??null)??[],origin};
 }));
}
const same=(a,b)=>a.points.length===b.points.length&&a.symbols?.join('')===b.symbols?.join('')&&a.points.every((q,i)=>Math.hypot(q[0]-b.points[i][0],q[1]-b.points[i][1])<.01&&Math.abs(q[2]-b.points[i][2])<.01);
function compact(g){return {id:g.id,kind:g.kind,points:g.points,bounds:g.bounds??boundsOf(g.points,.25),symbols:g.symbols??[],slotIds:g.slotIds??[],slotCounts:g.slotCounts??[],frames:g.frames??[],origin:g.origin};}
export async function discoverR8({image,matrix,page,result,semanticLocks=[],exclusions=[],expected,engine,models,scope,onEvidence}){
 if(page.width!==612||page.height!==792||page.orientation!=='portrait')return {status:'unavailable',reason:'Letter portrait required',alternatives:[],automaticAcceptance:false};
 const before=JSON.stringify([result,semanticLocks,exclusions]),model=models??await loadR8Models(),p=extractObservations(image,matrix,page,model.bank,model.whole),native=flattenGroups(result.components);
 const gray=p.gray,sample=(x,y)=>{const q=project(matrix,x,y);return q?grayAt(gray,q.x,q.y):NaN;};
 const protectedBounds=[...exclusions],originalLocks=semanticLocks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds),locks=[...originalLocks];
 const r4=!scope&&expected&&['mc','nr'].every(k=>Number.isInteger(expected[k])&&expected[k]>=0)?searchCountDiscrepancy({image,matrix,page,result,locks:semanticLocks,expected,engine,exclusions}):{proposals:[],newLocks:[],blockedRegions:[],diagnostics:[]};
 locks.push(...(r4.blockedRegions??[]));
 const r4Groups=r4.proposals.flatMap(r=>flattenGroups([r.block],{},'r4'));
 const eligible=g=>!(scope==='mc-only'&&g.kind===2)&&!protectedBounds.some(b=>overlap(b,boundsOf(g.points)));
 const candidates=featurePool({nativeGroups:native.filter(eligible),r4Groups:r4Groups.filter(eligible),tokens:p.tokens,glyphObservations:p.glyphObservations,raster:p.raster}).filter(eligible);
 const chosen=selectPool(candidates,model.group);
 if(!chosen.optimal)return {status:'unavailable',reason:chosen.reason,alternatives:[],newLocks:r4.newLocks,blockedRegions:r4.blockedRegions,automaticAcceptance:false};
 const selected=chosen.selected.map(compact),pool=[...native,...r4Groups].filter(eligible),associated=representation(selected,pool,p.tokens,locks),groups=associated.groups.map(compact),audit=[],newBlocked=[];
 for(const [i,old] of groups.entries()){
  if(locked(old,locks))continue;
  const others=groups.filter((_,j)=>j!==i),id=old.id??'r8-'+i;
  let z;
  if(known(old)){if(old.kind===2&&!frameComplete(old))z=retryFrame(old,gray,matrix,locks,others,id,model.bank);}
  else if(old.kind===1)z=recoverMCStrict(old,image,gray,matrix,p.glyphObservations,locks,p.wholeRing,others);
  else z=recoverNR(old,image,gray,matrix,locks,others,id,engine,model.bank);
  if(z?.blockedCrop){locks.push(z.blockedCrop);newBlocked.push(z.blockedCrop);}
  if(z?.candidate&&eligible(z.candidate)&&!locked(z.candidate,locks)&&!others.some(o=>conflict(z.candidate,o))&&covers(old.points,z.candidate.points))groups[i]=z.candidate;
  audit.push({index:i,stage:'R8g',reason:z?.reason??(z?.candidate?'proposed':'unchanged')});
 }
 for(const [i,g] of groups.entries())if(newBlocked.some(b=>overlap(b,boundsOf(g.points))||g.frames?.some(f=>f&&overlap(b,f))))groups[i]=compact(associated.groups[i]);
 for(const [i,old] of groups.entries()){
  if(known(old)||locked(old,locks))continue;
  const others=groups.filter((_,j)=>j!==i),id=old.id??'r8-'+i,z=old.kind===1?recoverMC(old,image,gray,matrix,p.glyphObservations,locks,p.wholeRing,others,'geometry'):recoverNRConvention(old,image,gray,matrix,p.glyphObservations,p.wholeRing,locks,others,id,model.bank,'geometry');
  if(z?.candidate&&eligible(z.candidate)&&!locked(z.candidate,locks)&&!others.some(o=>conflict(z.candidate,o))&&covers(old.points,z.candidate.points))groups[i]=z.candidate;
  audit.push({index:i,stage:'R8k',reason:z?.reason??(z?.candidate?'proposed':'unchanged')});
 }
 for(const [i,old] of groups.entries()){
  if(locked(old,locks))continue;
  const others=groups.filter((_,j)=>j!==i);
  const z=known(old)?refitKnown(old,sample,gray,matrix,others,locks):old.kind===1?recoverMissingMC(old,p,sample,gray,others,locks):recoverMissingNR(old,p,sample,gray,others,locks);
  let next=z.candidate??old;
  if(!eligible(next))next=old;
  const frame=frameRetry(next,gray,matrix,others,locks);
  groups[i]=frame.candidate??next;
  audit.push({index:i,stage:'R8l',reason:z.reason??'proposed',frame:frame.reason});
 }
 const shadows=lockedAlternatives(selected,groups,pool,locks),alternatives=[],reviewGroups=groups.slice();
 for(const [i,g] of groups.entries()){
  const others=groups.filter((_,j)=>j!==i),isLocked=locked(g,locks);
  let next=g,source='r8-selection',weak=null;
  if(!known(g)&&g.kind===2){
   const local=locks.filter(l=>overlap(l,boundsOf(g.points))),otherLocks=locks.filter(l=>!local.includes(l));
   const z=shadows[i]?{candidate:shadows[i],reason:'unique-native-alternative'}:translatedNR(g,p,sample,gray,others,otherLocks);
   weak=z.trials??null;
   if(z.candidate){next=z.candidate;source='r8m-shadow';}
   audit.push({index:i,stage:'R8m',reason:z.reason,trialCounts:weak?.map(t=>[t.offset,t.measured])??[]});
   if(known(next)){
    const strict=frameRetry(next,gray,matrix,others,locks),shadow=strict.candidate?strict:frameRetry(next,gray,matrix,others,otherLocks);
    next=shadow.candidate??next;
   }
  }
  if(!known(next)||!eligible(next)||others.some(o=>conflict(next,o))||next.kind===1&&locked(next,locks))continue;
  if(next.kind===2){try{const b=block(next,next.id??'review');validateAlbertaMapping(b.items[0].slots,b.bounds);}catch{continue;}}
  reviewGroups[i]=next;
  const nativeMatches=native.filter(b=>associate(next,b,false)),equivalent=nativeMatches.length===1&&same(next,nativeMatches[0]);
  if(equivalent&&(!frameComplete(next)||frameComplete(nativeMatches[0])))continue;
  const conflicts=native.filter(b=>candidateConflict(next,b));
  const physicalBounds=boundsOf(next.points,.25);
  if(protectedBounds.some(b=>overlap(b,physicalBounds)))continue;
  alternatives.push({id:'r8-'+i,kind:next.kind===1?'mc':'nr',mapping:compact(next),bounds:physicalBounds,original:compact(g),source,locked:isLocked||locked(next,locks),competing:conflicts.map(b=>({id:b.id,blockId:b.blockId,kind:b.kind,points:b.points})),teacherSelectionRequired:true,automaticAcceptance:false});
 }
 // A candidate whose alternatives conflict with one another must remain
 // unresolved; never promote one by loop order.
 const safe=alternatives.filter(a=>!alternatives.some(b=>b!==a&&candidateConflict(a.mapping,b.mapping)));
 const ringHits=(points,f)=>points.some(([x,y,r])=>Math.hypot(x-Math.max(f.x,Math.min(x,f.x+f.width)),y-Math.max(f.y,Math.min(y,f.y+f.height)))<=r);
 const unsafeFrames=new Set();
 for(const a of safe){
  for(const f of a.mapping.frames??[]){
   if(!f)continue;
   if(safe.some(b=>b!==a&&(ringHits(b.mapping.points,f)||b.mapping.frames?.some(q=>q&&overlap(f,q)))))unsafeFrames.add(a.id);
   if(protectedBounds.some(q=>overlap(f,q)))unsafeFrames.add(a.id);
  }
 }
 // Mutually competing shadow geometry cannot participate in the diagnostic
 // review set either. Revert both, without changing the original proposals.
 for(let i=0;i<reviewGroups.length;i++){
  const g=reviewGroups[i];
  if(g!==groups[i]&&reviewGroups.some((h,j)=>j!==i&&candidateConflict(g,h)))reviewGroups[i]=groups[i];
 }
 for(const a of safe)if(unsafeFrames.has(a.id)){
  a.mapping={...a.mapping,frames:[]};
  const i=Number(a.id.slice(3));reviewGroups[i]={...reviewGroups[i],frames:[]};
 }
 if(JSON.stringify([result,semanticLocks,exclusions])!==before)throw Error('R8 mutated original proposals');
 // The optional test observer is a direct-call-only evidence boundary; the
 // worker never accepts a callable input or retains photographs.
 if(typeof onEvidence==='function')onEvidence({native:native.map(compact),selected,associated:associated.groups.map(compact),reconstructed:groups.map(compact),reviewGroups:reviewGroups.map(compact),locks:structuredClone(locks),alternatives:safe});
 return {status:'review',alternatives:safe,newLocks:r4.newLocks??[],blockedRegions:[...(r4.blockedRegions??[]),...newBlocked],audit,counts:{native:native.length,pool:candidates.length,selected:selected.length,alternatives:safe.length,excludedCompeting:alternatives.length-safe.length},automaticAcceptance:false,originalPreserved:true};
}
