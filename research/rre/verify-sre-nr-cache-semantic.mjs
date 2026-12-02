// Checkpoint 17: reproduce cached evidence and semantic instrumentation.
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
import {cachedLocalEvidence,instrumentSpatialCache} from './sre-nr-cached-evidence.mjs';
import {instrumentSemanticLattice,instrumentSemanticGeometry,semanticControls} from './sre-nr-semantic-evidence.mjs';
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

const fastSpatial=Function('grayAt',strip(instrumentSpatialCache(read('cpas-recognition/spatial.js')))+'\nreturn {backgroundStrip,samplePatch,completionFeatures,cacheStats};')(gray.grayAt);
for(const e of json('sre-nr-cached-evidence-results.json').results){
 const g=geom.results.find(x=>x.case.family===e.family),f=fixture(g.case),cache=cachedLocalEvidence(f,{...api,spatial:fastSpatial},localFrames),stats0={...fastSpatial.cacheStats};
 const baseline=adaptiveResponse(f,g,e.index,api,localFrames,model.predict,responseBounds,validNR,{budgets:e.budgets});
 const fast=adaptiveResponse(f,g,e.index,api,(f,a,n)=>cache.evaluate(n),model.predict,responseBounds,validNR,{budgets:e.budgets});
 eq(baseline,fast);
 const node=Object.fromEntries(g.rows.slice(e.index*4,e.index*4+4).map(r=>[r.id,r.mean])),a=localFrames(f,api,[node]),b=cache.evaluate([node,node]);
 eq(a.frames[0],b.frames[0]);eq(b.frames[0],b.frames[1]);
 eq({family:e.family,index:e.index,budgets:e.budgets,status:fast.status,nodes:fast.history.at(-1).nodesPerSlot,bubbleComparisons:fast.count,featureParity:a.counts.poseBubbleParity,counts:cache.counts,spatial:Object.fromEntries(Object.keys(stats0).map(k=>[k,fastSpatial.cacheStats[k]-stats0[k]])),history:fast.history.map(({elapsed,...v})=>v)},Object.fromEntries(Object.entries(e).filter(([k])=>!['baselineMs','cachedMs'].includes(k))));
 console.log('PASS cached evidence family',e.family);
}
hashes['psa-nr/semantic-lattice.js']='704fa5d108161b7d01f4dd2aeb660a16c34117f3';
hashes['psa-nr/semantic-corrective.js']='14d60b3dde25cbf5268e3b026ed735d9859db090';
const lattice=read('psa-nr/semantic-lattice.js'),corrective=read('psa-nr/semantic-corrective.js'),a=load(lattice,'reconstruct'),b=load(instrumentSemanticLattice(lattice),'reconstruct'),c=load(corrective,'auditSites,auditGeometry'),d=load(instrumentSemanticGeometry(corrective),'auditGeometry');
eq(semanticControls(a.reconstruct,b.reconstruct,c.auditSites,c.auditGeometry,d.auditGeometry),json('sre-nr-semantic-evidence-results.json').results);
console.log('PASS semantic lattice and cross-validation evidence parity');
