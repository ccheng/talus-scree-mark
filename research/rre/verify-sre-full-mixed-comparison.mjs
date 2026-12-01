// First full-sheet comparison: same frozen registration and MC; candidate NR mark model only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {fitGeometricPredictor} from './sre-lazy-pixel-integration.mjs';
import {augmentedTraining} from './sre-pose-augmented-training.mjs';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus} from './sre-translation-factors.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {nrFixtureSource,nrDistribution} from './sre-complete-nr-inference.mjs';
import {instrumentNRBaseline,surfacedNR,fitSurfaced} from './sre-nr-surfaced-evidence.mjs';
const root=resolve(process.argv[2]),folder=resolve(process.argv[3]),output=resolve(process.argv[4]);
const hashes={'omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')(),common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n',build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n)),marks=read('marks.js'),gray=load(read('omr-image.js'),'grayAt,toGrayImage'),api={gray,base:build(marks,'measureNumericalBlankInk,observeBubble'),shadow:build(instrumentNRBaseline(instrumentMarks(marks)),'measureNumericalBlankInk,observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt)};
const source=local('sre-cpas-evidence.mjs'),prior=json('sre-nr-surfaced-evidence-results.json'),training=prior.plans.slice(0,11).map(c=>{const f=translatedMarkCorpus(nrFixtureSource(source,c.spec))(classroomFixture,prior.seed+c.family*7919,c.family,c.condition,c.shift),x=c.shift;return surfacedNR(f,api,[x,[x[0]+.45,x[1]-.35],[x[0]-.45,x[1]+.35]]);});
const train=training.slice(0,8).flatMap(s=>s.frames.flat(2)),cal=training.slice(8).flatMap(s=>s.frames[0].flat()),model=fitSurfaced(train,cal,cpasRows,fitModel,'full',[]);
assert.equal(train.length,192);assert.equal(cal.length,24);
// Adapt extraction to general page-to-source projective matrices. Remove truth lookup entirely.
let adapter=local('sre-nr-surfaced-evidence.mjs');
const replace=(a,b)=>{assert.equal(adapter.split(a).length,2,'adapter shape');adapter=adapter.replace(a,b);};
replace('const eye=[1,0,0,0,1,0,0,0,1],ref=','const eye=f.referenceMatrix,ref=');
replace('const frames=nodes.map(xy=>{const m=[1,0,xy[0],0,1,xy[1],0,0,1];return items.map(item=>{const trace=traces.get(item.id);','const frames=nodes.map(node=>{return items.map(item=>{const m=node[item.id];if(!m)throw Error("missing item pose");const trace=traces.get(item.id);');
replace('const gt=f.truth.find(t=>t.id===slot.id),cs=','const cs=');
replace('mode:gt.mode,selected:gt.selected,legacy:-1,features','mode:"unlabelled",selected:[],legacy:-1,features');
const extract=load(adapter,'surfacedNR').surfacedNR;
const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
const {readProfileSheet}=await mod('profile-omr.js'),{createMarkerlessProfile}=await mod('profile-authoring.js'),{pageTransform}=await mod('markerless-registration.js');

