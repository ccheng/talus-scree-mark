// Checkpoint 12: reproduce full-response and complementary-reader controls.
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
import {geometrySlice,instrumentGeometry} from './sre-geometry-evidence.mjs';
import {qualityPose,poseMetrics,maskPrinted} from './sre-quality-conditioned-pose.mjs';
import {weakCorpusSource,weakRows,scoreWeak} from './sre-weak-erasure-controls.mjs';
import {expandPose} from './sre-adaptive-pose-support.mjs';
import {verifyProposedStructure} from './sre-adaptive-support-structure.mjs';
import {validNR,nrDistribution,nrFixtureSource,evaluateWholeSheet} from './sre-complete-nr-inference.mjs';
import {compareReaders,summarizeReaders} from './sre-complementary-nr-readers.mjs';
const root=resolve(process.argv[2]??'.');
const hashes={'marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3','printed-landmarks.js':'187836eee8cc0d99a264ab1d20e344f89653c8af','markerless-registration.js':'59dba073c8366ebb2e54c04ff6516876098bfa6c'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n',build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=Function(strip(read('omr-image.js'))+'\nreturn {grayAt,toGrayImage};')();
const api={gray,base:build(read('marks.js'),'measureNumericalBlankInk,readBubbleRegions'),soft:build(instrumentMarks(read('marks.js')),'observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt),...build(instrumentLandmarks(read('printed-landmarks.js')),'enrollPrintedLandmarks,shadowMatch'),...build(instrumentGeometry(read('markerless-registration.js')),'sectorEvidence'),translationEvidence};
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n));
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}


const train=augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),cal=json('sre-pose-augmentation-cal.json'),model=fitGeometricPredictor(train,cal,fitModel,cpasRows),source=local('sre-cpas-evidence.mjs');
for(const name of ['sre-complete-nr-results.json','sre-complementary-nr-results.json']){
 const expected=json(name),results=[],complement=name.includes('complementary');
 for(const e of expected.results){
  const c=e.case,fixture=translatedMarkCorpus(nrFixtureSource(source,c.spec)),f=fixture(classroomFixture,(expected.seed??99131)+c.family*7919,c.family,c.condition,c.shift),nodes=[c.shift,[c.shift[0]+.45,c.shift[1]-.35],[c.shift[0]-.45,c.shift[1]+.35]],weights=expected.weights;
  const items=complement?compareReaders(f,api,prepareLazyPixels,model.predict,evaluateWholeSheet,nodes,weights,expected.threshold):evaluateWholeSheet(f,api,prepareLazyPixels,model.predict,nodes,weights,expected.threshold);
  eq(items,e.items);results.push({case:c,items});console.log('PASS full response family',c.family);
 }
 if(complement)eq(summarizeReaders(results),expected.summary);
}
const slots=Array.from({length:4},(_,i)=>({choices:[...'0123456789',...([1,2].includes(i)?['.']:[])].map(symbol=>({symbol}))}));
const delta=(slot,symbol)=>{const a=Array(slot.choices.length+2).fill(0);a[symbol==='*'?a.length-1:symbol===' '?0:slot.choices.findIndex(c=>c.symbol===symbol)+1]=1;return a;};
const word=s=>slots.map((slot,j)=>delta(slot,s[j]));
for(const [name,rows,w,allow,best,p,legal,invalid,exception] of [
 ['valid-decimal',[word('12.3')],[1],false,'12.3',1,1,0,0],
 ['leading-zero',[word('01  ')],[1],false,null,0,0,1,0],
 ['leading-zero-enabled',[word('01  ')],[1],true,'01  ',1,1,0,0],
 ['exception',[word('1*34')],[1],false,null,0,0,0,1],
 ['rare-legal-alternative',[word('12.3'),word('12. ')],[.01,.99],false,'12.3',.01,.01,.99,0],
 ['shared-pose-mixture',[word('12.3'),word('45.6')],[.6,.4],false,'12.3',.6,1,0,0]
]){
 const q=nrDistribution(slots,rows,w,allow);
 if(best!==null)eq(q.best,best);
 for(const [key,v] of Object.entries({bestP:p,legalMass:legal,invalidFormatMass:invalid,exceptionMass:exception}))eq(q[key],v);
 eq(q.legalMass+q.invalidFormatMass+q.exceptionMass,1);console.log('PASS NR probability mass',name);
}
for(const v of ['    ','0   ','12.3','4.56','1234','0.25'])assert.ok(validNR(v));
for(const v of ['01  ','1  2','12. ','.123',' 123','1..2'])assert.ok(!validNR(v));
