// Checkpoint 14: reproduce geometry and local-pose evidence controls.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {classroomFixture} from './sre-classroom-corpus.mjs';
import {translatedMarkCorpus} from './sre-translation-factors.mjs';
import {instrumentRingMetrology,instrumentNrAssociations,runGeometryControls} from './sre-nr-geometric-evidence.mjs';
import {instrumentLocalPose,instrumentObservability,runLocalControls} from './sre-nr-local-pose-evidence.mjs';
const root=resolve(process.argv[2]??'.'),hashes={'nr-metrology.js':'809c86d0dc9900282790cd9e7ef5ce5abf6f2c90','nr-registration-advice.js':'f48ef2481401cbe927dce81fbf592b9873bec468','cpas-recognition/nr-local-pose.js':'67e7dbd9773f05d4d919eb2aef539939c84b9de2','cpas-recognition/nr-observability.js':'e123359f68f0a97507725d9428182d131b352423','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')();
const gray=load(read('omr-image.js'),'grayAt,toGrayImage'),{project}=load(read('projective.js'),'project');
const ring=read('nr-metrology.js'),assoc=read('nr-registration-advice.js');
const old=load(ring,'refinePrintedRing').refinePrintedRing,shadow=load(instrumentRingMetrology(ring),'refinePrintedRing').refinePrintedRing;
const originalAssoc=load(assoc,'fitNrTranslation').fitNrTranslation,newAssoc=load(instrumentNrAssociations(assoc),'fitNrTranslation').fitNrTranslation;
const local=read('cpas-recognition/nr-local-pose.js'),obs=read('cpas-recognition/nr-observability.js');
const pose=Function('grayAt',strip(local)+'\nreturn refineSlot;')(gray.grayAt),poseShadow=Function('grayAt',strip(instrumentLocalPose(local))+'\nreturn refineSlot;')(gray.grayAt);
const oldObserve=Function('grayAt','project','refineSlot',strip(obs)+'\nreturn observeSlot;')(gray.grayAt,project,pose),shadowObserve=Function('grayAt','project','refineSlot',strip(instrumentObservability(obs))+'\nreturn observeSlot;')(gray.grayAt,project,poseShadow);
const json=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
eq(runGeometryControls(classroomFixture,gray,old,shadow,originalAssoc,newAssoc),json('sre-nr-geometric-evidence-results.json'));
console.log('PASS metrology and association parity controls');
const factory=translatedMarkCorpus(readFileSync(new URL('sre-cpas-evidence.mjs',import.meta.url),'utf8')),fixture=(...a)=>factory(classroomFixture,...a);
eq(runLocalControls(fixture,gray,oldObserve,shadowObserve),json('sre-nr-local-pose-evidence-results.json').results);
console.log('PASS local pose and observability parity controls');
