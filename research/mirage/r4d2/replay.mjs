// R4-D2: actual bounded pixel searches, independently scored after proposals.
// No student images, no model changes, no automatic acceptance or lock release.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createBrowserEngine} from '../../../app/src/cp29/engine.js';
import {loadR8Models,extractObservations} from '../../../app/src/r8/discovery.js';
import {rectifiedRegion,pageScale} from '../../../app/src/psa-nr-discovery.js';
import {discoverNative as nativeMC} from '../../../app/src/psa-mc/raster.js';
import {resolveSemanticOutput} from '../../../app/src/semantic-review.js';
import {inspectEnrollmentGeometry} from '../../../app/src/markerless-registration.js';
import {validateAlbertaMapping} from '../../../app/src/alberta-nr-grid.js';
import {proposedWritingBoxes,validatedWritingBoxes} from '../../../app/src/completed-handwriting.js';
import {toGrayImage} from '../../../app/src/omr-image.js';
import {boundsOf,block} from '../../../app/src/r8/reconstruct.js';
import {mappingContract,minimumAssignment} from '../../../app/src/r8/association.js';
import {candidateConflict} from '../../../app/src/r8/arbitration.js';
import {recoverMCStrict} from '../../../app/src/r8/targeted.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const dir=resolve('tests/acceptance/m4/fixtures'),read=p=>JSON.parse(readFileSync(p,'utf8')),f=n=>read(resolve(dir,n));
const fresh=f('mirage-r4-layouts.json'),history=[...f('r8-layouts.json'),...f('cp27b-registration-manifests.json').filter(f=>/^fresh-[123]$/.test(f.family)),...['r8b','r8c','r8d','r8e','r8j'].flatMap(k=>f(k+'-layouts.json'))].filter(f=>!['train','train2','cal','cal2'].includes(f.split));
assert.equal(history.length,41);assert.equal(fresh.length,12);
const all=[...history,...fresh],pages=new Map(),rows=new Map(),ocr=new Map();
for(const base of ['historical','fresh'])for(const [name,map] of [['product-pages.json',pages],['product-evidence.json',rows]])for(const p of read(resolve(base==='historical'?'history': 'evidence',name)))map.set(p.family,p);
function scan(path){for(const d of readdirSync(path,{withFileTypes:true})){const p=resolve(path,d.name);if(d.isDirectory())scan(p);else if(/^mirage-r2-chromium-\d+\.json$/.test(d.name)){const r=read(p);assert(r.completed&&!r.externalRequests.length);for(const a of r.rows){assert(!ocr.has(a.family));ocr.set(a.family,a);}}}}
scan('ocr-history');scan('ocr-fresh');assert.equal(ocr.size,53);assert.equal(pages.size,53);assert.equal(rows.size,53);
const load=async p=>new Uint8Array(readFileSync(resolve('app/assets',p))),engine=await createBrowserEngine({load}),models=await loadR8Models(load);
const photo=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(dir,f.file)],{maxBuffer:32*1024*1024}))});
const med=a=>{const q=[...a].sort((x,y)=>x-y);return q.length?q[Math.floor(q.length/2)]:null};
const center=b=>[b.x+b.width/2,b.y+b.height/2],overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const clip=(x,y,X,Y)=>{x=Math.max(0,x);y=Math.max(0,y);X=Math.min(612,X);Y=Math.min(792,Y);return {x,y,width:X-x,height:Y-y}};
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const coords=g=>boundsOf(g.points,.25);
const goodFrames=g=>g.kind===1||g.frames?.length===4&&g.frames.every(Boolean);
function uniqueCoverage(a,b,tol){const d=a.map(p=>b.map(q=>near(p,q)));return minimumAssignment(d.map(r=>r.map(v=>v<=tol?v:1e6+v))).filter(([i,j])=>d[i][j]<=tol);}
function printedTokens(p){
 const out=[];
 for(const a of p.arms){
  if(a.arm!=='rectified-whole'&&!(a.arm==='geometry-guided'&&a.kind===1))continue;
  for(const t of a.text){const m=/^\s*(?:(NR|Response|Numeric)\s*)?([1-9][0-9]{0,2})[.)]?\s*$/i.exec(t.string);if(!m)continue;
   const kind=m[1]?2:1;if(kind===2?a.arm!=='rectified-whole':a.kind!==1)continue;
   const [x,y,X,Y]=a.bounds,[u,v,U,V]=t.bbox,point=[x+(u+U)/2000*(X-x),y+(v+V)/2000*(Y-y)],id=(kind===1?'MC':'NR')+m[2];
   if(!out.some(q=>q.id===id&&near(q.point,point)<3))out.push({id,kind,point});
  }
 }
 return out.filter(t=>out.filter(q=>q.id===t.id).length===1);
}
function associated(g,t){
 const b=coords(g),[x,y]=t.point,[cx]=center(b);
 if(g.kind!==t.kind)return false;
 return g.kind===1?x<b.x&&x>b.x-40&&Math.abs(y-center(b)[1])<=7:Math.abs(x-cx)<=b.width*.55&&y>=b.y-72&&y<=b.y+5;
}
function windows(gs,tokens,arm,locks){
 const incomplete=g=>!mappingContract(g)||!goodFrames(g)||locks.some(l=>overlap(l,coords(g)));
 const out=[],nrs=gs.filter(g=>g.kind===2&&g.points.length>=30).map(coords),w=med(nrs.map(b=>b.width))??75,h=med(nrs.map(b=>b.height))??145;
 const mcw=med(gs.filter(g=>g.kind===1&&g.points.length>=4).map(g=>coords(g).width))??65;
 function add(kind,crop,target,label,source){
  if(crop.width<15||crop.height<12||crop.width>205||crop.height>310)return;
  if(out.some(q=>q.kind===kind&&near(center(q.crop),center(crop))<6))return;
  out.push({kind,crop,target,label,source});
 }
 for(const [i,g] of gs.entries()){
  if(!incomplete(g))continue;const b=coords(g),t=tokens.filter(t=>associated(g,t));
  if(arm==='geometry'){add(g.kind,clip(b.x-8,b.y-(g.kind===2?56:25),b.x+b.width+8,b.y+b.height+8),i,null,'existing-region');}
  else if(t.length===1){
   const [x,y]=t[0].point;
   if(g.kind===2)add(2,clip(Math.min(b.x-8,x-w*.65),Math.min(b.y-56,y-10),Math.max(b.x+b.width+8,x+w*.65),Math.max(b.y+b.height+8,y+h+75)),i,t[0].id,'heading-plus-region');
   else add(1,clip(x-8,y-23,Math.max(b.x+b.width+10,x+mcw+40),y+10),i,t[0].id,'number-plus-region');
  }
 }
 if(arm==='mirage')for(const t of tokens){
  if(gs.some(g=>associated(g,t)))continue;
  const [x,y]=t.point;
  if(t.kind===2)add(2,clip(x-w*.68,y-8,x+w*.68,y+h+80),null,t.id,'unassociated-heading');
  else add(1,clip(x-8,y-24,x+mcw+48,y+11),null,t.id,'unassociated-number');
 }
 // Geometry-only gap control: adjacent observed rows with one missing pitch,
 // or evenly spaced NR peers with a gap. No OCR or expected ID consulted.
 if(arm==='geometry'){
  const mc=gs.filter(g=>g.kind===1&&g.points.length>=4).map(coords);
  for(const b of mc){
   const peers=mc.filter(c=>Math.abs(c.x-b.x)<8).sort((a,b)=>a.y-b.y),steps=peers.slice(1).map((c,j)=>c.y-peers[j].y).filter(v=>v>10&&v<45),p=med(steps);
   if(!p)continue;const next=peers.find(c=>c.y>b.y+5);
   if(next&&next.y-b.y>1.65*p&&next.y-b.y<2.35*p)add(1,clip(b.x-39,b.y+p-23,b.x+b.width+12,b.y+p+15),null,null,'row-gap');
  }
  for(const b of nrs)for(const c of nrs){const dx=center(c)[0]-center(b)[0];if(Math.abs(center(c)[1]-center(b)[1])<20&&dx>2.1*w&&dx<4*w){const x=(center(b)[0]+center(c)[0])/2;add(2,clip(x-w*.65,b.y-60,x+w*.65,b.y+h+12),null,null,'nr-gap');}}
 }
 return out.slice(0,16);
}
function nrSearch(im,matrix,gray,win){
 const {pixels,width,height}=rectifiedRegion(im,matrix,win.crop,3),q=engine.discoverNRRegion(pixels,width,height);
 if(q.status==='blocked')return {status:'blocked-printed-evidence'};
 if(q.status!=='review')return {status:'unresolved'};
 const candidates=[];
 for(const path of [q.initial,q.recovered,q.structuralFirst].filter(Boolean)){
  const m=resolveSemanticOutput(path,win.crop,3);if(!m?.semantic||m.semanticBlocked)continue;
  const slots=m.slots?.map((s,i)=>({...s,id:'NR1.'+(i+1)}));if(!slots)continue;
  const cells=slots.flatMap(s=>s.choices),points=cells.map(c=>[c.x,c.y,c.radius]);if(points.length!==42)continue;
  const b=boundsOf(points,.25),item={id:'NR1',kind:'nr',bounds:b,slots},blk={id:'nr-research',kind:'nr',bounds:b,items:[item]};
  try{validateAlbertaMapping(slots,b);}catch{continue;}
  const geo=inspectEnrollmentGeometry(gray,{page,components:[blk]},matrix).blocks[0];
  if(!geo?.verified||geo.inFrame===false||geo.extraRows||geo.relocatedChoices||geo.missingSlots)continue;
  const frames=proposedWritingBoxes(gray,{page,components:[blk]},{status:'registered',pageToSource:matrix},{robustFrame:true,extendedFrame:true});
  if(!frames||slots.some(s=>!frames[s.id]))continue;
  try{validatedWritingBoxes(frames,page,[blk]);}catch{continue;}
  const g={kind:2,id:'NR1',points,bounds:b,symbols:cells.map(c=>c.symbol),slotCounts:slots.map(s=>s.choices.length),slotIds:slots.map(s=>s.id),frames:slots.map(s=>frames[s.id])};
  if(mappingContract(g))candidates.push(g);
 }
 if(!candidates.length)return {status:'no-complete-verified-grid-and-frame'};
 const g=candidates[0];if(candidates.some(c=>c.symbols.join('')!==g.symbols.join('')||c.points.some((p,i)=>near(p,g.points[i])>1.25)))return {status:'competing-mappings'};
 return {status:'candidate',g};
}
function mcSearch(im,matrix,gray,win,obs){
 const {pixels,width,height}=rectifiedRegion(im,matrix,win.crop,pageScale),q=nativeMC(pixels,width,height,models.bank,[]),candidates=[];
 for(const row of q.rows??[]){
  if(![4,5].includes(row.points.length)||!row.observed.every(Boolean)||row.arbitration)continue;
  const points=row.points.map(([x,y])=>{const p=q.outlines.find(o=>near(o,[x,y])<.01);return p?[win.crop.x+x/pageScale,win.crop.y+y/pageScale,p[2]/pageScale]:null});
  if(points.some(p=>!p))continue;
  if(win.label&&Math.abs(center(boundsOf(points))[1]-center(win.crop)[1])>12)continue;
  const g={kind:1,points,symbols:[],bounds:boundsOf(points,.25)};
  const z=recoverMCStrict(g,im,gray,matrix,obs.glyphObservations,[],obs.wholeRing,[]);
  if(z.candidate&&mappingContract(z.candidate))candidates.push(z.candidate);
 }
 if(candidates.length!==1)return {status:candidates.length?'competing-mappings':'no-verified-row'};
 return {status:'candidate',g:candidates[0]};
}
function classify(g,gs,win,locks){
 if(locks.some(l=>overlap(l,coords(g))||g.frames?.some(f=>overlap(l,f))))return 'locked-review-only';
 if(win.target!==null){const old=gs[win.target];if(uniqueCoverage(old.points,g.points,Math.max(1.25,.65*med(g.points.map(p=>p[2])))).length!==old.points.length)return 'prior-sites-not-preserved';}
 const others=gs.filter((_,i)=>i!==win.target);
 if(others.some(o=>candidateConflict(o,g)||g.frames?.some(f=>overlap(f,coords(o))||o.frames?.some(q=>q&&overlap(f,q)))))return 'competing-existing-mapping';
 return 'review-proposal';
}
// Truth is first consulted here, after window and proposal decisions.
function score(g,ref,bad){
 const pts=ref.filter(t=>t.kind===g.kind),ids=[...new Set(pts.map(t=>t.item))];
 const hits=ids.map(id=>{const t=pts.filter(t=>t.item===id),p=t.map(q=>[q.x,q.y,q.radius]),pairs=uniqueCoverage(g.points,p,2);return {id,t,pairs,coverage:Math.min(pairs.length/g.points.length,pairs.length/p.length)}}).filter(h=>h.coverage>=.8);
 if(hits.length!==1)return {status:'outside-or-ambiguous'};
 const {id,t,pairs}=hits[0];if(bad.includes(id))return {id,status:'invalid-print'};
 let slot=-1,at=0;const slots=g.kind===2?g.slotCounts.flatMap((n,k)=>Array(n).fill(k)):[];
 const symbols=pairs.every(([i,j])=>g.symbols[i]===t[j].symbol&&(g.kind===1||slots[i]===t[j].slot));
 return {id,status:pairs.length===t.length&&pairs.length===g.points.length&&symbols&&goodFrames(g)?'complete-correct':'incomplete-or-wrong'};
}
const out=[];
for(const f of all){
 const p=pages.get(f.family),r=rows.get(f.family),gs=r.reviewGroups.filter(g=>g.points.length),locks=r.locks.map(l=>l.bounds??l),im=photo(f.blank),gray=toGrayImage(im),tokens=printedTokens(ocr.get(f.family)),obs=extractObservations(im,p.matrix,page,models.bank,models.whole);
 const snapshot=JSON.stringify([gs,locks]),arms={};
 const baseline=new Set(gs.filter(g=>mappingContract(g)&&goodFrames(g)&&!locks.some(l=>overlap(l,coords(g))||g.frames?.some(f=>overlap(l,f)))).map(g=>score(g,p.truth,p.invalidPrint)).filter(q=>q.status==='complete-correct').map(q=>q.id));
 for(const arm of ['geometry','mirage']){
  const start=performance.now(),trials=[];
  for(const win of windows(gs,tokens,arm,locks)){
   const z=win.kind===2?nrSearch(im,p.matrix,gray,win):mcSearch(im,p.matrix,gray,win,obs);
   const status=z.g?classify(z.g,gs,win,locks):z.status;
   trials.push({window:win,status,...(z.g?{candidate:z.g,score:score(z.g,p.truth,p.invalidPrint)}:{})});
  }
  // Revoke all mutually inconsistent proposals; no selection by truth.
  const proposed=trials.filter(t=>t.status==='review-proposal');const competing=proposed.filter(t=>proposed.some(u=>u!==t&&candidateConflict(u.candidate,t.candidate)));for(const t of competing)t.status='competing-new-proposals';
  const gains=[...new Set(trials.filter(t=>t.status==='review-proposal'&&t.score.status==='complete-correct'&&!baseline.has(t.score.id)).map(t=>t.score.id))];
  arms[arm]={trials,gains,ms:performance.now()-start};
 }
 assert.equal(JSON.stringify([gs,locks]),snapshot);out.push({family:f.family,partition:f.family.startsWith('mirage-r4-')?'fresh':'historical',baseline:[...baseline],arms,automaticAcceptance:false});
 writeFileSync('mirage-r4d2-results.json',JSON.stringify({rows:out}));
 console.log('MIRAGE_R4D2_PAGE '+JSON.stringify({family:f.family,baseline:baseline.size,arms:Object.fromEntries(Object.entries(arms).map(([k,a])=>[k,{trials:a.trials.length,gains:a.gains,ms:a.ms,status:a.trials.map(t=>t.status)}]))}));
}
assert.equal(out.length,53);
const summary={};for(const part of ['fresh','historical']){const rows=out.filter(r=>r.partition===part);summary[part]={pages:rows.length,baseline:rows.reduce((n,r)=>n+r.baseline.length,0),arms:{}};
 for(const arm of ['geometry','mirage']){const count={};for(const r of rows)for(const t of r.arms[arm].trials){const k=t.status+'/'+(t.score?.status??'none');count[k]=(count[k]??0)+1;}summary[part].arms[arm]={counts:count,gains:rows.reduce((n,r)=>n+r.arms[arm].gains.length,0),mcGains:rows.reduce((n,r)=>n+r.arms[arm].gains.filter(id=>id.startsWith('MC')).length,0),nrGains:rows.reduce((n,r)=>n+r.arms[arm].gains.filter(id=>id.startsWith('NR')).length,0),ms:rows.reduce((n,r)=>n+r.arms[arm].ms,0)};}
}
writeFileSync('mirage-r4d2-results.json',JSON.stringify({completed:true,summary,rows:out},null,2));console.log('MIRAGE_R4D2_SUMMARY '+JSON.stringify(summary));
