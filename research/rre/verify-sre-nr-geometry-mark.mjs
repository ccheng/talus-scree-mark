// Checkpoint 16: reproduce geometry, mark and adaptive controls against pinned SRE source.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus,fitTranslation} from './sre-translation-factors.mjs';
import {instrumentLocalPose,instrumentObservability} from './sre-nr-local-pose-evidence.mjs';
import {expandObservability,deformSlots,collectLocal,smoothChain} from './sre-nr-local-graph.mjs';
import {geometryForRecognition,recognitionGeometryPlans} from './sre-nr-recognition-geometry.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {nrFixtureSource,nrDistribution,validNR} from './sre-complete-nr-inference.mjs';
import {instrumentNRBaseline,surfacedNR,fitSurfaced} from './sre-nr-surfaced-evidence.mjs';
import {instrumentLocalMarkFrames,chainPartition,responseBounds,evaluateJointSheet} from './sre-nr-geometry-mark-inference.mjs';
import {adaptiveResponse} from './sre-nr-adaptive-response.mjs';
const root=resolve(process.argv[2]??'.'),hashes={'cpas-recognition/nr-local-pose.js':'67e7dbd9773f05d4d919eb2aef539939c84b9de2','cpas-recognition/nr-observability.js':'e123359f68f0a97507725d9428182d131b352423','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')(),common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n',build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=load(read('omr-image.js'),'grayAt,toGrayImage'),{project}=load(read('projective.js'),'project'),localSource=read('cpas-recognition/nr-local-pose.js'),obsSource=read('cpas-recognition/nr-observability.js');
const local=Function('grayAt',strip(localSource)+'\nreturn refineSlot;')(gray.grayAt),pose=Function('grayAt',strip(instrumentLocalPose(localSource))+'\nreturn refineSlot;')(gray.grayAt);
const old=Function('grayAt','project','refineSlot',strip(obsSource)+'\nreturn observeSlot;')(gray.grayAt,project,local),expanded=Function('grayAt','project','refineSlot',strip(expandObservability(instrumentObservability(obsSource)))+'\nreturn {observeSlot,inspectRing};')(gray.grayAt,project,pose);
const geomApi={gray,original:old,expanded:expanded.observeSlot,inspect:expanded.inspectRing,pose},localFile=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(localFile(n)),source=localFile('sre-cpas-evidence.mjs'),factory=translatedMarkCorpus(source);
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))if(k!=='ms'&&k!=='elapsed')eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const train=Array.from({length:6},(_,i)=>({family:103+i,kind:['none','smooth','alternating','offset','occluded','smooth'][i],condition:['ordinary','ordinary','shadow','combined','ordinary','lowContrast'][i]})).flatMap(c=>{const seed=169131+c.family*7919;return collectLocal(deformSlots(factory(classroomFixture,seed,c.family,c.condition,[0,0]),c.kind,seed),geomApi)}).filter(r=>!r.erased);
const poseModel=fitTranslation(train,['split','ring']),geom=json('sre-nr-recognition-geometry-results.json'),fixture=c=>{const seed=geom.seed+c.family*7919;return deformSlots(translatedMarkCorpus(nrFixtureSource(source,c.spec))(classroomFixture,seed,c.family,c.condition,[0,0]),c.kind,seed)};
eq(train.length,geom.train);eq(recognitionGeometryPlans(),geom.results.map(x=>x.case));
for(const g of geom.results){eq(geometryForRecognition(collectLocal(fixture(g.case),geomApi),poseModel,smoothChain),g.rows);console.log('PASS geometry family',g.case.family);}
const marks=read('marks.js'),original=marks.replace('function observeBubble(','export function observeBubble('),api={gray,base:build(original,'measureNumericalBlankInk,observeBubble'),shadow:build(instrumentNRBaseline(instrumentMarks(marks)),'measureNumericalBlankInk,observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt)};
const localFrames=load(instrumentLocalMarkFrames(localFile('sre-nr-surfaced-evidence.mjs')),'surfacedNR').surfacedNR,prior=json('sre-nr-surfaced-evidence-results.json');
const training=prior.plans.slice(0,11).map(c=>{const f=translatedMarkCorpus(nrFixtureSource(source,c.spec))(classroomFixture,prior.seed+c.family*7919,c.family,c.condition,c.shift),x=c.shift;return surfacedNR(f,api,[x,[x[0]+.45,x[1]-.35],[x[0]-.45,x[1]+.35]]);});
const tr=training.slice(0,8).flatMap(s=>s.frames.flat(2)),cal=training.slice(8).flatMap(s=>s.frames[0].flat()),model=fitSurfaced(tr,cal,cpasRows,fitModel,'full',[]),expected=json('sre-nr-geometry-mark-results.json');
eq(tr.length,expected.train);eq(cal.length,expected.cal);eq([model.tc,model.ts],expected.temperatures);
for(const g of geom.results){eq(evaluateJointSheet(fixture(g.case),g,api,localFrames,model.predict,nrDistribution,validNR),expected.results.find(x=>x.family===g.case.family));console.log('PASS mark family',g.case.family);}
for(const e of json('sre-nr-adaptive-response-results.json').results){const g=geom.results.find(x=>x.case.family===e.family),r=adaptiveResponse(fixture(g.case),g,e.item,api,localFrames,model.predict,responseBounds,validNR,{budgets:e.family===118?[8,16,24]:[8,16,24,32]});eq({...r,family:e.family,item:e.item,truth:e.truth},Object.fromEntries(Object.keys({...r,family:e.family,item:e.item,truth:e.truth}).map(k=>[k,e[k]])));console.log('PASS adaptive family',e.family);}
const slots=Array.from({length:4},()=>({choices:[{symbol:'1'},{symbol:'2'}]})),item={slots},rows=Array.from({length:4},()=>({candidates:[{xy:[0,0],p:.7,g:0},{xy:[1,0],p:.3,g:0}]})),p=[[.06,.92,.01,.01],[.2,.65,.1,.05]],prob=rows.map(()=>p),Z=chainPartition(rows,rows.map(r=>r.candidates.map(()=>1)));
for(let j=0;j<4;j++)for(let k=0;k<2;k++){const emit=rows.map(r=>r.candidates.map(()=>1));emit[j]=emit[j].map((_,i)=>Number(i===k));rows[j].candidates[k].g=chainPartition(rows,emit)/Z;}
for(const graph of [false,true]){const exact=responseBounds(item,rows,prob,validNR,graph);for(const missing of [1,2,3,4]){const partial=prob.map((r,j)=>r.map((q,k)=>j<missing&&k===1?null:q)),q=responseBounds(item,rows,partial,validNR,graph);assert.equal(q.word,exact.word);assert.ok(q.lower<=exact.lower+1e-12&&q.upper>=exact.upper-1e-12);}}
let total=0,mass=0;const T=.7*Math.exp(-1/(2*.85*.85))/(1+Math.exp(-1/(2*.85*.85)))+.3/2;
for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)for(let d=0;d<2;d++){const k=[a,b,c,d],v=k.reduce((s,x,j)=>s*rows[j].candidates[x].p*(j?(x===k[j-1]?1-T:T):1),1);total+=v;mass+=v*k.reduce((s,x)=>s*p[x][1],1);}
assert.ok(Math.abs(responseBounds(item,rows,prob,validNR,true).lower-mass/total)<1e-12);
console.log('PASS analytic conditional bounds and exhaustive chain');
