// Checkpoint 10: reproduce actual-pixel quality and weak/erasure controls.
// Run with path to frozen SRE checkout. Timing is not asserted.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {augmentedTraining} from './sre-pose-augmented-training.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus,translationEvidence,fitTranslation} from './sre-translation-factors.mjs';
import {fitGeometricPredictor,prepareLazyPixels} from './sre-lazy-pixel-integration.mjs';
import {instrumentLandmarks} from './sre-landmark-evidence.mjs';
import {instrumentGeometry} from './sre-geometry-evidence.mjs';
import {qualityPose,poseMetrics,maskPrinted} from './sre-quality-conditioned-pose.mjs';
import {weakCorpusSource,weakRows,scoreWeak} from './sre-weak-erasure-controls.mjs';
const root=resolve(process.argv[2]??'.');
const hashes={'marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3','printed-landmarks.js':'187836eee8cc0d99a264ab1d20e344f89653c8af','markerless-registration.js':'59dba073c8366ebb2e54c04ff6516876098bfa6c'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n',build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=Function(strip(read('omr-image.js'))+'\nreturn {grayAt,toGrayImage};')();
const api={gray,base:build(read('marks.js'),'measureNumericalBlankInk'),soft:build(instrumentMarks(read('marks.js')),'observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt),...build(instrumentLandmarks(read('printed-landmarks.js')),'enrollPrintedLandmarks,shadowMatch'),...build(instrumentGeometry(read('markerless-registration.js')),'sectorEvidence'),translationEvidence};
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n));
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const poseTrain=json('sre-translation-train.json'),models=Object.fromEntries([['joint',['ring','print']],['ring',['ring']],['print',['print']]].map(([n,g])=>[n,fitTranslation(poseTrain,g)])),source=local('sre-cpas-evidence.mjs'),fixture=translatedMarkCorpus(source);
for(const expected of json('sre-quality-conditioned-pose-results.json').cases){
 const c=expected.case;let f=fixture(classroomFixture,59131+c.family*7919,c.family,c.condition,c.truth);if(c.mask)f=maskPrinted(f,c.mask);
 const q=qualityPose(f,api,models),actual={case:c,alpha:q.alpha,qualities:q.qualities,metrics:Object.fromEntries(Object.entries(q.distributions).map(([n,p])=>[n,poseMetrics(q.s,p,c.truth)]))};
 eq(actual,expected);console.log('PASS geometry family',c.family);
}
const e=json('sre-weak-erasure-results.json'),train=augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),cal=json('sre-pose-augmentation-cal.json');
const renderers=Object.fromEntries(['standard','overlap'].map(v=>[v,translatedMarkCorpus(weakCorpusSource(source,v))]));
const collect=(plan,v)=>plan.flatMap(c=>weakRows(renderers[v](classroomFixture,69131+c.family*7919,c.family,c.condition,c.shift),api,prepareLazyPixels,c.shift));
const standard=collect(e.plans.train,'standard'),overlap=collect(e.plans.train,'overlap'),extraCal=collect(e.plans.cal,'overlap'),test=collect(e.plans.test,'overlap');
assert.equal(standard.length,e.trainExtra);assert.equal(overlap.length,e.trainExtra);assert.equal(extraCal.length,e.calExtra);assert.equal(test.length,e.test);
for(const [name,tr,ca] of [['fixed',train,cal],['matchedStandard',train.concat(standard),cal.concat(extraCal)],['overlapAugmented',train.concat(overlap),cal.concat(extraCal)]]){
 const m=fitGeometricPredictor(tr,ca,fitModel,cpasRows),actual={train:tr.length,cal:ca.length,temperatures:m.temperatures,cutoffs:Object.fromEntries([.9,.95,.99].map(t=>[t,scoreWeak(test,m.predict,t)]))};
 eq(actual,e.results[name]);console.log('PASS weak/erasure model',name);
}
