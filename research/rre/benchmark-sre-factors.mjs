import {readFileSync} from 'node:fs';
import * as mod from './sre-mark-evidence.mjs';
import * as fusion from './sre-hypothesis-fusion.mjs';
import {evaluateFactors} from './sre-factorized-fusion.mjs';
const read=n=>readFileSync(new URL('../../app/src/'+n,import.meta.url),'utf8');const strip=s=>s.replace(/^import .*;\s*$/gm,"").replace(/\bexport (?=(function|const|class|let|var)\b)/g,"").replace(/export \{[^}]+\};/g,"");
const build=s=>Function(strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n'+strip(s)+'\nreturn {observeBubble,readBubbleRegions,measureNumericalBlankInk};')();const marks=read('marks.js');console.log(JSON.stringify(evaluateFactors(mod,fusion,build(marks),build(mod.instrumentMarks(marks))),null,2));
