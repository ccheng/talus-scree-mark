// R6: test document OCR substitution at the semantic boundary, not just
// isolated label recall. Compare actual existing Tesseract tokens and Tiny
// tokens through the same production reconcileDocumentSemantics function.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {join} from 'node:path';import assert from 'node:assert/strict';
import {semanticTokens,reconcileDocumentSemantics} from '../../../app/src/document-semantics.js';
import {block as makeBlock} from '../../../app/src/r8/reconstruct.js';
import {mappingContract} from '../../../app/src/r8/association.js';
import {labelTokens,labelFor} from '../../../app/src/mirage/advice.js';
const read=f=>JSON.parse(readFileSync(f,'utf8')),files=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(d,e.name)):[join(d,e.name)]);
const native=new Map([...read(join(process.argv[3],'product-evidence.json')),...read(join(process.argv[4],'evidence/product-evidence.json'))].map(p=>[p.family,p]));
const prior=new Map();
for(const f of files(process.argv[5]).filter(f=>/mirage-r3-baseline-.*\.json$/.test(f))){
 const q=read(f);assert(q.completed);for(const p of q.rows)prior.set(q.browser+'/'+p.family,p);
}
const details=[];
const structural=t=>/^(?:number:|nr:|heading-|choices-header)/.test(t.key);
for(const f of files(process.argv[2]).filter(f=>/\/ocr-tiny-.*\.json$/.test(f))){
 const q=read(f);assert(q.completed);for(const p of q.rows){
  const old=prior.get(q.browser+'/'+p.family);assert(old,'Missing Tesseract baseline '+p.family);const row=native.get(p.family),a=p.arms.find(a=>a.arm==='rectified-whole'),region={x:a.bounds[0],y:a.bounds[1],width:a.bounds[2]-a.bounds[0],height:a.bounds[3]-a.bounds[1]};
  const lines=a.text.map(t=>{const [x,y,X,Y]=t.bbox;return {words:[{text:t.string,confidence:100*t.score,bounds:{x:region.x+x*region.width/1000,y:region.y+y*region.height/1000,width:(X-x)*region.width/1000,height:(Y-y)*region.height/1000}}]}});
  const tiny=semanticTokens(lines).filter(structural),baseline=old.tokens.filter(structural);
  // Construct only complete native geometry for this adapter replay. IDs are
  // neutral, deliberately not from renderer truth. This is not full discovery.
  const components=row.native.filter(mappingContract).map((g,i)=>{const b=makeBlock(g,(g.kind===1?'MC':'NR')+(i+1));return {...b,id:'probe-'+i}});
  const draft={page:{width:612,height:792},components,diagnostics:[],conflictRegions:[]};
  const opts={nrSearchHints:row.locks},o=reconcileDocumentSemantics(draft,baseline,opts),n=reconcileDocumentSemantics(draft,tiny,opts);
  const summary=t=>({headings:t.filter(t=>t.key.startsWith('heading-')||t.key==='choices-header').length,nr:t.filter(t=>t.key.startsWith('nr:')).length,mc:t.filter(t=>t.key.startsWith('number:')).length});
  const matches=baseline.filter(t=>tiny.some(u=>u.key===t.key&&Math.hypot(u.bounds.x+u.bounds.width/2-t.bounds.x-t.bounds.width/2,u.bounds.y+u.bounds.height/2-t.bounds.y-t.bounds.height/2)<5));
  const outcomes=r=>({components:r.components.length,removed:draft.components.length-r.components.length,conflicts:r.conflictRegions.length,numberSuggestions:r.documentSummary.numberSuggestions,headingRows:r.documentSummary.withheldHeadingRows,conflictReasons:r.conflictRegions.map(c=>c.reason)});
  details.push({browser:q.browser,family:p.family,baseline:summary(baseline),tiny:summary(tiny),sameLocalized:summary(matches),old:outcomes(o),candidate:outcomes(n),baselineMs:old.ms,tinyMs:a.ms});
 }
}
assert.equal(details.length,106);const totals={};for(const d of details){const c=totals[d.browser]??={};for(const source of ['baseline','tiny','sameLocalized','old','candidate'])for(const [k,v] of Object.entries(d[source]))if(typeof v==='number')c[source+'.'+k]=(c[source+'.'+k]??0)+v}
const report={totals,details,decision:'Tesseract substitution not qualified; full document semantics and registration require separate safety qualification.'};
writeFileSync('ocr-r6-document.json',JSON.stringify(report));console.log('OCR_R6_DOCUMENT '+JSON.stringify({totals,decision:report.decision}));
