import {inspectPrint} from './print-v57.js';
import {engineRaster} from '../scanner-page.js';
import {frameObservability} from '../scanner-observability-v24.js';
// Browser-native port of frozen CP28. Candidate, not selected for grading.
import * as E from './geometry.js';
import {smallMcAnchors,smallMcEvidence} from './small-mc.js';
import {pageTransform,proposePageCorners} from '../markerless-registration.js';
import {project} from '../projective.js';
import {toGrayImage,grayAt} from '../omr-image.js';
import {structuralProposal} from '../psa-nr/structural-recovery.js';
import {observeBubble,measureNumericalBlankInk} from './observations.js';
import {observe as causalObserve,fitSheet as causalFit,withBlankControl} from './causal.js';
import {evidence as nrEvidence,fitPrior as nrFitPrior,decode as nrDecode,decision as nrDecision} from './structured-nr.js';
import {loadSymbolic,enrollSymbolic,inspectSymbolic,handPolicy,raster,summarizeHandPose} from './symbolic.js';
import {loadBank,discoverNative as nativeMC} from '../psa-mc/raster.js';
import {loadSVM} from '../psa-nr/svm.js';
import {discoverPageNumerical} from '../psa-nr/verifier.js';
import {rectifiedRegion,pageScale} from '../psa-nr-discovery.js';
import {browserAsset,verifiedAsset,json} from './assets.js';
export const pin='6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913',enginePin='1cb98649710a15045bab9fbaa6d82ca85bea131c';
// Hold out entire physical rows; discovered centers need not share exact y.
// Preserve each measured site. Reject geometrically incoherent mappings.
export function registrationRows(block,S=2.5){
 const bubble=c=>({x:c.x*S,y:c.y*S,r:c.radius*S});
 const raw=block.kind==='mc'
   ?block.items.map(i=>i.choices.map(bubble))
   :[...new Set(block.items.flatMap(i=>i.slots.flatMap(s=>s.choices.map(c=>c.symbol))))].map(symbol=>
     block.items.flatMap(i=>i.slots.flatMap(s=>s.choices.filter(c=>c.symbol===symbol).map(bubble))));
 if(raw.some(r=>!r.length))return null;
 const level=r=>r.every(c=>c.y===r[0].y)?r[0].y:r.reduce((sum,c)=>sum+c.y,0)/r.length;
 const rows=raw.sort((a,b)=>level(a)-level(b)),levels=rows.map(level);
 const bounds=rows.map(r=>({min:Math.min(...r.map(c=>c.y)),max:Math.max(...r.map(c=>c.y)),radius:Math.min(...r.map(c=>c.r))}));
 if(bounds.some((b,i)=>b.max-b.min>b.radius||i>0&&b.min<=bounds[i-1].max))return null;
 return {rows,levels};
}
const printTileHeight = 48;

// Differences outside the response band can be reviewed by the teacher when
// every response outline and the surrounding print agree with the blank.
export function canReviewKeyPrint(identity, expected, alternate, components, scale) {
  if (identity.reason !== 'printed-content' || expected.missing ||
      (alternate.total >= 6 && alternate.loss <= expected.loss + .035)) return false;
  const top = Math.min(...components.map(({ bounds }) => bounds.y)) * scale;
  const bottom = Math.max(...components.map(({ bounds }) => bounds.y + bounds.height)) * scale;
  const nearby = expected.rows.filter(({ y }) => y + printTileHeight / 2 >= top && y - printTileHeight / 2 <= bottom);
  return nearby.length >= 6 && new Set(nearby.map(({ band }) => band)).size >= 2 &&
    nearby.every(({ state }) => state === 'matched');
}

export function matchesScannerKeyPagePrint(evidence) {
 return evidence.rows.length>=6&&new Set(evidence.rows.map(row=>row.band)).size>=2&&
  evidence.rows.every(row=>row.state==='matched');
}

// A key can have a different print scale or crop. Keep the normal print
// contradiction check for every tile that falls inside the key capture.
export function canReadCroppedScannerKey(identity, evidence, tiles, matrix, image, scale) {
 if(identity.reason!=='missing-print')return false;
 const matched=evidence.rows.filter(row=>row.state==='matched');
 if(matched.length<6||new Set(matched.map(row=>row.band)).size<2)return false;
 return evidence.rows.every((row,i)=>{
  if(row.state==='matched')return true;
  if(row.state!=='missing')return false;
  const {x,y,w,h}=tiles[i];
  const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([dx,dy])=>
   project(matrix,(x+dx*w/2)/scale,(y+dy*h/2)/scale));
  return corners.every(Boolean)&&(
   corners.every(point=>point.x<0)||corners.every(point=>point.y<0)||
   corners.every(point=>point.x>=image.width)||corners.every(point=>point.y>=image.height));
 });
}

