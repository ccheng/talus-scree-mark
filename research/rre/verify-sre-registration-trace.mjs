// Reproduce original SRE full registration trace from frozen source checkout.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {loadSourceGraph} from './sre-source-loader.mjs';
import {traceRegistration} from './sre-registration-trace.mjs';
import {traceBenchmark} from './sre-registration-trace-benchmark.mjs';
import {geometryFixture} from './sre-geometry-evidence.mjs';
import {classroomFixture,classroomBenchmark} from './sre-classroom-corpus.mjs';
const hashes={
  "markerless-registration.js": "59dba073c8366ebb2e54c04ff6516876098bfa6c",
  "profile-authoring.js": "7a7764c555f64fccd4761f0e0591bd34ce8160e3",
  "omr-image.js": "8438fdccd6226b4dbec0d6f285d76fb541f94640",
  "semantic-registration.js": "87bf2dcf67d2a443bc59f0c3ea73989c46beee6e",
  "completed-structure.js": "7bfb7d07aedb4bcb2a67d71f7fe41b4cd4e0fcf2",
  "content-registration.js": "7f7273aaeebb34463f710e7107f529a6161c7562",
  "bubble-registration.js": "58371b230c920964542f03287b010ff1079d419d",
  "printed-landmarks.js": "187836eee8cc0d99a264ab1d20e344f89653c8af",
  "completed-handwriting.js": "0ad5b3493801949ba888c133ee210b2b9cc8257b",
  "psa-mc/raster.js": "a104f46fea53be0aa0c24a4b0777410dee9b9a7c",
  "psa-mc/structure.js": "8cea1cbc78c9193fa04b4025151402a36f5f02d7",
  "nr-registration-advice.js": "f48ef2481401cbe927dce81fbf592b9873bec468",
  "block-refinement.js": "f74a662408bc3c1c672351db9e49137ab92bbae1",
  "document-semantics.js": "01b2050ec44c3545087d63b678802daa8121b8ef",
  "projective.js": "b8909ccf9ef1e474a9b6ce409bceaf03d5c35961",
  "marks.js": "10a78f15c02714cbb0281705d2dedbb9854df2ee",
  "psa-nr/pixels.js": "b4649e077aac8e4c6d5c3060702016eba2859533",
  "psa-nr/hog.js": "74ace0a46e9c7152007c2bcc69a2f8b64503c360",
  "cpas-recognition/handwriting-boxes.js": "a1224997b6acd7994e452ba2c73a7f509c64eea6",
  "cpas-recognition/handwriting.js": "1dc479b5c8a4dbd2221cc7c13babe089157382bc",
  "cpas-recognition/digit-cnn.js": "bbbd5282bb6d732813c54a620a85c7e8607d15d0",
  "psa-nr/geometry.js": "8f9390a40bbc8c277838a7156e42d0fbab98440b",
  "profile-omr.js": "b367a2d555dc50073de473755d52b86ad2e1f4ce"
};
const root=resolve(process.argv[2]??'.');
const modules=Object.fromEntries(Object.entries(hashes).map(([name,sha])=>{const b=readFileSync(resolve(root,'app/src',name));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,'Source drift '+name);return [name,{sha,source:b.toString('utf8')}];}));
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8'),report=n=>JSON.parse(read(n).match(/```json\s+([\s\S]*?)\s+```/)[1]);
assert.deepEqual(traceBenchmark(modules,traceRegistration,geometryFixture,loadSourceGraph),report('RRE-23A-B-REGISTRATION-RUNTIME-TRACE.md'));
for(const [file,conditions,families] of [['sre-classroom-controls-a.json',['ordinary','weakMark','shadow'],[0,1]],['sre-classroom-controls-b.json',['blur','lowContrast','changedDigits'],[0]],['sre-classroom-controls-c.json',['occludedRow'],[0]]])assert.deepEqual(classroomBenchmark(modules,traceRegistration,loadSourceGraph,classroomFixture,conditions,families),JSON.parse(read(file)));
console.log('PASS full original SRE trace and validated mixed-sheet comparator');
