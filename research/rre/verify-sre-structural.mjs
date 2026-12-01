// Reproduce the second SRE research checkpoint using exact frozen production source.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {geometrySlice,instrumentGeometry,benchmarkGeometry} from './sre-geometry-evidence.mjs';
import {nrSlice,instrumentNr,benchmarkNr} from './sre-nr-row-evidence.mjs';
import {instrumentLandmarks} from './sre-landmark-evidence.mjs';
import {nativeAlign,nativeWordAlign,sample} from './engine.mjs';
import {renderSheet as render} from './unified-sheet.mjs';
import {pageEvidence} from './sre-pose-evidence.mjs';
import {evaluateLatent,checkGradient} from './sre-latent-pose-model.mjs';
const root=resolve(process.argv[2]??'.');
const hashes={'markerless-registration.js':'59dba073c8366ebb2e54c04ff6516876098bfa6c','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','printed-landmarks.js':'187836eee8cc0d99a264ab1d20e344f89653c8af'};
function read(name){const b=readFileSync(resolve(root,'app/src',name));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[name],'Source drift: '+name);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n';
const marker=read('markerless-registration.js'),printed=read('printed-landmarks.js');
const base=Function(common+geometrySlice(marker)+'\nreturn {blockGeometry};')();
const shadow=Function(common+instrumentGeometry(marker)+'\nreturn {blockGeometry};')();
const oldNr=Function(nrSlice(marker)+'\nreturn displacedNrRows;')(),newNr=Function(instrumentNr(marker)+'\nreturn displacedNrRows;')();
const api={nativeAlign,nativeWordAlign,sample,render,blockGeometry:shadow.blockGeometry,shadowMatch:Function(common+strip(instrumentLandmarks(printed))+'\nreturn shadowMatch;')()};
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
function report(file){const s=readFileSync(new URL(file,import.meta.url),'utf8');return JSON.parse(s.match(/```json\s+([\s\S]*?)\s+```/)[1])}
function equivalent(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))equivalent(a[k],b[k],path+'.'+k);return}assert.equal(a,b,path)}
equivalent(benchmarkGeometry(base,shadow),report('RRE-23B-STRUCTURAL-GEOMETRY-EVIDENCE.md'));
equivalent(benchmarkNr(oldNr,newNr),report('RRE-23B-NR-ROW-EVIDENCE.md'));
console.log('PASS structural and NR continuous evidence reproduction');
const train=json('sre-pose-dev-evidence.json'),test=json('sre-pose-test-evidence.json');
for(const d of [...train,...test])equivalent(pageEvidence(api,d.seed,d.family,d.condition),d);
const configs={geometry:['geometry'],correspondence:['correspondence'],landmarks:['landmarks'],all:['geometry','correspondence','landmarks']};
const expected=report('RRE-23F-G-LATENT-POSE-FUSION.md');
equivalent(evaluateLatent(train,test,configs),expected.result);assert.ok(checkGradient().error<1e-8);
console.log('PASS eight-page provider reproduction and latent fusion gradient check');
