// Reproduce committed feature-level SRE/CPAS and bounded translation experiments.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasFusion} from './sre-cpas-fusion.mjs';
import {evaluateTranslation,fitTranslation} from './sre-translation-factors.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const json=n=>JSON.parse(read(n));
const report=n=>JSON.parse(read(n).match(/```json\s+([\s\S]*?)\s+```/)[1]);
function equivalent(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))equivalent(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const train=json('sre-cpas-train-evidence.json'),cal=json('sre-cpas-cal-evidence.json'),test=json('sre-cpas-test-evidence.json');
assert.equal(train.length,84);assert.equal(cal.length,84);assert.equal(test.length,112);
const first=cpasFusion(train,cal,test,fitModel);
equivalent(first.result,report('RRE-23E-G-SRE-CPAS-FUSION.md'));
equivalent(first.predictions,json('sre-cpas-fusion-predictions.json'));
const paired=json('sre-cpas-paired-pose-evidence.json'),expected=report('RRE-23C-E-PAIRED-POSE-DIAGNOSTIC.md');
for(const pose of ['nominal','oracle'])equivalent(cpasFusion(train,cal,paired.filter(r=>r.pose===pose),fitModel).result,expected[pose]);
const poseTrain=json('sre-translation-train.json'),poseTest=json('sre-translation-test.json');
equivalent(evaluateTranslation(poseTrain,poseTest),report('RRE-23F-G-TRANSLATION-FACTORS.md'));
const model=fitTranslation(poseTrain,['ring','print']),est=json('sre-translation-estimated-poses.json');
for(const s of poseTest){const e=est.find(q=>q.family===s.family);assert.ok(e);equivalent(model.predict(s).mean,e.estimated);}
const rows=[...json('sre-translation-response-a.json'),...json('sre-translation-response-b.json')],compose=report('RRE-23F-G-POSE-RESPONSE-COMPOSITION.md');
for(const pose of ['nominal','estimated','oracle'])equivalent(cpasFusion(train,cal,rows.filter(r=>r.pose===pose),fitModel).result,compose[pose]);
console.log('PASS committed evidence fusion, paired geometry, translation factors and pose-response composition');
