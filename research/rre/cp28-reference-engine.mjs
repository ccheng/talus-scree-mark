// CP28 research-only reference engine, adapted from CP27b verified geometry and identity code.
// No fixture labels, answer key, acceptance-policy mutation or production dependencies.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {observe as causalObserve,fitSheet as causalFit} from './cp26b-causal-likelihood.mjs';
import {evidence as nrEvidence,fitPrior as nrFitPrior,decode as nrDecode,decision as nrDecision} from './cp27a-structured-nr.mjs';
import {loadSymbolic,enrollSymbolic,inspectSymbolic,handPolicy,raster} from './cp27b-symbolic-evidence.mjs';
export const pin='6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913',enginePin='1cb98649710a15045bab9fbaa6d82ca85bea131c';
export async function createReferenceEngine(root){
 root=resolve(root);
 assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin);
 const engine=readFileSync(new URL('./engine.mjs',import.meta.url));
 const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 assert.equal(blob(engine),enginePin);
 const E=await import('data:text/javascript;base64,'+Buffer.from(engine.toString()+'\nexport {exteriorSignature,findRingWitness,contourScore,patch,ncc,affineField,addedInk};').toString('base64'));
 const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
 const {pageTransform,proposePageCorners}=await mod('markerless-registration.js'),{project}=await mod('projective.js'),{toGrayImage,grayAt}=await mod('omr-image.js');
 const {structuralProposal}=await mod('psa-nr/structural-recovery.js');
 const api=await loadSymbolic(root);
 const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},S=2.5,W=1530,H=1980;
 const verified=(p,h)=>{const q=readFileSync(resolve(root,'app/src',p));assert.equal(blob(q),h,p);return q.toString('utf8');};
 const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
 const common=strip(verified('omr-image.js','8438fdccd6226b4dbec0d6f285d76fb541f94640'))+'\n'+strip(verified('projective.js','b8909ccf9ef1e474a9b6ce409bceaf03d5c35961'))+'\n';
 const marks=verified('marks.js','10a78f15c02714cbb0281705d2dedbb9854df2ee');
 const {observeBubble,measureNumericalBlankInk}=Function(common+strip(instrumentMarks(marks))+'\nreturn {observeBubble,measureNumericalBlankInk};')();
