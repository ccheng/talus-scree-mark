import {readFileSync} from 'node:fs';
import {instrumentMarks,run} from './sre-mark-evidence.mjs';
const read=n=>readFileSync(new URL('../../app/src/'+n,import.meta.url),'utf8');
const strip=s=>s.replace(/^import .*;\s*$/gm,"").replace(/\bexport (?=(function|const|class|let|var)\b)/g,"");
const build=s=>Function(strip(read('omr-image.js'))+'\n'+strip(read('projective.js'))+'\n'+strip(s)+'\nreturn {observeBubble,readBubbleRegions,measureNumericalBlankInk};')();
const marks=read('marks.js');console.log(JSON.stringify(run(build(marks),build(instrumentMarks(marks))),null,2));
