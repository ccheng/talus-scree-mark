// RRE-23: compare the diagnostic on existing independent-renderer rectified corpora.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {sample,inferV4} from './engine.mjs';
import {fastSetDistribution} from './fast-set-distribution.mjs';
import {unifiedSheetV2} from './unified-sheet-v2.mjs';
const folder=resolve(process.argv[2]),m=JSON.parse(readFileSync(resolve(folder,'manifest.json')));
function image(name){const b=readFileSync(resolve(folder,name));if(b.length!==m.width*m.height)throw Error('Invalid raster: '+name);return {width:m.width,height:m.height,pixels:Float32Array.from(b,p=>p/255)}}
function evaluate(results,truth,groups){
 const out={total:groups.length,correct:0,wrong:0,review:0,unlabelled:0};
 for(const g of groups){const r=results.find(q=>q.id===g.id);if(!Object.hasOwn(truth,g.id)){out.unlabelled++;continue}const raw=truth[g.id];const expected=raw&&typeof raw==='object'?(raw.state==='review'?null:raw.indices??[]):raw==null?[]:[raw];if(!r||r.state==='review'){out.review++;continue}const actual=r.state==='single'?[r.index]:r.state==='multiple'?r.indices??[]:[];if(expected!==null&&actual.join(',')===expected.join(','))out.correct++;else out.wrong++}
 return out;
}
const reference=image(m.reference),api={sample,setDistribution:fastSetDistribution};
for(const t of m.cases){
 const truth=t.truth??m.truth??{},seed=t.candidates.find(c=>c.name==='page-seed');
 if(!seed?.file)throw Error('Missing page-seed input');
 const photo=image(seed.file),start=performance.now(),candidate=unifiedSheetV2(reference,photo,m.groups,api,{cleanBlank:false}),elapsedMs=Math.round(performance.now()-start);
 const bstart=performance.now(),baseline=inferV4(reference,photo,m.groups),baselineMs=Math.round(performance.now()-bstart);
 const record={case:t.name,wrongLayout:t.wrongLayout,identity:candidate.identity,ringRejected:candidate.ringRejected??null,elapsedMs,baselineMs,diagnostic:evaluate(candidate.results,truth,m.groups),baseline:evaluate(baseline.results,truth,m.groups)};
 // Any invalid document admitted is a document-level error regardless of apparent response correctness.
 record.falseDocumentAcceptance=Boolean(t.wrongLayout&&candidate.identity.state==='candidate');
 console.log(JSON.stringify(record));
}
