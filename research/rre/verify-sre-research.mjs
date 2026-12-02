// Reproduce SRE experiments using the pinned development source checkout.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import * as mark from './sre-mark-evidence.mjs';
import * as fusion from './sre-hypothesis-fusion.mjs';
import * as factors from './sre-factorized-fusion.mjs';
import * as landmark from './sre-landmark-evidence.mjs';
const root=resolve(process.argv[2]??'.');
const hashes={'marks.js':'10a78f15c02714cbb0281705d2dedbb9854df2ee','omr-image.js':'8438fdccd6226b4dbec0d6f285d76fb541f94640','projective.js':'b8909ccf9ef1e474a9b6ce409bceaf03d5c35961','printed-landmarks.js':'187836eee8cc0d99a264ab1d20e344f89653c8af'};
function read(name){const b=readFileSync(resolve(root,'app/src',name));const hash=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');assert.equal(hash,hashes[name],'Source drift: '+name);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'');
const common=strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n';
const build=(src,exports)=>Function(common+strip(src)+'\nreturn {'+exports+'};')();
const marks=read('marks.js'),base=build(marks,'observeBubble,readBubbleRegions,measureNumericalBlankInk'),soft=build(mark.instrumentMarks(marks),'observeBubble,readBubbleRegions,measureNumericalBlankInk');
const printed=read('printed-landmarks.js'),lb=build(printed,'match'),ls=build(landmark.instrumentLandmarks(printed),'shadowMatch');
function expected(file){const s=readFileSync(new URL(file,import.meta.url),'utf8');return JSON.parse(s.match(/```json\s+([\s\S]*?)\s+```/)[1])}
function equivalent(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))equivalent(a[k],b[k],path+'.'+k);return}assert.equal(a,b,path)}
const jobs=[
 ['RRE-23B-CONTINUOUS-MARK-EVIDENCE.md',()=>mark.run(base,soft)],
 ['RRE-23C-E-STRUCTURED-FUSION.md',()=>fusion.experimentFusion(mark,base,soft)],
 ['RRE-23D-F-FACTORIZED-FUSION.md',()=>factors.evaluateFactors(mark,fusion,base,soft)],
 ['RRE-23B-PRINTED-LANDMARK-EVIDENCE.md',()=>landmark.benchmarkLandmarks(lb,ls)]
];
for(const [file,run] of jobs){equivalent(run(),expected(file));console.log('PASS',file)}
