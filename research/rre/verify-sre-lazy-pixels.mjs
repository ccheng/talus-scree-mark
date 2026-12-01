// Reproduce RRE-23f actual-pixel lazy benchmark against frozen product checkout.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows,cpasFusion} from './sre-cpas-fusion.mjs';
import {augmentedTraining} from './sre-pose-augmented-training.mjs';
import {lazyCertifiedBatch} from './sre-lazy-certified-batch.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus} from './sre-translation-factors.mjs';
import {fitGeometricPredictor,prepareLazyPixels,runPixelCase,prescribedGrid} from './sre-lazy-pixel-integration.mjs';
const root=resolve(process.argv[2]??'.'), hashes={"marks.js":"10a78f15c02714cbb0281705d2dedbb9854df2ee","omr-image.js":"8438fdccd6226b4dbec0d6f285d76fb541f94640","projective.js":"b8909ccf9ef1e474a9b6ce409bceaf03d5c35961","cpas-recognition/spatial.js":"81024da5c8758cf8a81b64c5d3e6920a6c9a73a3"};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n';
const build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=Function(strip(read('omr-image.js'))+'\nreturn {grayAt,toGrayImage};')();
const api={gray,base:build(read('marks.js'),'measureNumericalBlankInk'),soft:build(instrumentMarks(read('marks.js')),'observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt)};
const readLocal=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(readLocal(n));
const train=augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),cal=json('sre-pose-augmentation-cal.json'),model=fitGeometricPredictor(train,cal,fitModel,cpasRows),fixture=translatedMarkCorpus(readLocal('sre-cpas-evidence.mjs'));
const controls=[{"family":17,"condition":"ordinary","shift":[1.2,-0.7],"centers":[[1.2,-0.7,0.45]],"order":"full-first"},{"family":18,"condition":"combined","shift":[-1.1,0.8],"centers":[[-1.1,0.8,1.25]],"order":"lazy-first"},{"family":19,"condition":"shadow","shift":[0.8,1.1],"centers":[[0.8,1.1,0.45],[-1.5,-1,0.45]],"order":"full-first"}];
const expected=json('sre-lazy-pixel-results.json');
assert.equal(train.length,expected.train);assert.equal(cal.length,expected.cal);assert.deepEqual(model.temperatures,expected.temperatures);
for(const [i,c] of controls.entries()){const f=fixture(classroomFixture,39131+7919*c.family,c.family,c.condition,c.shift),ids=['normal','blank','weak','ghost','multiple'].map(mode=>f.truth.find(q=>q.mode===mode).id),{nodes,weights}=prescribedGrid(c.centers),r=runPixelCase(f,ids,nodes,weights,model.predict,api,lazyCertifiedBatch,.95,c.order),e=expected.results[i];for(const k of Object.keys(e))if(!k.endsWith('Ms')&&k!=='decisions')assert.deepEqual(r[k],e[k]);for(let j=0;j<r.decisions.length;j++){const a=r.decisions[j],b=e.decisions[j];for(const k of Object.keys(b))if(k==='maxProbability')assert.ok(Math.abs(a[k]-b[k])<1e-10);else assert.deepEqual(a[k],b[k]);}console.log('PASS family',c.family,r);}
const f=fixture(classroomFixture,39131+7919*17,17,'ordinary',[1.2,-.7]),p=prepareLazyPixels(f,api.spatial,api.base,api.soft,api.gray,['M1','N1S1']),rows=p.evaluate([1.2,-.7],[0,1]),old=cpasFusion(train,cal,rows,fitModel).predictions.geometric;for(let i=0;i<rows.length;i++)assert.ok(model.predict(rows[i]).every((v,j)=>Math.abs(v-old[i][j])<=1e-12));console.log('PASS fixed predictor parity');