// Test a single suspect tile against a translation estimated exclusively
// from independent neighbouring print. Hold out every third neighbour.
// Extra or missing ink is diagnostic only and cannot authorize a read.
export function localPrintCheck(rows,tiles,photo){
 const bad=rows.filter(r=>r.state==='contradicted');
 if(bad.length!==1)return {stats:{distributedPrint:Number(new Set(bad.map(r=>r.band)).size>1)}};
 const target=bad[0],index=rows.indexOf(target),tile=tiles[index];
 const near=rows.filter(r=>r.state==='matched'&&r.ncc>=.83&&
   (Math.abs(r.x-target.x)>=tile.w||Math.abs(r.y-target.y)>=tile.h))
   .sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)).slice(0,18);
 const train=near.filter((_,i)=>i%3!==0),held=near.filter((_,i)=>i%3===0);
 if(near.length<9||new Set(train.map(r=>r.band)).size<2||
   Math.max(...train.map(r=>r.x))-Math.min(...train.map(r=>r.x))<photo.width*.12||
   Math.hypot(near[0].x-target.x,near[0].y-target.y)>tile.w*4)return {stats:{localSparse:1}};
 const dx=meanOffset('dx'),dy=meanOffset('dy');
 function meanOffset(k){return train.reduce((n,r)=>n+r[k],0)/train.length;}
 if(!near.every(r=>Math.hypot(r.dx-dx,r.dy-dy)<=1.5))return {stats:{localDrift:1}};
 const stats={localHeld:held.length,localSupported:1};
 const samples=[];
 for(let j=-tile.h/2;j<tile.h/2;j+=3)for(let i=-tile.w/2;i<tile.w/2;i+=3)
  samples.push(E.sample(photo,tile.x+i+dx,tile.y+j+dy));
 const ncc=E.ncc(tile.samples,samples),ink=samples.filter(v=>v<.65).length/samples.length;
 const common=samples.filter((v,i)=>v<.65&&tile.samples[i]<.65).length/samples.length;
 if(ncc>=.72&&ink>=tile.ink*.3){
  stats.localMatched=1;
  return {stats,index,match:{...target,dx,dy,ncc,ink,state:'matched'}};
 }
 if(common>=tile.ink*.8&&ink>=tile.ink*1.25)stats.extraInk=1;
 else if(common>=ink*.8&&ink<=tile.ink*.75)stats.lostInk=1;
 else stats.changedPrint=1;
 return {stats};
}

export async function createBrowserEngine({load=browserAsset,orientation='portrait',page:nativePage=null}={}){
 const api=await loadSymbolic(load);
 const landscape=orientation==='landscape';
 const page=nativePage??{width:landscape?792:612,height:landscape?612:792,units:'pt',origin:'top-left',orientation};
 const S=2.5,{width:W,height:H}=engineRaster(page,S);
function rectify(photo,m,g=toGrayImage(photo)){const pixels=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=project(m,x/S,y/S),v=q?grayAt(g,q.x,q.y):NaN;pixels[y*W+x]=Number.isFinite(v)?v/255:1;}return {width:W,height:H,pixels};}
const id=(b,i)=>b.id+':'+i;
function groups(components){return components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?[{id:i.id,choices:i.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S}))}]:i.slots.map(s=>({id:s.id,choices:s.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S}))}))));}
const rms=a=>a.length?Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length):null;
function solve(A,b){const a=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<a.length;i++){let p=i;for(let j=i+1;j<a.length;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;[a[i],a[p]]=[a[p],a[i]];let d=a[i][i];if(Math.abs(d)<1e-10)return null;for(let k=i;k<=a.length;k++)a[i][k]/=d;for(let j=0;j<a.length;j++)if(j!==i){const v=a[j][i];for(let k=i;k<=a.length;k++)a[j][k]-=v*a[i][k];}}return a.map(r=>r.at(-1));}
function fit(sites,degree){
 if(sites.length<8)return null;
 const mx=sites.reduce((a,b)=>a+b.x,0)/sites.length,my=sites.reduce((a,b)=>a+b.y,0)/sites.length,
 scale=Math.max(1,...sites.map(b=>Math.hypot(b.x-mx,b.y-my)));
 const basis=(x,y)=>{let u=(x-mx)/scale,v=(y-my)/scale;return degree===1?[1,u,v]:[1,u,v,u*u,u*v,v*v];};
 const n=degree===1?3:6,A=Array.from({length:n},()=>Array(n).fill(0)),bx=Array(n).fill(0),by=Array(n).fill(0);
 for(const s of sites){const f=basis(s.x,s.y),w=Math.max(.01,s.w);for(let i=0;i<n;i++){bx[i]+=w*f[i]*s.dx;by[i]+=w*f[i]*s.dy;for(let j=0;j<n;j++)A[i][j]+=w*f[i]*f[j];}}
 for(let i=1;i<n;i++)A[i][i]+=.02;
 const x=solve(A,bx),y=solve(A,by);if(!x||!y)return null;
 return (u,v)=>{const f=basis(u,v);return {dx:f.reduce((a,z,i)=>a+z*x[i],0),dy:f.reduce((a,z,i)=>a+z*y[i],0)};};
}