const mcModel=fitGeometricPredictor(augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),json('sre-pose-augmentation-cal.json'),fitModel,cpasRows);
function image(f,dir){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(dir,f.file)],{maxBuffer:2600**2*4});assert.equal(b.length,f.width*f.height*4);return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
function mcEvidence(photo,reference,profile,referenceMatrix,poses){
 const g=gray.toGrayImage(photo),ref=gray.toGrayImage(reference),stripResearch=x=>JSON.parse(JSON.stringify(x,(k,v)=>k==='research'?undefined:v));let parity=0;
 const rows=profile.components.filter(b=>b.kind==='mc').flatMap(b=>b.items.map(i=>{
 const cs=i.choices,pitch=Math.min(...cs.flatMap((a,j)=>cs.slice(j+1).map(c=>Math.hypot(a.x-c.x,a.y-c.y))))/cs[0].radius,strip=api.spatial.backgroundStrip(pitch);
 const refs=cs.map(c=>api.spatial.samplePatch(ref,referenceMatrix,c,false));
 const fs=poses.map(p=>{const m=p.refinedBlocks?.find(x=>x.id===b.id)?.matrix??p.pageToSource;
 const features=cs.map((c,k)=>{const q=api.shadow.observeBubble(g,m,c),a=q.research;assert.deepEqual(stripResearch(q),api.base.observeBubble(g,m,c));parity++;
 const patch=api.spatial.samplePatch(g,m,c,false),v=patch&&api.spatial.completionFeatures(patch,refs[k],strip,false);
 return {s:[Number(Boolean(a)),a?.signed??0,a?.rawScore??0,c.blankInk??0,(q.quality.contrast??0)/255,q.quality.outlineSupport??0,(q.quality.background??0)/255],p:v?Array.from(v):null};});
 const observable=features.every(v=>v.s[0]===1&&v.s[4]*255>=28&&v.s[5]>=.5);
 const prob=mcModel.predict({id:i.id,nr:false,mode:'unlabelled',selected:[],legacy:-1,features});
 return {observable,prob};});
 const p=fs[0].prob.map((_,k)=>fs.reduce((a,x)=>a+x.prob[k],0)/fs.length),k=p.indexOf(Math.max(...p)),observable=fs.every(x=>x.observable),consistent=fs.every(x=>x.prob.indexOf(Math.max(...x.prob))===k&&x.prob[k]>=.95),review=!observable||!consistent||p[k]<.95||k===p.length-1;
 return {id:i.id,review,answer:review||k===0?null:cs[k-1].symbol,p:p[k],observable,consistent};
 }));
 return {rows,parity};
}
const manifests=[{family:'existing',dir:folder,manifest:JSON.parse(readFileSync(resolve(folder,'numerical-oracle.json')))}];
const fresh=JSON.parse(readFileSync(resolve(folder,'fresh-mixed-manifests.json')));
for(const entry of fresh)manifests.push({family:entry.family,dir:folder,manifest:entry});
const out=[];
for(const {family,dir,manifest:{blank,components,cases}} of manifests){
 const batch={profileId:'mixed-'+family,revision:1},reference=image(blank,dir),referenceMatrix=pageTransform(page,blank.corners),calibrated=api.base.measureNumericalBlankInk(gray.toGrayImage(reference),referenceMatrix,components),profile=createMarkerlessProfile({id:batch.profileId,revision:1,name:'Synthetic mixed',page,components:calibrated});
 for(const f of cases){const photo=image(f,dir);for(const mode of ['automatic','manual']){
 const start=performance.now(),original=readProfileSheet(photo,profile,{batch,corners:mode==='manual'?f.corners:undefined}),registrationMs=Math.round(performance.now()-start);
 if(original.status!=='read'||!f.valid){const row={family,name:f.name,mode,valid:f.valid,status:original.status,items:original.items?.length??0,registrationMs};out.push(row);console.log('MIXED_CASE '+JSON.stringify(row));continue;}
 const r=original.registration,ps=[r,...(r.consensusPoses??[])],poses=ps.map(p=>Object.fromEntries(profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.map(i=>[i.id,p.refinedBlocks?.find(x=>x.id===b.id)?.matrix??p.pageToSource]))));
 const t=performance.now(),d=extract({blank:reference,photo,profile,referenceMatrix,family:-1,condition:'unlabelled'},api,poses),mc=mcEvidence(photo,reference,profile,referenceMatrix,ps);
 const nr=d.items.map((item,i)=>{const frames=d.frames.map(a=>a[i]),prob=frames.map(a=>a.map(model.predict)),per=prob.map(a=>nrDistribution(item.slots,[a],[1])),q=nrDistribution(item.slots,prob,prob.map(()=>1/prob.length)),observable=frames.every(a=>a.every(s=>s.features.every(v=>v.s[0]===1&&v.s[4]*255>=28&&v.s[5]>=.5))),consistent=per.every(v=>v.best===q.best&&v.bestP>=.95),review=!observable||!consistent||q.bestP<.95;return {id:item.id,answer:review?null:q.best,review,p:q.bestP,observable,consistent,invalidMass:q.invalidFormatMass,exceptionMass:q.exceptionMass};});
 const items=[...mc.rows,...nr].map(x=>{const orig=original.items.find(y=>y.id===x.id);assert.ok(orig);return {kind:orig.kind,id:x.id,truth:f.truth[x.id],unsafe:Boolean(f.review?.[x.id]),original:{answer:orig.rawText??null,review:orig.review},candidate:x,guarded:{answer:orig.review?null:x.answer,review:orig.review||x.review}};});
 const row={family,name:f.name,mode,valid:f.valid,status:original.status,registrationMs,markMs:Math.round(performance.now()-t),parity:mc.parity+d.counts.poseBubbleParity,mcParity:mc.parity,items};out.push(row);console.log('MIXED_CASE '+JSON.stringify(row));
 }}
}
function score(rows){
 const result={registered:0,validScans:0,wrongLayoutRetake:0,wrongLayoutRead:0,wrongLayoutOther:0,methods:{}};
 for(const m of ['original','candidate','guarded'])result.methods[m]={mc:{correct:0,wrong:0,review:0,unsafeWithheld:0,unsafeAccepted:0},nr:{correct:0,wrong:0,review:0,unsafeWithheld:0,unsafeAccepted:0},wholeExact:0,wholeEligible:0};
 for(const r of rows){if(!r.valid){result[r.status==='retake'?'wrongLayoutRetake':r.status==='read'?'wrongLayoutRead':'wrongLayoutOther']++;continue;}result.validScans++;if(r.status!=='read')continue;result.registered++;
 for(const m of ['original','candidate','guarded']){const a=result.methods[m];let exact=true;for(const i of r.items){const q=i[m],s=a[i.kind],k=i.unsafe?(q.review?'unsafeWithheld':'unsafeAccepted'):q.review?'review':q.answer===i.truth?'correct':'wrong';s[k]++;if(k!=='correct')exact=false;}if(!r.items.some(i=>i.unsafe)){a.wholeEligible++;a.wholeExact+=Number(exact);}}
 }return result;
}
const summary={all:score(out),families:Object.fromEntries(manifests.map(x=>[x.family,score(out.filter(r=>r.family===x.family))])),parity:out.filter(r=>Array.isArray(r.items)).reduce((a,r)=>a+r.parity,0),mcParity:out.filter(r=>Array.isArray(r.items)).reduce((a,r)=>a+r.mcParity,0)};
writeFileSync(output,JSON.stringify({summary,rows:out},null,2)+'\n');console.log('MIXED_SUMMARY '+JSON.stringify(summary));
