import fs from 'node:fs';
import * as lat from '../../app/src/psa-nr/semantic-lattice.js';
import {ellipseCandidates} from '../../app/src/psa-nr/pixels.js';
import {hog324} from '../../app/src/psa-nr/hog.js';
import {infer} from '../../app/src/cpas-recognition/digit-cnn.js';
import {corroborateStructure} from '../../app/src/psa-nr/semantic-structure.js';
import * as c from './corrective.mjs';
import {run} from './experiment.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url));const floats=p=>{const b=read(p);return Float32Array.from({length:b.length/4},(_,i)=>b.readFloatLE(i*4))};const bitmap=s=>Uint8Array.from([...Buffer.from(s,'base64')].flatMap(b=>Array.from({length:8},(_,j)=>(b>>(7-j))&1)));const classify=lat.createClassifier({hog324,infer,labels:JSON.parse(read('../../app/assets/psa-mc/glyph-bank.json')).labels,bank:floats('../../app/assets/psa-mc/glyph-bank.f32'),weights:floats('../../app/assets/cpas/adapted.f32')});console.log(JSON.stringify(run({lat,c,ellipseCandidates,corroborateStructure,fonts:JSON.parse(read('./fonts.json')),bitmap,classify}),null,2));