const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const median=a=>{const x=[...a].sort((u,v)=>u-v);return x.length?x[Math.floor(x.length/2)]:0;};
// All rows, including NR decimal rows, are expected observations. The ring
// model is fit without the evaluated row; missing witnesses remain in denominator.
function regionEvidence(ref,photo,block){
 const grouped=registrationRows(block,S);
 if(!grouped)return {id:block.id,kind:block.kind,sites:0,strong:0,degree:1,candidates:[],rows:[],displaced:[],unobserved:[0],available:false,predict:null,models:[null,null],reason:'ambiguous-physical-rows'};
 const {rows,levels}=grouped;
 const sites=rows.flatMap((r,row)=>r.map(b=>{const sig=E.exteriorSignature(ref,b),w=E.findRingWitness(photo,b,sig,{dx:0,dy:0});return {...w,b,sig,row};}));
 const strong=sites.filter(s=>s.score>.38);
 const candidates=[1,2].map(degree=>{
  const cv=[],coverage=[];
  for(let row=0;row<rows.length;row++){
   const held=sites.filter(s=>s.row===row),model=fit(strong.filter(s=>s.row!==row),degree);
   if(!model){coverage.push(0);continue;}
   const observed=held.filter(s=>s.score>.38);
   for(const s of observed){const p=model(s.x,s.y);cv.push(Math.hypot(p.dx-s.dx,p.dy-s.dy));}
   coverage.push(observed.length/held.length);
  }
  return {degree,cv:rms(cv),coverage,held:cv.length};
 });
 const [a,b]=candidates,degree=b.cv!==null&&a.cv!==null&&b.held===a.held&&b.cv+.1<a.cv?2:1;
 const model=fit(strong,degree);
 const details=rows.map((r,row)=>{
  const held=sites.filter(s=>s.row===row),pred=fit(strong.filter(s=>s.row!==row),degree);
  const pitch=Math.min(...levels.filter(y=>y!==levels[row]).map(y=>Math.abs(y-levels[row])));
  if(!pred||!Number.isFinite(pitch))return {row,expected:held.length,strong:held.filter(s=>s.score>.38).length,base:null,alternatives:[],missing:true};
  const base=held.map(s=>{const t=pred(s.x,s.y);return E.contourScore(photo,s.sig,t.dx,t.dy);});
  const alternatives=[-.65,-.5,-.35,.35,.5,.65].map(f=>{
   const alt=held.map(s=>{const t=pred(s.x,s.y);return E.contourScore(photo,s.sig,t.dx,t.dy+f*pitch);});
   const gains=alt.map((v,i)=>v-base[i]);
   return {offset:f,mean:mean(gains),support:gains.filter((v,i)=>v>.17&&alt[i]>.40).length};
  }).sort((a,b)=>b.mean-a.mean);
  return {row,expected:held.length,strong:held.filter(s=>s.score>.38).length,base:mean(base),baseSupported:base.filter(v=>v>.38).length,alternatives,missing:false};
 });
 const displaced=details.filter(r=>r.expected>=3&&r.alternatives[0]?.support>=Math.ceil(r.expected*.75)&&r.alternatives[0]?.mean>.17);
 const unobserved=details.filter(r=>r.missing||r.strong<Math.ceil(r.expected*.75)||r.baseSupported<Math.ceil(r.expected*.75));
 return {id:block.id,kind:block.kind,sites:sites.length,strong:strong.length,degree,candidates,rows:details,displaced:displaced.map(r=>r.row),unobserved:unobserved.map(r=>r.row),available:Boolean(model),predict:model,models:[fit(strong,1),fit(strong,2)]};
}
// Reference-only enrollment: distributed rectangular tiles outside answer ink,
// using the page lattice (not answer key, text transcription, or known case label).
// Exclude NR answer and writing regions; exclude MC bubble disks with margin.
function printTiles(ref,components){
 const bubbles=components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices))).map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S}));
 const writable=components.filter(b=>b.kind==='nr').flatMap(b=>{
  if(b.writingBoxes?.length)return b.writingBoxes;
  // Keep potential handwriting out of print matching even when the boxes
  // were not confirmed. This region is never used to read a response.
  const {x,y,width}=b.bounds;
  const top=Math.max(0,y-58);
  return [{x,y:top,width,height:y-top}];
 }).map(b=>({x:b.x*S,y:b.y*S,w:b.width*S,h:b.height*S}));
 const out=[];
 for(let y=60;y<H-60;y+=36)for(let x=65;x<W-65;x+=72){
  const w=96,h=printTileHeight,left=x-w/2,top=y-h/2;
  if(bubbles.some(b=>Math.hypot(Math.max(0,Math.abs(b.x-x)-w/2),Math.max(0,Math.abs(b.y-y)-h/2))<b.r+12))continue;
  if(writable.some(b=>left<b.x+b.w+12&&left+w>b.x-12&&top<b.y+b.h+12&&top+h>b.y-12))continue;
  const samples=[];for(let j=-h/2;j<h/2;j+=3)for(let i=-w/2;i<w/2;i+=3)samples.push(E.sample(ref,x+i,y+j));
  const ink=samples.filter(v=>v<.65).length/samples.length;
  if(ink<.035||ink>.65)continue;
  // Reject straight-rule dominated patches; use two-axis edge energy.
  let gx=0,gy=0;for(let j=-h/2+3;j<h/2-3;j+=3)for(let i=-w/2+3;i<w/2-3;i+=3){gx+=Math.abs(E.sample(ref,x+i+2,y+j)-E.sample(ref,x+i-2,y+j));gy+=Math.abs(E.sample(ref,x+i,y+j+2)-E.sample(ref,x+i,y+j-2));}
  if(Math.min(gx,gy)<4||Math.min(gx,gy)/Math.max(gx,gy)<.15)continue;
  out.push({x,y,w,h,samples,ink,band:Math.floor(y/150),strength:Math.min(gx,gy)});
 }
 return out;
}
function tileEvidence(tiles,photo,local=false){
 const rows=tiles.map(t=>{
  const sample=(dx,dy)=>{const a=[];for(let j=-t.h/2;j<t.h/2;j+=3)for(let i=-t.w/2;i<t.w/2;i+=3)a.push(E.sample(photo,t.x+i+dx,t.y+j+dy));return a;};
  let best={ncc:-1,dx:0,dy:0,ink:0};
  const search=(dx,dy)=>{const q=sample(dx,dy),ncc=E.ncc(t.samples,q),ink=q.filter(v=>v<.65).length/q.length;if(ncc>best.ncc)best={ncc,dx,dy,ink};};
  for(let dy=-10;dy<=10;dy+=2)for(let dx=-10;dx<=10;dx+=2)search(dx,dy);
  const coarse={...best};for(let dy=coarse.dy-1;dy<=coarse.dy+1;dy++)for(let dx=coarse.dx-1;dx<=coarse.dx+1;dx++)search(dx,dy);
  const state=best.ink<t.ink*.3?'missing':best.ncc>=.72?'matched':'contradicted';
  return {x:t.x,y:t.y,band:t.band,referenceInk:t.ink,...best,state};
 });
 const check=local&&rows.some(r=>r.state==='contradicted')&&!rows.some(r=>r.state==='missing')?
  localPrintCheck(rows,tiles,photo):null;
 if(check?.match)rows[check.index]=check.match;
 let print57;
 if(local&&rows.some(r=>r.state!=='matched')){
  try{
   const test=inspectPrint(rows,tiles,photo);
   print57=test.stats;
   if(test.match)rows[test.index]=test.match;
  }catch{print57={error:1};}
 }
 const matched=rows.filter(r=>r.state==='matched'),missing=rows.filter(r=>r.state==='missing'),contradicted=rows.filter(r=>r.state==='contradicted');
 return {print57,local:check?.stats,total:rows.length,matched:matched.length,missing:missing.length,contradicted:contradicted.length,loss:mean(rows.map(r=>r.state==='missing'?1:1-r.ncc)),bands:[...new Set(rows.map(r=>r.band))].map(b=>({band:b,total:rows.filter(r=>r.band===b).length,matched:matched.filter(r=>r.band===b).length,missing:missing.filter(r=>r.band===b).length,contradicted:contradicted.filter(r=>r.band===b).length})),rows};
}
// Scanner PDFs supply page bounds. Register small feeder drift against
// blank-template print patches outside the response areas before retrying.
function scannerCorners(matrix, evidence) {
 const sites=evidence.rows.filter(t=>t.state==='matched'&&t.ncc>=.83)
  .map(t=>({...t,w:t.ncc}));
 if(sites.length<8||new Set(sites.map(t=>t.band)).size<2)return null;
 if(Math.max(...sites.map(t=>t.x))-Math.min(...sites.map(t=>t.x))<W*.18)return null;
 const initial=fit(sites,1);
 if(!initial)return null;
 const error=(t,model)=>{const v=model(t.x,t.y);return Math.hypot(t.dx-v.dx,t.dy-v.dy);};
 const reliable=sites.filter(t=>error(t,initial)<=2.5);
 if(reliable.length<8||new Set(reliable.map(t=>t.band)).size<2)return null;
 const model=fit(reliable,1);
 if(!model)return null;
 const before=rms(reliable.map(t=>Math.hypot(t.dx,t.dy)));
 const after=rms(reliable.map(t=>error(t,model)));
 if(before<1||after>Math.min(1.75,before*.65))return null;
 const frame=[[0,0],[W,0],[W,H],[0,H]];
 const offsets=frame.map(([x,y])=>model(x,y));
 if(offsets.some(({dx,dy})=>Math.hypot(dx,dy)>18))return null;
 const corrected=frame.map(([x,y],i)=>project(matrix,(x+offsets[i].dx)/S,(y+offsets[i].dy)/S));
 return corrected.every(Boolean)?corrected:null;
}

