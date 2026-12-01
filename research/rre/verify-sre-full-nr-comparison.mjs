// First full-sheet comparison: same frozen registration and MC; candidate NR mark model only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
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
const {blank,components,cases}=JSON.parse(readFileSync(resolve(folder,'numerical-oracle.json'))),page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},batch={profileId:'numerical-photo-regression',revision:1};
function image(f){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:2400**2*4});assert.equal(b.length,f.width*f.height*4);return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
const reference=image(blank),referenceMatrix=pageTransform(page,blank.corners),calibrated=api.base.measureNumericalBlankInk(gray.toGrayImage(reference),referenceMatrix,components),profile=createMarkerlessProfile({id:batch.profileId,revision:1,name:'Synthetic mixed',page,components:calibrated}),rows=[];
const stats={original:{correct:0,wrong:0,review:0,unsafeAccepted:0},candidate:{correct:0,wrong:0,review:0,unsafeAccepted:0},guarded:{correct:0,wrong:0,review:0,unsafeAccepted:0}};
for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
 const t=performance.now(),original=readProfileSheet(photo,profile,{batch,corners:mode==='manual'?f.corners:undefined}),registrationMs=Math.round(performance.now()-t);
 if(original.status!=='read'){rows.push({name:f.name,mode,valid:f.valid,status:original.status,items:0,registrationMs});console.log('FULL_CASE '+JSON.stringify(rows.at(-1)));continue;}
 const r=original.registration,poses=[r,...(r.consensusPoses??[])].map(p=>Object.fromEntries(profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.map(i=>[i.id,p.refinedBlocks?.find(x=>x.id===b.id)?.matrix??p.pageToSource]))));
 const start=performance.now(),d=extract({blank:reference,photo,profile,referenceMatrix,family:-1,condition:'unlabelled'},api,poses);
 const result=d.items.map((item,i)=>{
 const orig=original.items.find(q=>q.id===item.id),frames=d.frames.map(a=>a[i]),prob=frames.map(a=>a.map(model.predict)),per=prob.map(a=>nrDistribution(item.slots,[a],[1])),q=nrDistribution(item.slots,prob,prob.map(()=>1/prob.length));
 // Direct per-site outline availability, and agreement across verified pose alternatives.
 const observable=frames.every(a=>a.every(s=>s.features.every(v=>v.s[0]===1&&v.s[4]*255>=28&&v.s[5]>=.5)));
 const consistent=per.every(v=>v.best===q.best&&v.bestP>=.95);
 const candidate=observable&&consistent&&q.bestP>=.95?q.best:null;
 // Retain baseline hard unreadability, multiple, format and pose consensus review gates.
 // Weak/competing marks are NOT overridden in this first guarded comparator.
 const guarded=orig.review?null:candidate;
 const expected=f.truth[item.id],unsafe=Boolean(f.review?.[item.id]),answers={original:orig.review?null:orig.rawText,candidate,guarded};
 for(const [name,a] of Object.entries(answers)){if(unsafe){if(a!==null)stats[name].unsafeAccepted++;}else stats[name][a===null?'review':a===expected?'correct':'wrong']++;}
 return {id:item.id,expected,unsafe,answers,observable,consistent,best:q.best,bestP:q.bestP,invalidMass:q.invalidFormatMass,exceptionMass:q.exceptionMass,originalReasons:orig.reasons};
 });
 const row={name:f.name,mode,valid:f.valid,status:original.status,registrationMs,markMs:Math.round(performance.now()-start),poses:poses.length,parity:d.counts.poseBubbleParity,mc:original.items.filter(i=>i.kind==='mc').map(i=>({id:i.id,answer:i.rawText,review:i.review,truth:f.truth[i.id]})),nr:result};rows.push(row);console.log('FULL_CASE '+JSON.stringify(row));
}}
assert.equal(rows.length,12);assert.ok(rows.filter(r=>!r.valid).every(r=>r.status==='retake'&&r.items===0));
const report={train:train.length,cal:cal.length,temperatures:[model.tc,model.ts],stats,rows};writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log('FULL_SUMMARY '+JSON.stringify({stats,scenarios:rows.length,registered:rows.filter(r=>r.status==='read').length}));
