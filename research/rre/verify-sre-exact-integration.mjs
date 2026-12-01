// Replay committed numerical controls and actual-feature integration experiments.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasFusion} from './sre-cpas-fusion.mjs';
import {augmentedTraining} from './sre-pose-augmented-training.mjs';
import {quadrature,marginalize} from './sre-pose-marginal.mjs';
import {stressQuadrature} from './sre-quadrature-stress.mjs';
import {stratifiedGrid} from './sre-stratified-quadrature.mjs';
import {compareExactImage} from './sre-exact-image-integration.mjs';
import {certificateBenchmark} from './sre-certified-pose-integration.mjs';
import {lazyCertifiedBatch,verifyLazyCertifiedBatch} from './sre-lazy-certified-batch.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(read(n)),report=n=>JSON.parse(read(n).match(/```json\s+([\s\S]*?)\s+```/)[1]);
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
eq(stressQuadrature(quadrature,marginalize),report('RRE-23F-QUADRATURE-STRESS.md'));
eq(stressQuadrature(stratifiedGrid,marginalize),report('RRE-23F-STRATIFIED-QUADRATURE.md').details);
const train=augmentedTraining(json('sre-pose-augmentation-train.json'),json('sre-pose-augmentation-dev.json')),cal=json('sre-pose-augmentation-cal.json');
const exactReport=report('RRE-23F-EXACT-IMAGE-INTEGRATION.md'),certReport=report('RRE-23F-CERTIFIED-POSE-INTEGRATION.md');
for(const name of ['narrow','broad','bimodal']){
 const rows=json('sre-exact-image-'+name+'-compact.json').map(r=>({...r,features:r.features.map(f=>({...f,p:f.p?Array.from({length:59},(_,i)=>{const k=[1,6,7,8,9,10,37,58].indexOf(i);return k<0?0:f.p[k]}):null}))}));
 const pred=cpasFusion(train,cal,rows,fitModel).predictions;
 eq(compareExactImage(rows,pred),exactReport[name]);
 eq(certificateBenchmark(rows,pred),certReport[name]);
}
eq(verifyLazyCertifiedBatch(lazyCertifiedBatch),{decisions:1080,poseCalls:2831,groupCalls:3624,fullGroupCalls:20520});
console.log('PASS analytic quadrature, exact image-feature integration and lazy decision certificates');
