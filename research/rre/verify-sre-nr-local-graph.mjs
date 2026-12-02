// Reproduce checkpoint 15 using the pinned SRE source checkout.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus,fitTranslation} from './sre-translation-factors.mjs';
import {instrumentLocalPose,instrumentObservability} from './sre-nr-local-pose-evidence.mjs';
import {expandObservability,deformSlots,collectLocal,smoothChain,evaluateLocal} from './sre-nr-local-graph.mjs';
const root=resolve(process.argv[2]??'.'),hashes={'cpas-recognition/nr-local-pose.js':'67e7dbd9773f05d4d919eb2aef539939c84b9de2','cpas-recognition/nr-observability.js':'e123359f68f0a97507725d9428182d131b352423','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')();
const gray=load(read('omr-image.js'),'grayAt,toGrayImage'),{project}=load(read('projective.js'),'project'),localSource=read('cpas-recognition/nr-local-pose.js'),obsSource=read('cpas-recognition/nr-observability.js');
const local=Function('grayAt',strip(localSource)+'\nreturn refineSlot;')(gray.grayAt),pose=Function('grayAt',strip(instrumentLocalPose(localSource))+'\nreturn refineSlot;')(gray.grayAt);
const old=Function('grayAt','project','refineSlot',strip(obsSource)+'\nreturn observeSlot;')(gray.grayAt,project,local),expanded=Function('grayAt','project','refineSlot',strip(expandObservability(instrumentObservability(obsSource)))+'\nreturn {observeSlot,inspectRing};')(gray.grayAt,project,pose);
const api={gray,original:old,expanded:expanded.observeSlot,inspect:expanded.inspectRing,pose},localFile=n=>readFileSync(new URL(n,import.meta.url),'utf8'),factory=translatedMarkCorpus(localFile('sre-cpas-evidence.mjs')),expected=JSON.parse(localFile('sre-nr-local-graph-results.json'));
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const data=expected.plans.map(c=>{const seed=169131+c.family*7919,f=deformSlots(factory(classroomFixture,seed,c.family,c.condition,[0,0]),c.kind,seed);return {...c,rows:collectLocal(f,api)};});
const train=data.slice(0,6).flatMap(s=>s.rows).filter(r=>!r.erased),test=data.slice(6),models=Object.fromEntries([['split',['split']],['ring',['ring']],['joint',['split','ring']]].map(([n,g])=>[n,fitTranslation(train,g)]));
const diagnostics=data.map(s=>({family:s.family,kind:s.kind,condition:s.condition,slots:s.rows.length,suppressed:s.rows.reduce((a,r)=>a+r.suppressed,0),nominalWeak:s.rows.reduce((a,r)=>a+r.nominalWeak,0),recoverable:s.rows.filter(r=>!r.erased).flatMap(r=>r.recovery).filter(q=>q.best>=.10).length,erasedStrong:s.rows.filter(r=>r.erased).flatMap(r=>r.recovery).filter(q=>q.best>=.10).length,states:s.rows.reduce((a,r)=>(a[r.legacyState]=(a[r.legacyState]??0)+1,a),{})}));
eq(train.length,expected.train);eq(test.length,expected.test);eq(diagnostics,expected.diagnostics);eq(evaluateLocal(test,models),expected.results);
console.log('PASS raster observability parity and local geometry comparison');
const rows=Array.from({length:4},()=>({candidates:[{dx:0,dy:0},{dx:1,dy:0},{dx:2,dy:0}]})),p=[[.6,.3,.1],[.1,.2,.7],[.5,.2,.3],[.2,.7,.1]],sigma=.85,mix=.3;
const trans=rows[0].candidates.map(x=>{let z=rows[0].candidates.map(y=>Math.exp(-((x.dx-y.dx)**2)/(2*sigma*sigma))),s=z.reduce((a,b)=>a+b,0);return z.map(v=>(1-mix)*v/s+mix/3)});
let total=0;const sums=p.map(a=>a.map(()=>0));
for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++)for(let d=0;d<3;d++){const k=[a,b,c,d],v=k.reduce((s,x,i)=>s*p[i][x]*(i?trans[k[i-1]][x]:1),1);total+=v;k.forEach((x,i)=>sums[i][x]+=v);}
eq(smoothChain(rows,p,sigma,mix),sums.map(a=>a.map(v=>v/total)));
console.log('PASS chain marginalization vs exhaustive enumeration');