function decide(geometry,expected,alternate,duplicate=false){
 // Fixed research-only characterization thresholds. No training or calibration.
 const badGeometry=geometry.some(b=>b.displaced.length),missingGeometry=geometry.some(b=>!b.available||b.unobserved.length);
 if(badGeometry)return {state:'contradicted',reason:'displaced-row'};
 if(missingGeometry)return {state:'unknown',reason:'unobserved-geometry'};
 if(expected.total<6||expected.bands.length<2)return {state:'unknown',reason:'insufficient-enrollment'};
 if(duplicate)return {state:'unknown',reason:'identical-enrolled-alternative'};
 if(alternate.total>=6&&alternate.loss+.035<expected.loss)return {state:'other',reason:'alternate-print-hypothesis'};
 if(expected.contradicted)return {state:'contradicted',reason:'printed-content'};
 if(expected.missing)return {state:'unknown',reason:'missing-print'};
 if(alternate.total>=6&&Math.abs(alternate.loss-expected.loss)<.035)return {state:'unknown',reason:'ambiguous-print-hypotheses'};
 return {state:'consistent',reason:'research-only'};
}

function groupDefs(components){return components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?[{id:i.id,kind:'mc',block:b.id,choices:i.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S,symbol:c.symbol}))}]:i.slots.map(s=>({id:s.id,kind:'nr',block:b.id,choices:s.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S,symbol:c.symbol}))}))));}
// Opacity estimates are already normalized to the local paper. Both capture
// profiles start with the same limits, and can be calibrated independently.
const markingCalibration=Object.freeze({
 photo:Object.freeze({minimumMark:.20,minimumRival:.12,rivalRatio:.55,maximumBackgroundSpread:45}),
 scanner:Object.freeze({minimumMark:.20,minimumRival:.12,rivalRatio:.55}),
});
function mcDecision(item, models, calibration, allowInference) {
 const group=item.groups[0];
 const poses=models.map(model=>model.prob.get(group.id));
 const [a,b]=poses.map(p=>p.indexOf(Math.max(...p)));
 const p=Math.min(poses[0][a],poses[1][b]),observable=group.frames.every(frame=>frame.observable);
 const multiple=a===poses[0].length-1;
 const review=!observable||a!==b||p<.95||multiple;
 const answer=review||a===0?null:group.choices[a-1].symbol;
 const result={answer,review,p,poses};
 if(!observable&&calibration){
  return {...result,reviewCause:'insufficient-region-evidence'};
 }
 if(!observable||!calibration)return result;
 const evidence=models.map(model=>model.ink.get(group.id));
 if(answer!==null&&evidence.some(features=>features[a-1].scalar<calibration.minimumMark)){
  return {...result,answer:null,review:true,reviewCause:'Faint ink or erasure. Check the original mark.'};
 }
 const dominant=evidence.map(features=>{
  const [first,second]=features.map((feature,index)=>({...feature,index})).sort((x,y)=>y.scalar-x.scalar);
  if(!second||first.scalar<calibration.minimumMark||second.scalar<calibration.minimumRival||second.scalar>calibration.rivalRatio*first.scalar)return null;
  const shape=second.shape;
  const credibleShape=shape&&shape.coverage>=.10&&(shape.connected>=.05||shape.quadrant>=.08);
  return review||credibleShape?first.index:null;
 });
 if(allowInference&&dominant[0]!==null&&dominant[0]===dominant[1]){
  return {...result,answer:null,review:true,inferred:group.choices[dominant[0]].symbol};
 }
 return result;
}

