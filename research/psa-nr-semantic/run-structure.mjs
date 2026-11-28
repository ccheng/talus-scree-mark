import fs from 'node:fs';
import {createClassifier,bitmap,discoverSemantic} from './semantic-lattice.mjs';
import {corroborateStructure} from './structure-evidence.mjs';
import {checkStructures} from './structure-experiment.mjs';
import {infer} from '../../cpas-preview/src/cpas-recognition/digit-cnn.js';
import {hog324} from '../../cpas-preview/src/psa-nr/hog.js';
const fonts=JSON.parse(fs.readFileSync(new URL('./fonts.json',import.meta.url)));const labels=JSON.parse(fs.readFileSync(new URL('../../cpas-preview/assets/psa-mc/glyph-bank.json',import.meta.url))).labels;const floats=p=>{const b=fs.readFileSync(new URL(p,import.meta.url));return Float32Array.from({length:b.length/4},(_,i)=>b.readFloatLE(i*4))};const classify=createClassifier({infer,hog324,labels,weights:floats('../../cpas-preview/assets/cpas/adapted.f32'),bank:floats('../../cpas-preview/assets/psa-mc/glyph-bank.f32')});console.log(JSON.stringify(checkStructures({fonts,classify,bitmap,discoverSemantic,corroborateStructure}),null,2));
