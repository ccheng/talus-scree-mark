import {readFileSync} from 'node:fs';
import * as mod from './sre-mark-evidence.mjs';
import {experimentFusion} from './sre-hypothesis-fusion.mjs';
const read=n=>readFileSync(new URL('../../app/src/'+n,import.meta.url),'utf8');const strip=s=>s.replace(/^import .*;\s*$/gm,"").replace(/\bexport (?=(function|const|class|let|var)\b)/g,"").replace(/export \{[^}]+\};/g,"");
const build=s=>Function(strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n'+strip(s)+'\nreturn {observeBubble,readBubbleRegions,measureNumericalBlankInk};')();const marks=read('marks.js');console.log(JSON.stringify(experimentFusion(mod,build(marks),build(mod.instrumentMarks(marks))),null,2));
