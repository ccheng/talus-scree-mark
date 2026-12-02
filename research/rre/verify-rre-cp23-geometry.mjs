// RRE CP23 geometry characterization, NOT an admission or grading engine.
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
const E=await import('data:text/javascript;base64,'+Buffer.from(engine.toString()+'\nexport {exteriorSignature,findRingWitness,contourScore,patch,ncc,affineField};').toString('base64'));
const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
const {readProfileSheet}=await mod('profile-omr.js');
const {createMarkerlessProfile}=await mod('profile-authoring.js');
const {pageTransform,proposePageCorners}=await mod('markerless-registration.js');
const {project}=await mod('projective.js');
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
// Generator inverse mesh approximation: only used for scoring, never fitting.
function sourceAt(x,y,warp){
 const x0=Math.max(0,Math.min(W-1,Math.floor(x/48)*48)),y0=Math.max(0,Math.min(H-1,Math.floor(y/48)*48)),x1=Math.min(W,x0+48),y1=Math.min(H,y0+48);
 const u=(x-x0)/(x1-x0),v=(y-y0)/(y1-y0);
 const f=(a,b)=>[a-S*warp[0]*Math.sin(Math.PI*a/W)*Math.sin(2*Math.PI*b/H),b-S*warp[1]*Math.sin(2*Math.PI*a/W)*Math.sin(Math.PI*b/H)];
 const p=[f(x0,y0),f(x1,y0),f(x0,y1),f(x1,y1)],w=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v];
 return p[0].map((_,k)=>p.reduce((a,z,i)=>a+z[k]*w[i],0));
}
function oracle(x,y,warp,m){let u=x,v=y;for(let i=0;i<8;i++){const q=sourceAt(u,v,warp);u+=x-q[0];v+=y-q[1];}return project(m,u/S,v/S);}
function modelMetrics(ref,photo,mc){
 const sites=mc.flatMap((g,row)=>g.choices.map(b=>({...E.findRingWitness(photo,b,E.exteriorSignature(ref,b),{dx:0,dy:0}),row,b}))),strong=sites.filter(s=>s.score>.38);
 const models={};for(const degree of [1,2]){const pred=fit(strong,degree),cv=[],perRow=[];if(!pred)continue;
  for(let row=0;row<mc.length;row++){const a=strong.filter(s=>s.row!==row),held=strong.filter(s=>s.row===row),f=fit(a,degree);if(!f||!held.length)continue;
   const err=held.map(s=>{const p=f(s.x,s.y);return Math.hypot(p.dx-s.dx,p.dy-s.dy);});cv.push(...err);perRow.push({row,witnesses:held.length,rms:rms(err)});}
  models[degree]={pred,cv:rms(cv),held:cv.length,perRow};
 }
 const candidates=Object.entries(models).filter(([,v])=>v.held===strong.length&&v.cv!==null);
 // Prefer affine unless quadratic improves held-row RMS by at least 0.1 raster px.
 const selected=candidates.length===2?(models[2].cv+.1<models[1].cv?'2':'1'):candidates[0]?.[0];
 const labelMetrics={};
 // Printed number patches excluded from this ring-only local model. Use as corroboration, not identity.
 for(const [name,pred] of [['seed',()=>({dx:0,dy:0})],...Object.entries(models).map(([k,v])=>['poly'+k,v.pred])]){
  labelMetrics[name]=mc.map(g=>{const x=g.choices[0].x-21*S,y=g.choices[0].y,t=pred(x,y);const a=E.patch(ref,x,y,8),b=E.patch(photo,x+t.dx,y+t.dy,8);return E.ncc(a.raw,b.raw);});
 }
 return {sites,strong,models,selected,labelMetrics};
}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp23-registration-manifests.json'))),rows=[];
assert.equal(manifests.length,2);
for(const {family,blank,components,cases} of manifests){
 assert.equal(cases.length,9);
 const reference=image(blank),rm=pageTransform(page,blank.corners),ref=rectify(reference,rm),all=groups(components),mc=all.filter(g=>g.id.startsWith('MC')),b=components.find(x=>x.kind==='mc');
 const profile=createMarkerlessProfile({id:'mixed-'+family,revision:1,name:'Synthetic mixed',page,components:measureNumericalBlankInk(toGrayImage(reference),rm,components)});
 const batch={profileId:profile.id,revision:1};
 for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
  const options={batch,corners:mode==='manual'?f.corners:undefined},original=readProfileSheet(photo,profile,options),reg=original.registration??{},corners=options.corners??proposePageCorners(photo);
  const row={family,name:f.name,mode,valid:f.valid,status:original.status,reasons:reg.reasons??[],baselineMC:reg.geometry?.blocks?.find(x=>x.id===b.id)??null};
  if(!corners||corners.length!==4){rows.push(row);console.log('CP23_CASE '+JSON.stringify(row));continue;}
  const m=pageTransform(page,corners),p=rectify(photo,m),t0=performance.now(),native=E.nativeAlign(ref,p,all);
  // Full unchanged original V4 local evidence, with and without native global matching.
  const v4=E.inferV4(ref,p,all,{globalAligned:true}),v4native=native.status==='candidate'?E.inferV4(ref,native.image,all,{globalAligned:true}):null;
  const diag=modelMetrics(ref,p,mc),positions=mc.flatMap(g=>g.choices.map((c,j)=>({g,c,j})));
  const matrices={seed:(g,c)=>project(m,c.x/S,c.y/S),v4:(g,c,j)=>{const t=v4.results.find(r=>r.id===g.id).transforms[j];return project(m,(c.x+t.dx)/S,(c.y+t.dy)/S);}};
  if(v4native)matrices.nativeV4=(g,c,j)=>{const t=v4native.results.find(r=>r.id===g.id).transforms[j],x=c.x+t.dx,y=c.y+t.dy,a=native.m;return project(m,(a[0]*x+a[1]*y+a[2])/S,(a[3]*x+a[4]*y+a[5])/S);};
  const selectedMatrix=reg.refinedBlocks?.find(x=>x.id===b.id)?.matrix??reg.pageToSource??reg.diagnostics?.bestAttempt?.refinedBlocks?.find(x=>x.id===b.id)?.matrix??reg.diagnostics?.bestAttempt?.transform;
  if(selectedMatrix)matrices.sre=(g,c)=>project(selectedMatrix,c.x/S,c.y/S);
  for(const [k,v] of Object.entries(diag.models))matrices['poly'+k]=(g,c)=>{const t=v.pred(c.x,c.y);return project(m,(c.x+t.dx)/S,(c.y+t.dy)/S);};
  // Use capture's actual raster endpoint convention in oracle. Approximate center coordinates,
  // not hand-measured ground truth; no ground truth used in candidate extraction or CV.
  const om=pageTransform({...page,width:(W-1)/S,height:(H-1)/S},f.corners),warp=f.warp??[0,0];
  const errors=f.valid?Object.fromEntries(Object.entries(matrices).map(([k,fn])=>[k,rms(positions.map(({g,c,j})=>{const a=fn(g,c,j),z=oracle(c.x,c.y,warp,om);return a&&z?Math.hypot(a.x-z.x,a.y-z.y):Infinity;}))])):null;
  const cv=Object.fromEntries(Object.entries(diag.models).map(([k,v])=>[k,{rms:v.cv,held:v.held,perRow:v.perRow}]));
  // Title is intentionally independent of ring-only geometry. It is a diagnostic only.
  const titleA=E.patch(ref,180*S,47*S,35),titleB=E.patch(p,180*S,47*S,35);
  Object.assign(row,{native:{status:native.status,matches:native.matches,metrics:native.metrics??null},strong:diag.strong.length,sites:diag.sites.length,cv,selected:diag.selected??null,errors,labels:diag.labelMetrics,titleNcc:E.ncc(titleA.raw,titleB.raw),nrAlternatives:v4.identity.map(x=>({block:x.block,alternatives:x.alternatives.slice(0,1)})),researchMs:Math.round(performance.now()-t0)});
  rows.push(row);console.log('CP23_CASE '+JSON.stringify(row));
 }}
}
assert.equal(rows.length,36);
const summary={pin,enginePin,distinctCaptures:18,evaluations:36,valid:rows.filter(r=>r.valid).length,invalid:rows.filter(r=>!r.valid).length,conditions:Object.fromEntries([...new Set(rows.map(r=>r.name))].map(name=>{const a=rows.filter(r=>r.name===name);const metric=k=>{const q=a.filter(r=>Number.isFinite(r.errors?.[k]));return {n:q.length,meanRms:q.length?q.reduce((s,r)=>s+r.errors[k],0)/q.length:null};};return [name,{n:a.length,baselineRead:a.filter(r=>r.status==='read').length,errors:Object.fromEntries(['seed','sre','v4','nativeV4','poly1','poly2'].map(k=>[k,metric(k)])),selected:a.map(r=>r.selected),cv:a.map(r=>({family:r.family,mode:r.mode,affine:r.cv?.[1]?.rms??null,quadratic:r.cv?.[2]?.rms??null,maxAffineRow:Math.max(0,...(r.cv?.[1]?.perRow??[]).map(x=>x.rms)),titleNcc:r.titleNcc??null}))}];}))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP23_SUMMARY '+JSON.stringify(summary));
