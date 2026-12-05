// Native R6 transfer dataset: raw ring/glyph observations from real raster code.
// Truth is used only AFTER feature extraction, for independent synthetic scoring.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {toGrayImage,grayAt} from '../../app/src/omr-image.js';
import {project,invertProjective} from '../../app/src/projective.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {discoverBlankLayout} from '../../app/src/layout-discovery.js';
import {rectifiedRegion,pageScale} from '../../app/src/psa-nr-discovery.js';
import {outlines,glyphs,loadBank} from '../../app/src/psa-mc/raster.js';
import {ellipseCandidates} from '../../app/src/psa-nr/pixels.js';
import {observeBubble} from '../../app/src/cp29/observations.js';
import {createBrowserEngine} from '../../app/src/cp29/engine.js';
import {reconcileStructured} from '../../app/src/psa-structured.js';
import {reconcileCandidateRegions} from '../../app/src/cp29/discovery.js';
import {mergeSemanticLock} from '../../app/src/semantic-review.js';
import {proposeNrReview} from '../psde-r1-r5/nr-convergence.mjs';
import {searchCountDiscrepancy} from '../psde-r1-r5/count-recovery.mjs';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const folder=resolve('tests/acceptance/m4/fixtures');
const familiar=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'),'utf8')).filter(f=>/^fresh-[123]$/.test(f.family)).map(f=>({...f,split:'regression'}));
assert.equal(familiar.length,3);
const fixtures=[...JSON.parse(readFileSync(resolve(folder,'r8-layouts.json'),'utf8')),...familiar,...JSON.parse(readFileSync(resolve(folder,'r8b-layouts.json'),'utf8'))];
fixtures.push(...JSON.parse(readFileSync(resolve(folder,'r8c-layouts.json'),'utf8')));
fixtures.push(...JSON.parse(readFileSync(resolve(folder,'r8d-layouts.json'),'utf8')));
fixtures.push(...JSON.parse(readFileSync(resolve(folder,'r8e-layouts.json'),'utf8')));
fixtures.push(...JSON.parse(readFileSync(resolve(folder,'r8j-layouts.json'),'utf8')));
assert.equal(fixtures.length,62);
const rasterDir=resolve(process.argv[3]);mkdirSync(rasterDir,{recursive:true});
const engine=await createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve('app/assets',p)))});
const bank=loadBank(JSON.parse(readFileSync('app/assets/psa-mc/glyph-bank.json','utf8')),new Uint8Array(readFileSync('app/assets/psa-mc/glyph-bank.f32')));
const image=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024}))});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const output=[];
for(const f of fixtures)for(const kind of ['blank']){
 const im=image(f[kind]),gray=toGrayImage(im),initial=discoverBlankLayout(im,page,undefined,{});
 const matrix=initial.poseDiagnostics?.transform??pageTransform(page,initial.corners);
 const expected={mc:f.components.filter(b=>b.kind==='mc').flatMap(b=>b.items).length,nr:f.components.filter(b=>b.kind==='nr').flatMap(b=>b.items).length};
 if(!matrix||initial.corners?.length!==4){output.push({family:f.family,split:f.split,kind,status:'pose-failed',expected});console.log('R8C_POSE_FAILED '+f.family);continue;}
 const start=performance.now();
 const native=await engine.discoverPage(im,initial.corners,{matrix}),locks=[];
 const structured=reconcileStructured(initial,native,[],page,{repairPartialMc:true});
 const merged=reconcileCandidateRegions(structured,native,page,[],q=>locks.push(q));
 const normalizedLocks=locks.reduce((a,l)=>mergeSemanticLock(a,l),[]);
 const repair=proposeNrReview(gray,page,merged.components,{status:'registered',pageToSource:matrix},{blankDraft:true,semanticLocks:normalizedLocks,bank});
 const base=repair.components??merged.components;
 const r123ms=performance.now()-start,r4start=performance.now();
 const r4=searchCountDiscrepancy({image:im,matrix,page,result:{...merged,components:base},locks:normalizedLocks,expected,engine});
 assert.equal(r4.automaticAcceptance,false);assert(r4.originalPreserved);
 const r4ms=performance.now()-r4start;
 const groups=components=>components.flatMap(b=>b.items.map(i=>({id:i.id,kind:i.kind==='mc'?1:2,points:(i.choices??i.slots.flatMap(s=>s.choices)).map(c=>[c.x,c.y,c.radius]),bounds:i.bounds, symbols:(i.choices??i.slots.flatMap(s=>s.choices)).map(c=>c.symbol), slotIds:i.slots?.map(s=>s.id)??[], slotCounts:i.slots?.map(s=>s.choices.length)??[], frames:i.slots?.map(s=>repair.frames?.[s.id]??null)??[]})));
 const nativeGroups=groups(base),r4Groups=r4.proposals.flatMap(p=>groups([p.block]).map(g=>({...g,frames:[],fragmentIds:p.fragmentIds})));
 const locksOut=[...normalizedLocks.filter(l=>!l.reviewed).map(l=>l.bounds??null),...(r4.blockedRegions??[])];
 const rawStart=performance.now();
 const {pixels,width,height}=rectifiedRegion(im,matrix,{x:0,y:0,width:page.width,height:page.height},pageScale);
 const mc=outlines(pixels,width,height),nr=ellipseCandidates(pixels,width,height,false,Math.min(width,height)),gs=glyphs(pixels,width,height,bank);
 // Union of the raw outline detectors, not their classified blocks. Only
 // near-identical centers deduplicated; no expected counts or truth filtering.
 const raw=[];
 const rasterFile=f.family+'.pgm';
 writeFileSync(resolve(rasterDir,rasterFile),Buffer.concat([Buffer.from(`P5\n${width} ${height}\n255\n`),Buffer.from(pixels)]));
 const glyphObservations=gs.map(g=>[g[0]/pageScale,g[1]/pageScale,g[2]/pageScale,g[3]/pageScale,g[6],g[7],g[8]]);
 for(const [source,list] of [['mc-outline',mc.map(([x,y,r])=>[x,y,r,r])],['nr-ellipse',nr]])for(const [px,py,rx,ry] of list){
  const x=px/pageScale,y=py/pageScale,r=(rx+ry)/(2*pageScale);
  if(r<.9||r>8.5||Math.min(rx,ry)/Math.max(rx,ry)<.65||x-r<0||y-r<0||x+r>page.width||y+r>page.height)continue;
  if(raw.some(q=>dist(q,{x,y})<.35*Math.min(q.radius,r)))continue;
  const o=observeBubble(gray,matrix,{x,y,radius:r,symbol:''});
  const g=gs.filter(v=>Math.hypot(v[0]-px,v[1]-py)<.75*r*pageScale).sort((a,b)=>Math.hypot(a[0]-px,a[1]-py)-Math.hypot(b[0]-px,b[1]-py))[0];
  const label=g?.[6]??null, margin=g?.[8]??0;
  const confidence=clamp(margin/.5),digit=label===null?.5:/^[0-9]$/.test(label)?.5+.5*confidence:.5-.5*confidence;
  // Approximate bridge from measured glyph margin/outline evidence to the
  // simulator's feature definitions, fixed before any test inference.
  const symbol=label===null?.5:/^[0-9]$/.test(label)?Number(label)/10:'ABCDE'.includes(label)?'ABCDE'.indexOf(label)/10:.5;
  raw.push({x,y,radius:r,source,features:[x/page.width,y/page.width,r/page.width,clamp((o.quality?.outlineSupport??0)*Math.min(1,(o.quality?.contrast??0)/45)),digit,symbol,clamp(o.research?.rawScore??0)],glyph:label,outlineUsable:!!o.quality?.usable});
 }
 // Source-pixel whole-ring crops at measured raw token sites. No truth consulted.
 const patches=Buffer.alloc(raw.length*1024);
 for(const [i,t] of raw.entries()){
  const side=2.75*t.radius,scale=31.999999/side;
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const p=project(matrix,t.x-side/2+x/scale,t.y-side/2+y/scale),v=p?grayAt(gray,p.x,p.y):NaN;
   patches[i*1024+y*32+x]=Number.isFinite(v)?Math.round(v):255;
  }
 }
 const patchFile=f.family+'.bin';writeFileSync(resolve(rasterDir,patchFile),patches);
 // Match in a common rectified coordinate system using the frozen fixture
 // transform only here. One-to-one matching; extra detections count as junk.
 const exact=pageTransform(page,f[kind].corners),inverse=invertProjective(matrix),truth=[];
 for(const b of f.components)for(const i of b.items)for(const c of (i.choices??i.slots.flatMap(s=>s.choices))){
  const p=project(exact,c.x,c.y),q=p&&project(inverse,p.x,p.y);
  if(q)truth.push({x:q.x,y:q.y,radius:c.radius,kind:i.kind==='mc'?1:2,item:i.id,symbol:c.symbol,slot:i.slots?.findIndex(s=>s.choices.includes(c))??-1});
 }
 const truthFrames=[];
 if(['qualification','r8j_fresh'].includes(f.split))for(const b of f.components.filter(b=>b.kind==='nr'))for(const i of b.items){
  const boxes=(b.writingBoxes??[]).map(box=>{
   const corners=[[box.x,box.y],[box.x+box.width,box.y],[box.x+box.width,box.y+box.height],[box.x,box.y+box.height]].map(([x,y])=>{
    const p=project(exact,x,y);return project(inverse,p.x,p.y);
   });
   const xs=corners.map(q=>q.x),ys=corners.map(q=>q.y);
   return {x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
  });
  truthFrames.push({id:i.id,boxes});
 }
 const pairs=raw.flatMap((a,i)=>truth.flatMap((b,j)=>{
  const d=dist(a,b);return d<=Math.max(1.2,.70*b.radius)&&a.radius>=.38*b.radius&&a.radius<=1.9*b.radius?[{i,j,d}]:[];
 })).sort((a,b)=>a.d-b.d||a.i-b.i||a.j-b.j);
 const matched=new Map(),used=new Set();
 for(const {i,j} of pairs){if(matched.has(i)||used.has(j))continue;matched.set(i,j);used.add(j);}
 const tokens=raw.map((a,i)=>({...a,label:matched.has(i)?truth[matched.get(i)].kind:0,truthIndex:matched.get(i)??null}));
 const summary={family:f.family,split:f.split,kind,expected,truth,truthFrames,patchFile,matrix,sourceFile:f[kind].file,sourceWidth:f[kind].width,sourceHeight:f[kind].height,tokens,nativeGroups,r4Groups,locks:locksOut,rasterFile,rasterScale:pageScale,glyphObservations,r123ms,r4ms,rawMs:performance.now()-rawStart,missing:truth.length-used.size,rawMC:mc.length,rawNR:nr.length,established:{mc:initial.components.filter(b=>b.kind==='mc').flatMap(b=>b.items).length,nr:initial.components.filter(b=>b.kind==='nr').flatMap(b=>b.items).length}};
 output.push(summary);
 console.log('R8C_NATIVE_EXPORT '+JSON.stringify({family:f.family,kind,tokens:tokens.length,matched:used.size,missing:summary.missing,junk:tokens.length-used.size,rawMC:mc.length,rawNR:nr.length}));
}
assert(output.some(p=>p.tokens?.length),'No actual native candidates extracted');
writeFileSync(process.argv[2],JSON.stringify(output));