function readWithBlankControl(original,controlled) {
 const choice=result=>result.inferred??result.answer;
 if(original.review===controlled.review&&choice(original)===choice(controlled))return original;
 const sameChoice=choice(original)!==null&&choice(original)===choice(controlled);
 return {...original,answer:null,review:true,inferred:sameChoice?(original.inferred??controlled.inferred):undefined,
  reviewCause:'The scanner blank and digital reference give different readings.'};
}

function matrixAt(m,dx,dy){return [m[0],m[1],m[2]+m[0]*dx+m[1]*dy,m[3],m[4],m[5]+m[3]*dx+m[4]*dy,m[6],m[7],m[8]+m[6]*dx+m[7]*dy];}
function mapsFor(components,geometry,m){
 return [0,1].map(k=>Object.fromEntries(components.flatMap(b=>{
  const g=geometry.find(x=>x.id===b.id),pred=g.models[k===0?g.degree-1:2-g.degree]??g.predict;
  if(!pred)throw Error('no candidate pose');
  return b.items.map(i=>[i.id,c=>{const t=pred(c.x*S,c.y*S);return matrixAt(m,t.dx/S,t.dy/S);}]);
 })));
}

 // Authoring returns explicitly review-only candidates; no automatic profile construction.
 function discoverNRRegion(pixels,w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||pixels.length!==w*h)throw Error('invalid crop');
  const direct=api.L.locateDigits(pixels,w,h,api.classify),grid=api.L.reconstructWithConsensus(direct,w,h),initial=api.C.evaluateProposal(grid,direct);
  const recovered=structuralProposal(pixels,w,h,initial,direct,[],{auditSites:api.C.auditSites,extractInterior:api.C.extractInterior,classify:api.classify,allowIncomplete:true,resolveCollective:(g,a)=>api.C.collectiveDigitReview(a,{})});
  const structure=grid.status==='provisional'?api.structure.corroborateStructure(pixels,w,h,api.L.corroborate(pixels,w,h,grid)):null;
  // CP27d: the two orderings had different valid-grid symbol contradictions.
  // Preserve both; do not pick the successful proposal to bypass a hard lock.
  const structuralFirst=structuralProposal(pixels,w,h,{status:'unresolved'},[],[],{auditSites:api.C.auditSites,extractInterior:api.C.extractInterior,classify:api.classify,allowIncomplete:true,resolveCollective:(g,a)=>api.C.collectiveDigitReview(a,{})});
  const paths=[initial,recovered,structuralFirst],blocked=paths.some(v=>['blocked-symbols','blocked-uncertain'].includes(v.status)||v.semantic?.contradictions?.length>0);
  const status=blocked?'blocked':paths.some(v=>['provisional-review','structural-review'].includes(v.status))?'review':'unresolved';
  return {status,initial,grid,structure,recovered,structuralFirst,automaticAcceptance:false};
 }
 // Only explicitly confirmed component geometry is enrolled. No discovery output
 // is implicitly promoted, and alternate print evidence is optional.
 function enroll({reference,corners,components,referenceMatrix=null,alternate=null,alternateCorners=null}){
  if(!Array.isArray(corners)||corners.length!==4||!Array.isArray(components)||!components.length)throw Error('confirmed geometry required');
  const rm=referenceMatrix??pageTransform(page,corners);if(!Array.isArray(rm)||rm.length!==9||!rm.every(Number.isFinite))throw Error('Invalid blank transform');const gray=toGrayImage(reference),ref=rectify(reference,rm,gray),tiles=printTiles(ref,components),altTiles=alternate?printTiles(rectify(alternate,pageTransform(page,alternateCorners)),components):[];
  const calibrated=measureNumericalBlankInk(gray,rm,components);
  const nrBlocks=components.filter(b=>b.kind==='nr'),rasterRef=raster(ref),symbolic=new Map(nrBlocks.map(b=>[b.id,enrollSymbolic(ref,b,S,E,api,rasterRef)]));
  const smallAnchors=Object.fromEntries(components.filter(b=>b.smallMc).map(b=>[b.id,smallMcAnchors(ref,b,components,S,E)]));
  return {rm,ref,tiles,altTiles,components,calibrated,nrBlocks,symbolic,smallAnchors,defs:groupDefs(components)};
 }
 function recognize(enrollment,photo,{corners=null,handwriting=false,allowPartialKey=false,scannerPdf=false,studentCapture=null,scannerBlank=null,measureBlank=false,scannerKeyPaperCorners=null,inspectInk=false}={}){
  const {ref,tiles,altTiles,components,calibrated,nrBlocks,symbolic,defs}=enrollment;
  const calibration=measureBlank?markingCalibration.scanner:markingCalibration[studentCapture];
  corners=corners??proposePageCorners(photo);
  if(!corners||corners.length!==4)return {status:'retake',reason:'page-corners',items:[]};
  const m=pageTransform(page,corners),gphoto=toGrayImage(photo),p=rectify(photo,m,gphoto),geo=components.map(b=>b.smallMc?smallMcEvidence(ref,p,b,enrollment.smallAnchors?.[b.id],S,E):regionEvidence(ref,p,b)),expected=tileEvidence(tiles,p,scannerPdf&&studentCapture==='scanner'&&H>W&&!allowPartialKey&&!altTiles.length),other=tileEvidence(altTiles,p),identity=decide(geo,expected,other);
  const geometry=geo.map(({predict,models,...g})=>g),provenance={identity,geometry,expected,other};
  if(scannerPdf&&identity.state!=='consistent'&&['unobserved-geometry','printed-content'].includes(identity.reason)){
   const corrected=scannerCorners(m,expected);
   if(corrected){
    const retry=recognize(enrollment,photo,{corners:corrected,handwriting,allowPartialKey:false,studentCapture,scannerBlank,measureBlank,inspectInk});
    if(retry.status==='research-read')return {...retry,scannerAligned:true,print57:expected.print57};
   }
  }
  // Registered scanner keys can move their response grid while retaining
  // the same fixed body print. Verify one coherent frame for that print.
  let scannerKeyVerified=false;
  if(scannerKeyPaperCorners&&['missing-print','printed-content'].includes(identity.reason)){
   scannerKeyVerified=canReadCroppedScannerKey(identity,expected,tiles,m,photo,S);
   if(!scannerKeyVerified){
    const paper=pageTransform(page,scannerKeyPaperCorners);
    scannerKeyVerified=Boolean(paper&&matchesScannerKeyPagePrint(tileEvidence(tiles,rectify(photo,paper,gphoto))));
   }
  }
  const keyReview=!scannerKeyVerified&&allowPartialKey===true&&canReviewKeyPrint(identity,expected,other,components,S);
  if(identity.state!=='consistent'&&!keyReview&&!scannerKeyVerified)return {status:'retake',reason:identity.reason,provenance,items:[]};
  const symbolicAPI=handwriting?api:{...api,hand:null};
  const rasterPhoto=raster(p),sym=new Map(nrBlocks.map(b=>[b.items[0].id,inspectSymbolic(ref,p,b,geo.find(g=>g.id===b.id),symbolic.get(b.id),S,E,symbolicAPI,rasterPhoto,inspectInk&&handwriting,studentCapture==='scanner'&&handwriting)]));
  const symbolChecks=[...sym.values()].map(({hand,wholeStrips,...s})=>s);
  provenance.symbolic=symbolChecks;
  if(symbolChecks.some(s=>s.contradictLine||s.contradictGlyph))return {status:'retake',reason:'structural-symbolic-contradiction',provenance,items:[]};
  const maps=mapsFor(components,geo,m);
  const items=calibrated.flatMap(b=>b.items.map(i=>({id:i.id,kind:i.kind,groups:(i.kind==='mc'?[i]:i.slots).map(g=>({id:g.id,choices:g.choices,frames:maps.map(map=>{
   const obs=g.choices.map(c=>observeBubble(gphoto,map[i.id](c),c));
   return {...frameObservability(obs,calibration?.maximumBackgroundSpread),
    rawScores:obs.map(q=>q.research?.rawScore??0)};
  })}))})));
  const groupsByPose=[0,1].map(k=>defs.map(g=>{
   const geom=geo.find(x=>x.id===g.block),pred=geom.models[k===0?geom.degree-1:2-geom.degree]??geom.predict;
   return {id:g.id,kind:g.kind,features:g.choices.map(c=>causalObserve(ref,p,c,pred(c.x,c.y),E.sample,Boolean(calibration)&&g.kind==='mc'))};
  }));
  const fitGroups=groups=>{
   const fitted=['mc','nr'].map(kind=>groups.some(g=>g.kind===kind)?causalFit(groups.filter(g=>g.kind===kind),true,true):null);
   return {prob:new Map(fitted.filter(Boolean).flatMap(f=>[...f.prob])),
    ink:new Map(groups.filter(g=>g.kind==='mc').map(g=>[g.id,g.features])),
    weights:fitted.map(f=>f?.weights),noise:fitted.map(f=>f?.noise)};
  };
  const physical=groupsByPose.map(fitGroups);
  const controlled=scannerBlank&&groupsByPose.map((groups,k)=>fitGroups(withBlankControl(groups,scannerBlank[k])));
  const nr=items.filter(i=>i.kind==='nr');
  const structure=models=>models.map(model=>{
   const es=nr.map(i=>nrEvidence(i,i.groups.map(g=>model.prob.get(g.id)),model.weights[1]));
   return {prior:nrFitPrior(es,false),byId:new Map(es.map(e=>[e.id,e]))};
  });
  const structured=structure(physical),controlledNr=controlled&&structure(controlled);
  const blankControl=measureBlank?groupsByPose.map(groups=>Object.fromEntries(groups.map(({id,features})=>[id,
   features.map(({scalar,zones})=>({scalar,zones}))]))):undefined;
  provenance.models=physical.map(({prob,ink,...v})=>v);
  return {status:'research-read',keyReview,provenance,pageToSource:m,corners,blankControl,items:items.map(item=>{
   const mc=item.kind==='mc';
   const decideMc=models=>mcDecision(item,models,calibration,Boolean(studentCapture)&&!measureBlank);
   const decideNr=models=>nrDecision(item,models.map(x=>nrDecode(x.byId.get(item.id),x.prior)),.95);
   let q=mc?decideMc(physical):decideNr(structured);
   if(controlled)q=readWithBlankControl(q,mc?decideMc(controlled):decideNr(controlledNr));
   const advisory=handwriting&&item.kind==='nr'&&sym.get(item.id)?.hand.length===4?handPolicy(q,item,sym.get(item.id)):null;
   const evidence=item.groups.map(g=>g.choices.map(c=>{const t=maps[0][item.id](c),source=project(t,c.x,c.y),edge=project(t,c.x+c.radius,c.y);return {symbol:c.symbol,source,sourceRadius:source&&edge?Math.hypot(edge.x-source.x,edge.y-source.y):0};}));
   return {id:item.id,kind:item.kind,...q,evidence,observability:item.groups.map(g=>g.frames.map(f=>f.observable)),choiceObservability:item.groups.map(g=>g.frames.map(f=>f.choiceObservable)),handwriting:advisory?{word:advisory.word,observations:advisory.obs,poses:advisory.poses,rectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.rectangle??null)),weightedRectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.weighted??null)),centralRectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.central??null)),residualRectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.residualBlank??null)),fittedRectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.fitted??null)),haloRectangle:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.halo??null)),haloCnn:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.haloCnn??null)),haloPapers:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.haloPaper??null)),wholeStrips:sym.get(item.id).wholeStrips??null,boundaryPapers:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.boundaryPaper??null)),boundaryEvidence:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.boundaryEvidence??null)),inkInspection:inspectInk?sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.inkInspection??null)):null,tinyPapers:sym.get(item.id).hand.map(pair=>pair.slice(0,2).map(p=>p?.tinyPaper??null)),conflict:advisory.conflict,agreement:advisory.agree}:null};
  })};
 }
 // Native full-page discovery, using the same pinned engines and asset
 // verification as the existing PSA Structured workers. All output is review-only.
 let discoveryModels;
 async function discoverPage(image,corners=null,{matrix=null}={}){
  corners=corners??proposePageCorners(image);
  if(!corners||corners.length!==4)return {status:'retake',reason:'page-corners',automaticAcceptance:false};
  if(!discoveryModels){
   const asset=(path,sha)=>verifiedAsset(load,path,sha);
   const mcMeta=json(await asset('psa-mc/glyph-bank.json','82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4'));
   const mcBank=loadBank(mcMeta,await asset('psa-mc/glyph-bank.f32','7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'));
   const nrSha='d70778fe1dbea80e1219ff559dd4a5171c884655e80ab44c1b7cbb56e41149c3',meta=json(await load('psa-nr/svm-meta.json'));
   if(meta.sha256!==nrSha||meta.count!==3129||meta.dimension!==324||meta.gamma!==0.2624178494652779||JSON.stringify(meta.classes)!=='[0,1,2,3,4,5,6,7,8,9]'||JSON.stringify(meta.nSupport)!=='[303,324,263,380,274,302,331,217,366,369]')throw Error('CP29 NR metadata mismatch');
   discoveryModels={mc:nativeMC,mcBank,nrModel:loadSVM(meta,await asset('psa-nr/svm.f64',nrSha)),rectifiedRegion,pageScale};
  }
  const d=discoveryModels,{pixels,width,height}=d.rectifiedRegion(image,matrix??pageTransform(page,corners),{x:0,y:0,...page},d.pageScale);
  const nr=discoverPageNumerical(pixels,width,height,d.nrModel);
  if(nr.status!=='ok')return {status:'review',reason:'nr-search-incomplete',nr,automaticAcceptance:false};
  const mc=d.mc(pixels,width,height,d.mcBank,nr.proposals),regions=[];
  for(const p of nr.proposals){
   if(p.centers?.length!==40||p.decimals?.length!==2)continue;
   const pts=[...p.centers,...p.decimals],pitch=Math.hypot(p.centers[4][0]-p.centers[0][0],p.centers[4][1]-p.centers[0][1]),margin=Math.max(8,Math.ceil(pitch));
   const l=Math.max(0,Math.floor(Math.min(...pts.map(v=>v[0]))-margin)),r=Math.min(width,Math.ceil(Math.max(...pts.map(v=>v[0]))+margin)),t=Math.max(0,Math.floor(Math.min(...pts.map(v=>v[1]))-3*margin)),bottom=Math.min(height,Math.ceil(Math.max(...pts.map(v=>v[1]))+margin)),w=r-l,h=bottom-t;
   if(w<1||h<1)continue;
   const crop=Uint8Array.from({length:w*h},(_,i)=>pixels[(t+Math.floor(i/w))*width+l+i%w]);
   regions.push({bounds:{x:l,y:t,width:w,height:h},nativeDecision:p.decision,semantic:discoverNRRegion(crop,w,h)});
  }
  return {status:'review',pixelScale:d.pageScale,mc,nr,regions,automaticAcceptance:false};
 }
 function readKeyHandwriting(crops){
  const trace={modelLoaded:1,workerLoaded:1,weightsFailure:0,gateFailure:0,otherLoadFailure:0,attempted:0,missingCrop:0,unavailable:0,exception:0,invalidSummary:0,digitTop:0,dotTop:0,blankTop:0,otherTop:0,lowConfidence:0,accepted:0};
  if(!Array.isArray(crops)||crops.length>400)throw Error('Invalid key crop batch');
  const poses=crops.map(p=>{if(!(p instanceof Uint8Array)||p.length!==1444){trace.missingCrop++;return null;}trace.attempted++;try{
   const result=api.hand(Float32Array.from(p,x=>x/255)),r=summarizeHandPose(result);
   if(r)r.distribution=[...'0123456789.','blank','other'].map(k=>result.probabilities[k]);if(!r){trace.invalidSummary++;return null;}
   trace[/^[0-9]$/.test(r.label)?'digitTop':r.label==='.'?'dotTop':r.label==='blank'?'blankTop':'otherTop']++;
   trace[r.label!=='other'&&r.confidence>=(r.label==='blank'?.95:r.label==='.'?.9219172932330828:.85)?'accepted':'lowConfidence']++;return r;
  }catch{trace.exception++;return null;}});
  return {poses,trace};
 }
 return {discoverPage,discoverNRRegion,enroll,recognize,readKeyHandwriting};
}
