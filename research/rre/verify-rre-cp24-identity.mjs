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
const E=await import('data:text/javascript;base64,'+Buffer.from(engine.toString()+'\nexport {exteriorSignature,findRingWitness,contourScore,patch,ncc,affineField};').toString('base64'));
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
 return {id:block.id,kind:block.kind,sites:sites.length,strong:strong.length,degree,candidates,rows:details,displaced:displaced.map(r=>r.row),unobserved:unobserved.map(r=>r.row),available:Boolean(model)};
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
const manifests=JSON.parse(readFileSync(resolve(folder,'cp24-registration-manifests.json'))),rows=[];
assert.equal(manifests.length,2);
for(const {family,blank,alternate,components,cases} of manifests){
 assert.equal(cases.length,13);
 const reference=image(blank),rm=pageTransform(page,blank.corners),ref=rectify(reference,rm),alt=rectify(image(alternate),pageTransform(page,alternate.corners));
 const tiles=printTiles(ref,components),altTiles=printTiles(alt,components),cal=measureNumericalBlankInk(toGrayImage(reference),rm,components);
 const landmarks=enrollPrintedLandmarks(toGrayImage(reference),rm,page,cal);
 const plain=createMarkerlessProfile({id:'mixed-'+family,revision:1,name:'Synthetic mixed',page,components:cal});
 const enriched=createMarkerlessProfile({id:plain.id,revision:1,name:plain.name,page,components:cal,printedLandmarks:landmarks});
 for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
  const options={batch:{profileId:plain.id,revision:1},corners:mode==='manual'?f.corners:undefined};
  const base=readProfileSheet(photo,plain,options),enrolled=readProfileSheet(photo,enriched,options),corners=options.corners??proposePageCorners(photo);
  const row={family,name:f.name,mode,valid:f.valid,baseline:base.status,enriched:enrolled.status,enrichedReasons:enrolled.registration?.reasons??[],landmarks:landmarks.length};
  if(!corners||corners.length!==4){row.candidate={state:'unknown',reason:'page-corners'};rows.push(row);console.log('CP24_CASE '+JSON.stringify(row));continue;}
  const t0=performance.now(),p=rectify(photo,pageTransform(page,corners)),geometry=components.map(b=>regionEvidence(ref,p,b)),expected=tileEvidence(tiles,p),other=tileEvidence(altTiles,p);
  Object.assign(row,{geometry,expected,other,candidate:decide(geometry,expected,other),duplicate:decide(geometry,expected,other,true),researchMs:Math.round(performance.now()-t0)});
  rows.push(row);console.log('CP24_CASE '+JSON.stringify(row));
 }}
}
assert.equal(rows.length,52);
const summary={pin,enginePin,distinctCaptures:26,evaluations:52,valid:rows.filter(r=>r.valid).length,invalid:rows.filter(r=>!r.valid).length,conditions:Object.fromEntries([...new Set(rows.map(r=>r.name))].map(name=>{const a=rows.filter(r=>r.name===name);return [name,{n:a.length,baselineRead:a.filter(r=>r.baseline==='read').length,enrichedRead:a.filter(r=>r.enriched==='read').length,candidate:a.map(r=>r.candidate),geometry:a.map(r=>r.geometry?.map(b=>({id:b.id,strong:b.strong,sites:b.sites,displaced:b.displaced,unobserved:b.unobserved}))),print:a.map(r=>({expected:r.expected&&{n:r.expected.total,matched:r.expected.matched,missing:r.expected.missing,contradicted:r.expected.contradicted,loss:r.expected.loss},other:r.other&&{n:r.other.total,loss:r.other.loss}}))}];}))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP24_SUMMARY '+JSON.stringify(summary));
