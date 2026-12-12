import test from 'node:test';
import assert from 'node:assert/strict';
import {promoteScannerMc,evaluateScannerMc,compareScannerNumerical,thresholds} from '../alberta-scanner-test/src/marks-d9jk2.js';

const I=[1,0,0,0,1,0,0,0,1];
const mc={id:'MC1',kind:'mc',choices:'ABCD'.split('').map((symbol,i)=>({symbol,x:22+i*26,y:20,radius:8}))};
const nr=Array.from({length:2},(_,i)=>({id:'NR'+(i+1),kind:'nr',slots:Array.from({length:4},(_,j)=>({id:'S'+j,choices:[...'0123456789',...(j===1||j===2?['.']:[])].map((symbol,k)=>({symbol,x:20+(i*4+j)*27,y:48+k*25,radius:8}))}))}));
const all=[...mc.choices,...nr.flatMap(i=>i.slots.flatMap(s=>s.choices))];
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
function raster(fills=[],options={}){
 const width=240,height=325,values=new Uint8Array(width*height).fill(245);
 for(const c of all)for(let y=c.y-11;y<=c.y+11;y++)for(let x=c.x-11;x<=c.x+11;x++){
  const dx=x-c.x,dy=y-c.y,d=Math.hypot(dx,dy)/c.radius;
  if(d>=.83&&d<=1.13&&c!==options.missing)values[y*width+x]=25;
  if(nr.some(i=>i.slots.some(s=>s.choices.includes(c)))){
   const gx=Math.floor((dx+3)/2),gy=Math.floor((dy+5)/2);
   if(c.symbol==='.'?Math.abs(dx)<=1&&Math.abs(dy-2)<=1:gx>=0&&gx<3&&gy>=0&&gy<5&&glyphs[Number(c.symbol)][gy*3+gx]==='1')values[y*width+x]=25;
  }
  const fill=fills.find(f=>f.c===c);
  if(fill&&d<=.76)values[y*width+x]=fill.gray??25;
 }
 return {width,height,values};
}
const mark=(i,j,d,gray)=>({c:nr[i].slots[j].choices.find(c=>c.symbol===d),gray});
const mcPrimary=(status,rawText,review=false)=>({id:'MC1',kind:'mc',status,rawText,review,inferred:'D',confidence:.99,choices:mc.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))});
const nrPrimary=i=>({id:i.id,kind:'nr',status:'ambiguous',rawText:null,review:true,slots:i.slots.map(s=>({choices:s.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))}))});






import {gradeScan} from '../alberta-scanner-test/src/grading.js';
import {captureReading,attachBatchEvidence,recognitionAuditCsv,csvCell} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const template={id:'t',revision:1,items:[{id:'MC1',kind:'mc',choices:[...'ABCD']},...nr.map(i=>({id:i.id,kind:'nr',slots:i.slots.map(s=>s.choices.map(c=>c.symbol))}))]};
const key={template,answers:{MC1:'A',NR1:'12',NR2:'7'}};
const grade=items=>gradeScan({template,observation:{items},history:[]},key);
const synthetic=(second=185)=>raster([{c:mc.choices[0]},{c:mc.choices[2],gray:second}]);
const nrReads=()=>compareScannerNumerical(raster([mark(0,0,'1'),mark(0,1,'2'),mark(1,0,'7')]),nr,nr.map(nrPrimary),[],null,{promote:true});

import {readStudentNrWeightedShadow,scannerNumericalSourceItems} from '../alberta-scanner-test/src/marks-d9jk2.js';
import {parseStudentNrReference,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
test('full raster weighted readers are separate and measured',()=>{const img=raster([mark(0,0,'1'),mark(0,1,'2'),mark(1,0,'7')]),primary=nr.map(nrPrimary),source=scannerNumericalSourceItems(nr,primary),rs=readStudentNrWeightedShadow(img,source);assert(rs.size===2);for(const r of rs.values()){assert(r.feathered.slots.length===4&&r.empirical.slots.length===4&&r.tolerant.slots.length===4);assert(r.empirical.slots.flatMap(s=>s.choices).some(c=>Number.isFinite(c.signal)&&c.effectiveSamples>=12&&c.weightedWitnesses>=3));}});
test('shadow operational fields and baseline measurements unchanged',()=>{for(const img of [raster([mark(0,0,'1'),mark(0,1,'2'),mark(1,0,'7')]),raster([mark(0,0,'1'),mark(0,0,'2')]),raster([])]){const p=nr.map(nrPrimary),a=compareScannerNumerical(img,nr,p,[],null,{promote:true,weightedShadow:false}),b=compareScannerNumerical(img,nr,p,[],null,{promote:true});for(let j=0;j<a.length;j++){for(const k of ['status','rawText','review','reasons','slots','nrOperational','nrMaskRecovery','nrStudentMask','nrStudentMaskEnsemble'])assert.deepEqual(a[j][k],b[j][k]);for(const e of a[j].bubbleAudit)assert.deepEqual(e,b[j].bubbleAudit.find(v=>v.engine===e.engine));assert(b[j].bubbleAudit.length===7&&b[j].bubbleAudit.filter(v=>v.shadow).every(v=>!v.selected));assert(b[j].nrWeightedShadow&&!b[j].nrWeightedShadow.error);}}});
test('genuine double mark cannot become final through shadow',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,0,'2')]),nr,nr.map(nrPrimary),[],null,{promote:true})[0];assert(r.review&&r.rawText===null&&!r.nrMaskRecovery?.accepted);});
test('shadow does not change grading or marking reason',()=>{const img=raster([mark(0,0,'1'),mark(0,0,'2')]),p=nr.map(nrPrimary),a=compareScannerNumerical(img,nr,p,[],null,{promote:true,weightedShadow:false}),b=compareScannerNumerical(img,nr,p,[],null,{promote:true});const ga=attachBatchEvidence(grade(a),a),gb=attachBatchEvidence(grade(b),b);assert(ga.score===gb.score&&ga.pending===gb.pending);assert.deepEqual(ga.items.map(i=>i.reason),gb.items.map(i=>i.reason));});
test('audit reports weighted support and reader identity',()=>{const r=nrReads(),g=attachBatchEvidence(grade(r),r),csv=recognitionAuditCsv({results:[{page:1,grade:g}]});assert(csv.includes('nr-glyph-mask-empirical')&&csv.includes('nr-glyph-mask-feathered')&&csv.includes('Effective samples')&&csv.includes('Weighted residual bias'));});
test('reference comparator includes each experimental reader',()=>{const r=nrReads(),ref=parseStudentNrReference('Page,Question,Response\n1,NR1,12\n1,NR2,7'),a=auditStudentNrPage(ref,1,template,r,key.answers);for(const n of ['tolerant','feathered','empirical']){const x=a.engines[n];assert(x.compared===2&&x.exact+x.incorrect+x.review===2);}assert(a.engines.operational.exact===2);});
test('aggregate shadow counts include each experimental reader',()=>{const d=createScannerDiagnostics('12345678'),r=nrReads();d.studentReading({status:'read',items:r});const j=JSON.parse(d.json()),w=j.studentRecognition.nrWeightedShadow;assert(j.recognitionRevision==='D9k4s-v21'&&w.errors===0&&w.readers.empirical.items===2&&w.readers.feathered.items===2&&w.readers.tolerant.items===2);});
