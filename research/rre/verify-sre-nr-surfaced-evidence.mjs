// Checkpoint 13. Run against frozen SRE checkout; reproduce pinned actual-pixel controls.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fitModel} from './sre-hypothesis-fusion.mjs';
import {cpasRows} from './sre-cpas-fusion.mjs';
import {instrumentMarks} from './sre-mark-evidence.mjs';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus} from './sre-translation-factors.mjs';
import {nrFixtureSource,nrDistribution,validNR} from './sre-complete-nr-inference.mjs';
import {instrumentNRBaseline,surfacedNR,fitSurfaced,evaluateSurfaced} from './sre-nr-surfaced-evidence.mjs';
import {varyNRReference} from './sre-nr-reference-variation.mjs';
const root=resolve(process.argv[2]??'.'),hashes={'marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','cpas-recognition/spatial.js':'81024da5c8758cf8a81b64c5d3e6920a6c9a73a3'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n',build=(s,n)=>Function(common+strip(s)+'\nreturn {'+n+'};')();
const gray=Function(strip(read('omr-image.js'))+'\nreturn {grayAt,toGrayImage};')();
const marks=read('marks.js'),api={gray,base:build(marks.replace('function observeBubble(','export function observeBubble('),'measureNumericalBlankInk,observeBubble'),shadow:build(instrumentNRBaseline(instrumentMarks(marks)),'measureNumericalBlankInk,observeBubble'),spatial:Function('grayAt',strip(read('cpas-recognition/spatial.js'))+'\nreturn {backgroundStrip,samplePatch,completionFeatures};')(gray.grayAt)};
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n)),source=local('sre-cpas-evidence.mjs'),prior=json('sre-nr-surfaced-evidence-results.json'),ab=json('sre-nr-surfaced-ablation-results.json');
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const collect=(c,seed,variant=null)=>{const gen=variant?(...a)=>varyNRReference(classroomFixture(...a),variant):classroomFixture;const f=translatedMarkCorpus(nrFixtureSource(source,c.spec))(gen,seed+c.family*7919,c.family,c.condition,c.shift),x=c.shift,nodes=[x,[x[0]+.45,x[1]-.35],[x[0]-.45,x[1]+.35]];return surfacedNR(f,api,nodes);};
const data=prior.plans.map(c=>collect(c,prior.seed)),train=data.slice(0,8).flatMap(s=>s.frames.flat(2)),cal=data.slice(8,11).flatMap(s=>s.frames[0].flat()),dev=data.slice(11),fresh=ab.fresh.map(c=>collect(c,ab.seed,c.variant));
eq(train.length,prior.train);eq(cal.length,prior.cal);eq(dev.length,prior.testSheets);
const counts=data.reduce((a,s)=>{for(const k of Object.keys(s.counts))a[k]=(a[k]??0)+s.counts[k];return a;},{});
eq(counts,prior.counts);eq(fresh.map((s,i)=>({family:ab.fresh[i].family,...s.counts})),ab.counts);
for(const [n,v,h] of [['baseLinear','base',[]],['baseANN','base',[12,6]],['referenceLinear','reference',[]],['referenceANN','reference',[12,6]],['differentialLinear','full',[]],['differentialANN','full',[12,6]]]){
 const m=fitSurfaced(train,cal,cpasRows,fitModel,v,h),development=evaluateSurfaced(dev,m,nrDistribution,validNR),result=evaluateSurfaced(fresh,m,nrDistribution,validNR);
 eq({tc:m.tc,ts:m.ts,development,fresh:result},ab.models[n]);
 if(prior.models[n])eq({tc:m.tc,ts:m.ts,result:development},prior.models[n]);
 console.log('PASS NR evidence ablation',n);
}
