// CP24 research-only identity and geometry hypotheses; no grading or product authorization.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [root,folder,output]=process.argv.slice(2).map(x=>resolve(x));
const pin='6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913',enginePin='1cb98649710a15045bab9fbaa6d82ca85bea131c';
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin);
const engine=readFileSync(new URL('./engine.mjs',import.meta.url));
assert.equal(createHash('sha1').update('blob '+engine.length+'\0').update(engine).digest('hex'),enginePin);
const E=await import('data:text/javascript;base64,'+Buffer.from(engine.toString()+'\nexport {exteriorSignature,findRingWitness,contourScore,patch,ncc,affineField,addedInk};').toString('base64'));
const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
const {readProfileSheet}=await mod('profile-omr.js');
const {createMarkerlessProfile}=await mod('profile-authoring.js');
const {pageTransform,proposePageCorners}=await mod('markerless-registration.js');
const {project}=await mod('projective.js');
const {enrollPrintedLandmarks}=await mod('printed-landmarks.js');
const {measureNumericalBlankInk}=await mod('marks.js');
const {toGrayImage,grayAt}=await mod('omr-image.js');
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},S=2.5,W=1530,H=1980;
function image(f){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:2600**2*4});assert.equal(b.length,f.width*f.height*4);return{id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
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

import {extractLearned,priors,ablationInfo} from './cp26-evidence-adapter.mjs';
import {adaptPrior,reweight as rwPrior} from './cp26-generative-ablation.mjs';
import {nrDistribution,validNR} from './sre-complete-nr-inference.mjs';
import {fastSetDistribution} from './fast-set-distribution.mjs';
const names=['G_scalar','G_rich','L_scalar','L_rich'];
const ablationMethods=names.flatMap(k=>[k,k+'_EM']);
import {observe as causalObserve,fitSheet as causalFit} from './cp26b-causal-likelihood.mjs';
const causalNames=['P_scalar','P_scalar_EM','P_rich','P_rich_EM'];
import {evidence as nrEvidence,fitPrior as nrFitPrior,decode as nrDecode,decision as nrDecision} from './cp27a-structured-nr.mjs';
const nrNames=['NR_fixed','NR_EM','NR_slot_EM','Hybrid_B','Hybrid_logistic'];
import {loadSymbolic,discovery,enrollSymbolic,inspectSymbolic,handPolicy,raster} from './cp27b-symbolic-evidence.mjs';
const api=await loadSymbolic(root),symbolicNames=['NR_lines','NR_glyphs','NR_structure','NR_handVeto','NR_handCorroborated','NR_all'];
const methods=['NR_fixed','NR_EM','Hybrid_B','Hybrid_logistic',...symbolicNames],threshold=.95;
function groupDefs(components){return components.flatMap(b=>b.items.flatMap(i=>i.kind==='mc'?[{id:i.id,kind:'mc',block:b.id,choices:i.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S,symbol:c.symbol}))}]:i.slots.map(s=>({id:s.id,kind:'nr',block:b.id,choices:s.choices.map(c=>({x:c.x*S,y:c.y*S,r:c.radius*S,symbol:c.symbol}))}))));}
function matrixAt(m,dx,dy){return [m[0],m[1],m[2]+m[0]*dx+m[1]*dy,m[3],m[4],m[5]+m[3]*dx+m[4]*dy,m[6],m[7],m[8]+m[6]*dx+m[7]*dy];}
function mapsFor(components,geometry,m){
 return [0,1].map(k=>Object.fromEntries(components.flatMap(b=>{
  const g=geometry.find(x=>x.id===b.id),pred=g.models[k===0?g.degree-1:2-g.degree]??g.predict;
  if(!pred)throw Error('no candidate pose');
  return b.items.map(i=>[i.id,c=>{const t=pred(c.x*S,c.y*S);return matrixAt(m,t.dx/S,t.dy/S);}]);
 })));
}
const classP=p=>[p[0],p.slice(1,-1).reduce((s,v)=>s+v,0),p.at(-1)];
const normalize=a=>{const s=a.reduce((n,v)=>n+v,0);return a.map(v=>v/s);};
const reweight=(p,old,now)=>normalize(p.map((v,i)=>v*now[i===0?0:i===p.length-1?2:1]/old[i===0?0:i===p.length-1?2:1]));
function adapt(groups,kind){
 const prior=priors[kind];let w=prior.slice();
 for(let it=0;it<20;it++){
  const total=prior.map(v=>20*v);
  for(const g of groups){const p=classP(g.frames[0].prob),q=normalize(p.map((v,k)=>v*w[k]/prior[k]));for(let k=0;k<3;k++)total[k]+=q[k];}
  const next=normalize(total),delta=Math.max(...next.map((v,k)=>Math.abs(v-w[k])));w=next;if(delta<1e-5)break;
 }
 return w;
}
function exactMultiple(scores,p){
 // Conditional multi-set shape only; preserve learned class masses.
 // Avoid multiplying correlated ink likelihoods. No grade for a multi.
 const d=fastSetDistribution(scores,{sigma:.025,center:0});
 let total=0,top=0;for(let k=1;k<d.length;k++)if((k&(k-1))!==0){total+=d[k];if(d[k]>d[top]||top===0)top=k;}
 return {mask:top,conditional:total?d[top]/total:0,posterior:total?p.at(-1)*d[top]/total:0};
}
function learnedDecision(item,frames){
 const ok=item.groups.every(g=>g.frames.every(f=>f.observable));
 if(item.kind==='mc'){
  const p=frames[0][0],q=frames[1][0],a=p.indexOf(Math.max(...p)),b=q.indexOf(Math.max(...q)),conf=Math.min(p[a],q[b]),review=!ok||a!==b||conf<threshold||a===p.length-1;
  return {answer:review||a===0?null:item.groups[0].choices[a-1].symbol,review,p:conf};
 }
 const slots=item.groups.map(g=>({choices:g.choices})),p=frames.map(a=>nrDistribution(slots,[a],[1])),q=nrDistribution(slots,frames,[.5,.5]),conf=Math.min(q.bestP,...p.map(v=>v.bestP)),review=!ok||p.some(v=>v.best!==q.best)||conf<threshold;
 return {answer:review?null:q.best,review,p:conf,exception:q.exceptionMass,invalid:q.invalidFormatMass};
}
function originalEM(ref,p,defs){
 const initial=E.inferV4(ref,p,defs,{globalAligned:true});
 const out=E.adaptiveResponse(initial,{sigmaFloor:.018,blank:.90});
 return {rows:out.results,weights:out.weights};
}
function emDecision(item,byId){
 const rows=item.groups.map(g=>byId.get(g.id)),symbols=rows.map((r,i)=>r.state==='blank'?' ':r.state==='single'?item.groups[i].choices[r.index].symbol:null);
 const review=symbols.includes(null)||(item.kind==='nr'&&!validNR(symbols.join('')));
 return {answer:review?null:item.kind==='mc'?(symbols[0]===' '?null:symbols[0]):symbols.join(''),review,p:Math.min(...rows.map(r=>r.modelProbability))};
}
// Frozen reference-v1 MC evidence policy, applied at the candidate poses.
// No fitted threshold and no NR change. Require agreement, not merely absence of weak-mark status.
const {thresholds:legacyThresholds}=await mod('marks.js');
function legacyMC(group){
 return group.frames.map(f=>{
  const a=f.rawScores.map((v,j)=>({v,j})).sort((x,y)=>y.v-x.v),best=a[0],runner=a[1];
  const t=legacyThresholds;
  if(!f.observable)return {review:true,reason:'unobservable',scores:f.rawScores};
  if(runner.v>=t.minimumClearFill)return {review:true,reason:'multiple',scores:f.rawScores};
  if(best.v<=t.maximumBlankFill)return {review:false,answer:null,scores:f.rawScores};
  if(best.v>=t.minimumClearFill&&runner.v<=t.maximumRivalFill&&best.v-runner.v>=t.minimumSeparation)
   return {review:false,answer:group.choices[best.j].symbol,scores:f.rawScores};
  return {review:true,reason:'ambiguous',scores:f.rawScores};
 });
}
function guard(q,legacy){
 if(!legacy)return q;
 const agree=legacy.every(v=>!v.review&&v.answer===q.answer);
 return agree&&!q.review?q:{...q,answer:null,review:true,legacy};
}
function baselineDecision(i){return i?{answer:i.rawText??null,review:i.review}:null;}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'))),rows=[],discoveryResults=[];
assert.equal(manifests.length,3);
for(const {family,blank,alternate,components,cases} of manifests){
 assert.equal(cases.length,11);
 const reference=image(blank),rm=pageTransform(page,blank.corners),ref=rectify(reference,rm),alt=rectify(image(alternate),pageTransform(page,alternate.corners)),defs=groupDefs(components);
 const tiles=printTiles(ref,components),altTiles=printTiles(alt,components),cal=measureNumericalBlankInk(toGrayImage(reference),rm,components),landmarks=enrollPrintedLandmarks(toGrayImage(reference),rm,page,cal);
 const rasterRef=raster(ref),nrBlocks=components.filter(b=>b.kind==='nr'),enrolled=new Map(nrBlocks.map(b=>[b.id,enrollSymbolic(ref,b,S,E,api,rasterRef)]));
 for(const b of nrBlocks){const z={family,...discovery(ref,b,S,E,api)};discoveryResults.push(z);console.log('CP27B_DISCOVERY '+JSON.stringify(z));}
 const profile=createMarkerlessProfile({id:'mixed-'+family,revision:1,name:'Synthetic mixed',page,components:cal,printedLandmarks:landmarks});
 for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
  const options={batch:{profileId:profile.id,revision:1},corners:mode==='manual'?f.corners:undefined},t0=performance.now(),base=readProfileSheet(photo,profile,options),baselineMs=performance.now()-t0,corners=options.corners??proposePageCorners(photo);
  const row={family,name:f.name,mode,valid:f.valid,baseline:base.status,baselineMs:Math.round(baselineMs),admitted:Object.fromEntries(methods.map(k=>[k,false])),items:[]};
  const template=components.flatMap(b=>b.items.map(i=>({id:i.id,kind:i.kind})));
  const finish=(decisions={})=>{
   // Truth only enters after admission/recognition.
   row.items=template.map(i=>({id:i.id,kind:i.kind,truth:f.truth?.[i.id]??null,unsafe:Boolean(f.review?.[i.id]),handTruth:f.handwriting?.[i.id]??null,handConflict:f.conflict?.includes(i.id)??false,...(decisions[i.id]??Object.fromEntries(methods.map(k=>[k,null])))}));
   rows.push(row);console.log('CP27B_CASE '+JSON.stringify(row));
  };
  if(!corners||corners.length!==4){row.identity={state:'unknown',reason:'page-corners'};finish();continue;}
  const start=performance.now(),m=pageTransform(page,corners),p=rectify(photo,m),geo=components.map(b=>regionEvidence(ref,p,b)),expected=tileEvidence(tiles,p),other=tileEvidence(altTiles,p),identity=decide(geo,expected,other);
  row.identity=identity;row.geometryMs=Math.round(performance.now()-start);
  row.geometry=geo.map(b=>({id:b.id,degree:b.degree,strong:b.strong,sites:b.sites,displaced:b.displaced,unobserved:b.unobserved}));
  if(identity.state!=='consistent'){finish();continue;}
  for(const k of methods)row.admitted[k]=true;
  const tsymbolic=performance.now(),rasterPhoto=raster(p),symbolic=new Map(nrBlocks.map(b=>[b.items[0].id,inspectSymbolic(ref,p,b,geo.find(g=>g.id===b.id),enrolled.get(b.id),S,E,api,rasterPhoto)]));
  row.symbolicMs=Math.round(performance.now()-tsymbolic);
  const badLine=[...symbolic.values()].some(v=>v.contradictLine),badGlyph=[...symbolic.values()].some(v=>v.contradictGlyph);
  if(badLine)row.admitted.NR_lines=false;
  if(badGlyph)row.admitted.NR_glyphs=false;
  if(badLine||badGlyph)for(const k of ['NR_structure','NR_all'])row.admitted[k]=false;

  const tb=performance.now(),em=originalEM(ref,p,defs),byId=new Map(em.rows.map(r=>[r.id,r]));
  row.emWeights=em.weights;row.emMs=Math.round(performance.now()-tb);
  const tc=performance.now(),learned=extractLearned(photo,reference,profile,rm,mapsFor(components,geo,m)),all=learned.items.flatMap(i=>i.groups.map(g=>({...g,kind:i.kind})));
  row.learnedMs=Math.round(performance.now()-tc);row.parity=learned.parity;
  const td=performance.now(),weights=Object.fromEntries(['mc','nr'].map(k=>[k,adapt(all.filter(g=>g.kind===k),k)]));row.adaptiveWeights=weights;
  // Matched-geometry original RRE scalar likelihood, separately for both poses.
  const matched=[0,1].map(k=>{
   const groups=defs.map(g=>{const geom=geo.find(x=>x.id===g.block),pred=geom.models[k===0?geom.degree-1:2-geom.degree]??geom.predict;
    return {id:g.id,scores:g.choices.map(c=>E.addedInk(ref,p,c,pred(c.x,c.y)).delta)};
   });
   const r=E.adaptiveResponse({results:groups},{sigmaFloor:.018,blank:.90});
   return new Map(r.results.map(q=>[q.id,q]));
  });
  // Causal physical observations on the exact candidate geometric alternatives.
  const tphys=performance.now(),physical=[0,1].map(k=>{
   const groups=defs.map(g=>{const geom=geo.find(x=>x.id===g.block),pred=geom.models[k===0?geom.degree-1:2-geom.degree]??geom.predict;
    return {id:g.id,kind:g.kind,features:g.choices.map(c=>causalObserve(ref,p,c,pred(c.x,c.y),E.sample))};
   });
   const models={};
   for(const name of causalNames){
    const rich=name.includes('rich'),adaptive=name.endsWith('_EM');
    const fitted=['mc','nr'].map(kind=>causalFit(groups.filter(g=>g.kind===kind),rich,adaptive));
    models[name]={prob:new Map(fitted.flatMap(f=>[...f.prob])),noise:fitted.map(f=>f.noise),weights:fitted.map(f=>f.weights)};
   }
   return models;
  });
  row.physicalMs=Math.round(performance.now()-tphys);
  const tn=performance.now(),structured=[0,1].map(k=>{
   const model=physical[k].P_rich_EM,es=learned.items.filter(i=>i.kind==='nr').map(i=>nrEvidence(i,i.groups.map(g=>model.prob.get(g.id)),model.weights[1]));
   const fixed=nrFitPrior(es,false),adapted=nrFitPrior(es,true);
   return {fixed,adapted,byId:new Map(es.map(e=>[e.id,e]))};
  });
  row.structuredMs=Math.round(performance.now()-tn);
  row.structuredPriors=structured.map(x=>({fixed:x.fixed,adapted:x.adapted}));

  row.physicalModels=physical.map(frame=>Object.fromEntries(causalNames.map(n=>[n,{noise:frame[n].noise,weights:frame[n].weights}])));
  // Estimate class priors from first pose on each admitted sheet; no labels.
  const aw=Object.fromEntries(['mc','nr'].map(kind=>[kind,Object.fromEntries(names.map(name=>[name,adaptPrior(all.filter(g=>g.kind===kind).map(g=>g.frames[0].ablation[name]),ablationInfo[kind][name].prior)]))]));
  row.ablationWeights=aw;
  const decisions={};
  for(const item of learned.items){
   const frames=[0,1].map(k=>item.groups.map(g=>g.frames[k].prob)),adapted=frames.map(a=>a.map(q=>reweight(q,priors[item.kind],weights[item.kind])));
   const diagnostics=item.groups.map((g,j)=>{
    const def=defs.find(x=>x.id===g.id),model=geo.find(x=>x.id===def.block).predict;
    const scores=def.choices.map(c=>E.addedInk(ref,p,c,model(c.x,c.y)).delta);
    return exactMultiple(scores,adapted[0][j]);
   });
   const B=emDecision(item,byId),C=learnedDecision(item,frames),D={...learnedDecision(item,adapted),multipleSets:diagnostics},legacy=item.kind==='mc'?legacyMC(item.groups[0]):null;
   const bm=matched.map(q=>emDecision(item,q)),Bmatched=bm.every(q=>!q.review&&q.answer===bm[0].answer)?bm[0]:{answer:null,review:true,p:Math.min(...bm.map(q=>q.p))};
   const ab={};
   for(const name of names){
    const f=[0,1].map(k=>item.groups.map(g=>g.frames[k].ablation[name]));
    ab[name]=learnedDecision(item,f);
    ab[name+'_EM']=learnedDecision(item,f.map(a=>a.map(q=>rwPrior(q,ablationInfo[item.kind][name].prior,aw[item.kind][name]))));
   }
   for(const name of causalNames){
    ab[name]=learnedDecision(item,[0,1].map(k=>item.groups.map(g=>physical[k][name].prob.get(g.id))));
   }
   if(item.kind==='mc'){
    for(const name of nrNames)ab[name]=ab.P_rich_EM;
   }else{
    for(const [name,prior] of [['NR_fixed','fixed'],['NR_EM','adapted']]){
     ab[name]=nrDecision(item,structured.map(x=>nrDecode(x.byId.get(item.id),x[prior])),threshold);
    }
    // Distinguish accumulated response uncertainty from individual slot ambiguity.
    // Diagnostic comparator: same .95 cutoff per slot, not a .95 whole-word claim.
    const ps=[0,1].map(k=>item.groups.map(g=>physical[k].P_rich_EM.prob.get(g.id)));
    const words=ps.map(row=>row.map((p,j)=>{const k=p.indexOf(Math.max(...p));return k===p.length-1||p[k]<threshold?null:k===0?' ':item.groups[j].choices[k-1].symbol;}));
    const ok=item.groups.every(g=>g.frames.every(f=>f.observable)),word=words[0].join(''),review=!ok||words.some(w=>w.includes(null)||w.join('')!==word)||!validNR(word);
    ab.NR_slot_EM={answer:review?null:word,review,p:Math.min(...ps.flat().map(p=>Math.max(...p)))};
    ab.Hybrid_B=B;ab.Hybrid_logistic=ab.L_rich_EM;
    ab.NR_EM.slotConfidence=ps.map(row=>row.map(p=>Math.max(...p)));
    ab.NR_EM.slotMAP=ps.map(row=>row.map(p=>p.indexOf(Math.max(...p))));
   }
   if(item.kind==='mc'){
    for(const k of symbolicNames)ab[k]=ab.NR_fixed;
   }else{
    const z=symbolic.get(item.id),hand=handPolicy(ab.NR_fixed,item,z);
    for(const k of ['NR_lines','NR_glyphs','NR_structure'])ab[k]=ab.NR_fixed;
    ab.NR_handVeto=hand.veto;ab.NR_handCorroborated=hand.corroborated;ab.NR_all=hand.corroborated;
    ab.symbolic={lines:z.lines,qualified:z.qualified,failures:z.failures,contradictLine:z.contradictLine,glyphs:z.glyphs,byRow:z.byRow,contradictGlyph:z.contradictGlyph,hand:hand.obs,handWord:hand.word,handConflict:hand.conflict,handAgree:hand.agree,rescued:hand.rescue};
   }
   decisions[item.id]=Object.fromEntries([...methods,'symbolic'].map(k=>[k,ab[k]]));

  }
  row.adaptiveMs=Math.round(performance.now()-td);finish(decisions);
 }}
}
assert.equal(rows.length,66);
function score(data){
 const out={};for(const k of methods){
  const z={validScans:0,validAdmitted:0,invalidScans:0,invalidAdmitted:0,wholeEligible:0,wholeExact:0,mc:{correct:0,wrong:0,review:0,notAdmitted:0,unsafeWithheld:0,unsafeAccepted:0},nr:{correct:0,wrong:0,review:0,notAdmitted:0,unsafeWithheld:0,unsafeAccepted:0}};
  for(const r of data){
   if(!r.valid){z.invalidScans++;z.invalidAdmitted+=Number(r.admitted[k]);continue;}
   z.validScans++;z.validAdmitted+=Number(r.admitted[k]);let exact=true,eligible=!r.items.some(i=>i.unsafe);
   if(eligible)z.wholeEligible++;
   for(const i of r.items){const q=i[k],s=z[i.kind];let result;
    if(i.unsafe)result=q&&!q.review?'unsafeAccepted':'unsafeWithheld';
    else if(!r.admitted[k]||!q)result='notAdmitted';
    else if(q.review)result='review';
    else result=q.answer===i.truth?'correct':'wrong';
    s[result]++;if(result!=='correct')exact=false;
   }if(eligible&&exact)z.wholeExact++;
  }out[k]=z;
 }return out;
}
const summary={pin,enginePin,trainingPriors:priors,distinctCaptures:33,evaluations:66,discoveryResults,ablationInfo,all:score(rows),families:Object.fromEntries(manifests.map(m=>[m.family,score(rows.filter(r=>r.family===m.family))])),conditions:Object.fromEntries([...new Set(rows.map(r=>r.name))].map(name=>[name,score(rows.filter(r=>r.name===name))]))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP27B_SUMMARY '+JSON.stringify(summary));
