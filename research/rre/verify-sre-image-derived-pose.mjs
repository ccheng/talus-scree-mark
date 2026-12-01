// RRE-23f/g checkpoint 9 reproducibility harness. Pass frozen SRE checkout root.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {augmentedTraining} from './sre-pose-augmented-training.mjs';
import {lazyCertifiedBatch} from './sre-lazy-certified-batch.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus,translationEvidence,fitTranslation} from './sre-translation-factors.mjs';
import {fitGeometricPredictor,prepareLazyPixels,runPixelCase} from './sre-lazy-pixel-integration.mjs';
import {imagePoseEvidence,poseSummary,clearPrintedWitnesses} from './sre-image-derived-pose.mjs';
import {instrumentLandmarks} from './sre-landmark-evidence.mjs';
import {instrumentGeometry} from './sre-geometry-evidence.mjs';
import {tracePoseProviders} from './sre-pose-provider-diagnostics.mjs';
const root=resolve(process.argv[2]??'.');
const hashes={'marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3','printed-landmarks.js':'187836eee8cc0d99a264ab1d20e344f89653c8af','markerless-registration.js':'59dba073c8366ebb2e54c04ff6516876098bfa6c'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n';
const build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=Function(strip(read('omr-image.js'))+'\nreturn {grayAt,toGrayImage};')();
const api={gray,base:build(read('marks.js'),'measureNumericalBlankInk'),soft:build(instrumentMarks(read('marks.js')),'observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt),...build(instrumentLandmarks(read('printed-landmarks.js')),'enrollPrintedLandmarks,shadowMatch'),...build(instrumentGeometry(read('markerless-registration.js')),'sectorEvidence'),translationEvidence};
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n));
const fixture=translatedMarkCorpus(local('sre-cpas-evidence.mjs')),poseTrain=json('sre-translation-train.json');
const models=Object.fromEntries([['joint',['ring','print']],['ring',['ring']],['print',['print']]].map(([n,g])=>[n,fitTranslation(poseTrain,g)]));
const train=augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),cal=json('sre-pose-augmentation-cal.json'),model=fitGeometricPredictor(train,cal,fitModel,cpasRows);
const expected=json('sre-image-derived-pose-results.json'),responses=json('sre-image-derived-response-results.json').results,diagnostics=json('sre-pose-provider-diagnostics.json').results;
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))if(!k.endsWith('Ms'))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
for(const {case:c,metrics} of expected.cases){
 let f=fixture(classroomFixture,49131+c.family*7919,c.family,c.condition,c.truth);if(c.occlude)f=clearPrintedWitnesses(f);
 const s=imagePoseEvidence(f,api),q=models.joint.predict(s),e=expected.evidence.find(x=>x.case.family===c.family);
 eq(s.candidates.map(x=>[x.dx,x.dy]),e.nodes);eq(q.p,e.weights);
 for(const [n,m] of Object.entries(models))eq(poseSummary(s,m,c.truth),metrics[n]);
 eq({case:c,...tracePoseProviders(f,api,models,c.truth,poseSummary)},diagnostics.find(x=>x.case.family===c.family));
 if(c.response){const ex=responses.find(x=>x.family===c.family),ids=ex.ids,r=runPixelCase(f,ids,e.nodes,q.p,model.predict,api,lazyCertifiedBatch,.95,'lazy-first');eq(r,ex.r);
 const p=prepareLazyPixels(f,api.spatial,api.base,api.soft,api.gray,ids),evaluate=xy=>p.evaluate(xy,[0,1]).map(model.predict).map((v,j)=>{const k=v.indexOf(Math.max(...v)),d=k<v.length-1&&v[k]>=.95?k:-1,t=r.decisions[j].expected;return {id:ids[j],decision:d,outcome:d<0?'review':d===t?'correct':'wrong'};});
 for(const [n,xy] of [['nominal',[0,0]],['mean',q.mean],['map',q.map],['oracle',c.truth]])eq(evaluate(xy),ex[n]);}
 console.log('PASS family',c.family);
}
