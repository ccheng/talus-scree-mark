// Reproduce pose marginalization and augmentation experiments from committed synthetic features.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasFusion} from './sre-cpas-fusion.mjs';
import {fitTranslation} from './sre-translation-factors.mjs';
import {quadrature,marginalize,evaluateMarginal} from './sre-pose-marginal.mjs';
import {compareAugmented} from './sre-pose-augmented-training.mjs';
import {duplicateMeanControl} from './sre-pose-mean-control.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(read(n)),report=n=>JSON.parse(read(n).match(/```json\s+([\s\S]*?)\s+```/)[1]);
function equivalent(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))equivalent(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const q=quadrature([{dx:-2,dy:0},{dx:2,dy:0}],[.5,.5],2);
assert.equal(q.rmse,0);assert.equal(q.retainedMass,1);assert.deepEqual(marginalize([[.1,.9],[.9,.1]],[.5,.5]),[.5,.5]);
assert.throws(()=>marginalize([[.1,.9]],[.5]));
const poseModel=fitTranslation(json('sre-translation-train.json'),['ring','print']);
for(const [geometry,nodes] of [['sre-translation-test.json','sre-pose-quadrature-dev.json'],['sre-pose-marginal-fresh-geometry.json','sre-pose-quadrature-fresh.json']]){
 const expected=json(nodes);
 for(const s of json(geometry)){const e=expected.find(q=>q.family===s.family);assert.ok(e);equivalent(quadrature(s.candidates,poseModel.predict(s).p,5),{mean:e.mean,nodes:e.nodes,rmse:e.rmse,retainedMass:e.retainedMass});}
}
const train=json('sre-pose-augmentation-train.json'),cal=json('sre-pose-augmentation-cal.json'),dev=json('sre-pose-augmentation-dev.json'),test=json('sre-pose-augmentation-test.json');
assert.equal(dev.length,336);assert.equal(test.length,336);
const independent=(a,b)=>!a.some(r=>b.some(s=>s.family===r.family));assert.ok(independent(train,test)&&independent(cal,test)&&independent(dev,test));
equivalent(evaluateMarginal(dev,cpasFusion(train,cal,dev,fitModel).predictions),report('RRE-23F-POSE-MARGINAL-DEVELOPMENT.md'));
equivalent(compareAugmented(train,cal,dev,test,fitModel,cpasFusion,evaluateMarginal),report('RRE-23G-POSE-AUGMENTED-TRAINING.md'));
equivalent(duplicateMeanControl(train,cal,dev,test,fitModel,cpasFusion,evaluateMarginal),report('RRE-23G-MEAN-POSE-CONTROL.md'));
console.log('PASS weighted pose quadrature, response marginalization and matched-count augmentation controls');