function rectify(photo,m){const g=toGrayImage(photo),pixels=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=project(m,x/S,y/S),v=q?grayAt(g,q.x,q.y):NaN;pixels[y*W+x]=Number.isFinite(v)?v/255:1;}return {width:W,height:H,pixels};}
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
 const choices=block.items.flatMap(i=>i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices)).map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S}));
 const levels=[...new Set(choices.map(c=>c.y))].sort((a,b)=>a-b);
 const rows=levels.map(y=>choices.filter(c=>Math.abs(c.y-y)<.001));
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
 const writable=components.filter(b=>b.kind==='nr').flatMap(b=>b.writingBoxes??[]).map(b=>({x:b.x*S,y:b.y*S,w:b.width*S,h:b.height*S}));
 const out=[];
 for(let y=60;y<H-60;y+=36)for(let x=65;x<W-65;x+=72){
  const w=96,h=48,left=x-w/2,top=y-h/2;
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
function tileEvidence(tiles,photo){
 const rows=tiles.map(t=>{
  const sample=(dx,dy)=>{const a=[];for(let j=-t.h/2;j<t.h/2;j+=3)for(let i=-t.w/2;i<t.w/2;i+=3)a.push(E.sample(photo,t.x+i+dx,t.y+j+dy));return a;};
  let best={ncc:-1,dx:0,dy:0,ink:0};
  const search=(dx,dy)=>{const q=sample(dx,dy),ncc=E.ncc(t.samples,q),ink=q.filter(v=>v<.65).length/q.length;if(ncc>best.ncc)best={ncc,dx,dy,ink};};
  for(let dy=-10;dy<=10;dy+=2)for(let dx=-10;dx<=10;dx+=2)search(dx,dy);
  const coarse={...best};for(let dy=coarse.dy-1;dy<=coarse.dy+1;dy++)for(let dx=coarse.dx-1;dx<=coarse.dx+1;dx++)search(dx,dy);
  const state=best.ink<t.ink*.3?'missing':best.ncc>=.72?'matched':'contradicted';
  return {x:t.x,y:t.y,band:t.band,referenceInk:t.ink,...best,state};
 });
 const matched=rows.filter(r=>r.state==='matched'),missing=rows.filter(r=>r.state==='missing'),contradicted=rows.filter(r=>r.state==='contradicted');
 return {total:rows.length,matched:matched.length,missing:missing.length,contradicted:contradicted.length,loss:mean(rows.map(r=>r.state==='missing'?1:1-r.ncc)),bands:[...new Set(rows.map(r=>r.band))].map(b=>({band:b,total:rows.filter(r=>r.band===b).length,matched:matched.filter(r=>r.band===b).length,missing:missing.filter(r=>r.band===b).length,contradicted:contradicted.filter(r=>r.band===b).length})),rows};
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
 function enroll({reference,corners,components,alternate=null,alternateCorners=null}){
  if(!Array.isArray(corners)||corners.length!==4||!Array.isArray(components)||!components.length)throw Error('confirmed geometry required');
  const rm=pageTransform(page,corners),ref=rectify(reference,rm),tiles=printTiles(ref,components),altTiles=alternate?printTiles(rectify(alternate,pageTransform(page,alternateCorners)),components):[];
  const calibrated=measureNumericalBlankInk(toGrayImage(reference),rm,components);
  const nrBlocks=components.filter(b=>b.kind==='nr'),rasterRef=raster(ref),symbolic=new Map(nrBlocks.map(b=>[b.id,enrollSymbolic(ref,b,S,E,api,rasterRef)]));
  return {rm,ref,tiles,altTiles,components,calibrated,nrBlocks,symbolic,defs:groupDefs(components)};
 }
 function recognize(enrollment,photo,{corners=null,handwriting=false}={}){
  const {ref,tiles,altTiles,components,calibrated,nrBlocks,symbolic,defs}=enrollment;
  corners=corners??proposePageCorners(photo);
  if(!corners||corners.length!==4)return {status:'retake',reason:'page-corners',items:[]};
  const m=pageTransform(page,corners),p=rectify(photo,m),geo=components.map(b=>regionEvidence(ref,p,b)),expected=tileEvidence(tiles,p),other=tileEvidence(altTiles,p),identity=decide(geo,expected,other);
  const geometry=geo.map(({predict,models,...g})=>g),provenance={identity,geometry,expected,other};
  if(identity.state!=='consistent')return {status:'retake',reason:identity.reason,provenance,items:[]};
  const symbolicAPI=handwriting?api:{...api,hand:()=>null};
  const rasterPhoto=raster(p),sym=new Map(nrBlocks.map(b=>[b.items[0].id,inspectSymbolic(ref,p,b,geo.find(g=>g.id===b.id),symbolic.get(b.id),S,E,symbolicAPI,rasterPhoto)]));
  const symbolChecks=[...sym.values()].map(({hand,...s})=>s);
  provenance.symbolic=symbolChecks;
  if(symbolChecks.some(s=>s.contradictLine||s.contradictGlyph))return {status:'retake',reason:'structural-symbolic-contradiction',provenance,items:[]};
  const maps=mapsFor(components,geo,m),gphoto=toGrayImage(photo);
  const items=calibrated.flatMap(b=>b.items.map(i=>({id:i.id,kind:i.kind,groups:(i.kind==='mc'?[i]:i.slots).map(g=>({id:g.id,choices:g.choices,frames:maps.map(map=>{
   const obs=g.choices.map(c=>observeBubble(gphoto,map[i.id](c),c));
   return {observable:obs.every(q=>Boolean(q.research)&&q.quality.contrast>=28&&q.quality.outlineSupport>=.5),rawScores:obs.map(q=>q.research?.rawScore??0)};
  })}))})));
  const physical=[0,1].map(k=>{
   const groups=defs.map(g=>{const geom=geo.find(x=>x.id===g.block),pred=geom.models[k===0?geom.degree-1:2-geom.degree]??geom.predict;
    return {id:g.id,kind:g.kind,features:g.choices.map(c=>causalObserve(ref,p,c,pred(c.x,c.y),E.sample))};});
   const fitted=['mc','nr'].map(kind=>groups.some(g=>g.kind===kind)?causalFit(groups.filter(g=>g.kind===kind),true,true):null);
   return {prob:new Map(fitted.filter(Boolean).flatMap(f=>[...f.prob])),weights:fitted.map(f=>f?.weights),noise:fitted.map(f=>f?.noise)};
  });
  const nr=items.filter(i=>i.kind==='nr');
  const structured=physical.map(model=>{const es=nr.map(i=>nrEvidence(i,i.groups.map(g=>model.prob.get(g.id)),model.weights[1]));return {prior:nrFitPrior(es,false),byId:new Map(es.map(e=>[e.id,e]))};});
  provenance.models=physical.map(({prob,...v})=>v);
  return {status:'research-read',provenance,items:items.map(item=>{
   let q;
   if(item.kind==='mc'){
    const ps=physical.map(f=>f.prob.get(item.groups[0].id)),[a,b]=ps.map(p=>p.indexOf(Math.max(...p))),conf=Math.min(ps[0][a],ps[1][b]),review=!item.groups[0].frames.every(f=>f.observable)||a!==b||conf<.95||a===ps[0].length-1;
    q={answer:review||a===0?null:item.groups[0].choices[a-1].symbol,review,p:conf,poses:ps};
   }else q=nrDecision(item,structured.map(x=>nrDecode(x.byId.get(item.id),x.prior)),.95);
   const advisory=handwriting&&item.kind==='nr'?handPolicy(q,item,sym.get(item.id)):null;
   return {id:item.id,kind:item.kind,...q,observability:item.groups.map(g=>g.frames.map(f=>f.observable)),handwriting:advisory?{word:advisory.word,observations:advisory.obs,conflict:advisory.conflict,agreement:advisory.agree}:null};
  })};
 }
 // Native full-page discovery, using the same pinned engines and asset
 // verification as the existing PSA Structured workers. All output is review-only.
 let discoveryModels;
 async function discoverPage(image,corners=null){
  corners=corners??proposePageCorners(image);
  if(!corners||corners.length!==4)return {status:'retake',reason:'page-corners',automaticAcceptance:false};
  if(!discoveryModels){
   const {loadBank,discoverNative:mc}=await mod('psa-mc/raster.js'),{loadSVM}=await mod('psa-nr/svm.js'),{discoverNative:nr}=await mod('psa-nr/verifier.js'),{rectifiedRegion,pageScale}=await mod('psa-nr-discovery.js');
   const asset=(path,sha)=>{const v=readFileSync(resolve(root,'app/assets',path));assert.equal(createHash('sha256').update(v).digest('hex'),sha,path);return v;};
   const mcMeta=JSON.parse(asset('psa-mc/glyph-bank.json','82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4'));
   const mcBank=loadBank(mcMeta,asset('psa-mc/glyph-bank.f32','7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'));
   const nrSha='d70778fe1dbea80e1219ff559dd4a5171c884655e80ab44c1b7cbb56e41149c3',meta=JSON.parse(readFileSync(resolve(root,'app/assets/psa-nr/svm-meta.json')));
   assert.equal(meta.sha256,nrSha);assert.equal(meta.count,3129);assert.equal(meta.dimension,324);assert.equal(meta.gamma,0.2624178494652779);assert.deepEqual(meta.classes,[0,1,2,3,4,5,6,7,8,9]);assert.deepEqual(meta.nSupport,[303,324,263,380,274,302,331,217,366,369]);
   discoveryModels={mc,nr,mcBank,nrModel:loadSVM(meta,asset('psa-nr/svm.f64',nrSha)),rectifiedRegion,pageScale};
  }
  const d=discoveryModels,{pixels,width,height}=d.rectifiedRegion(image,pageTransform(page,corners),{x:0,y:0,...page},d.pageScale);
  const nr=d.nr(pixels,width,height,d.nrModel,{referenceWidth:Math.min(width,height)});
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
 return {discoverPage,discoverNRRegion,enroll,recognize};
}
