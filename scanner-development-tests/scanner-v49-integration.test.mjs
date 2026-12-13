import test from 'node:test';
import assert from 'node:assert/strict';
import {projectV48,attachV48} from '../alberta-scanner-test/src/scanner-template-v48.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {qualifyUnknownKeyPatternsV47} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';

function sheet({cols=2,pitch=35,blank=false,double=false,drift=0,erase=false,missingFilled=false}={}){
 const width=900,height=510,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 const items=[],byKey=new Map();
 function choice(id,kind,j,i,x,y){
  const symbol=String(i),key=JSON.stringify([id,j,symbol]);
  const missing=!blank&&id==='N1'&&j===0&&i===(missingFilled?1:0);
  const fill=!blank&&kind==='nr'&&(i===j+1||(double&&j===1&&i===6));
  byKey.set(key,{x,y,kind,key,nominalRadius:10,radius:10,ratio:1,cap:Math.min(1.4,.47*pitch/10)});
  const source={x:x+4,y:y-3};
  const cx=source.x+((kind==='nr'&&[0,4,9].includes(i))?drift:0);
  for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){
   const r=Math.hypot(a,b);
   if(!erase&&((!missing&&r>=9&&r<=11)||(fill&&r<=9)))
    pixels.fill(0,((source.y+b)*width+cx+a)*4,((source.y+b)*width+cx+a)*4+3);
  }
  return {symbol,evidence:{source:missing?null:source,sourceRadius:10,choiceObservable:!missing}};
 }
 for(let m=0;m<6;m++){
  const id='M'+m;
  items.push({kind:'mc',id,choices:[0,1,2,3].map(i=>choice(id,'mc',0,i,40+90*m,30+i*30))});
 }
 for(let n=0;n<cols;n++){
  const id='N'+n;
  items.push({kind:'nr',id,status:'unreadable',review:true,slots:[0,1,2,3].map(j=>({
    choices:Array.from({length:10},(_,i)=>choice(id,'nr',j,i,50+260*n+j*42,160+pitch*i))
  }))});
 }
 return {image:{width,height,pixels},observation:{status:'read',items},geometry:{byKey}};
}
function run(s){return projectV48(s.image,s.observation,s.geometry,1);}
function bank(opts){return run(sheet({...opts,blank:true})).rows.flatMap(s=>[2,3,4,5].map(page=>({...s,page,low:0})));}
import {integrateV49} from '../alberta-scanner-test/src/scanner-integration-v49.js';
import {gradeScan} from '../alberta-scanner-test/src/grading.js';
import {attachBatchEvidence,compactRecognitionAuditCsv,recognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {attachV27Integrated} from '../alberta-scanner-test/src/scanner-integration-v27.js';
import {attachV40Integrated} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
function setup(opts={}){
 const s=sheet(opts),p=run(s);
 const template={id:'mock',revision:1,items:s.observation.items.map(i=>i.kind==='mc'?{id:i.id,kind:i.kind,choices:i.choices.map(c=>c.symbol)}:
   {id:i.id,kind:i.kind,slots:i.slots.map(g=>g.choices.map(c=>c.symbol))})};
 s.observation.registration={status:'registered'};
 const target=s.observation.items.find(i=>i.id==='N1');
 target.recognitionTrace={unobservable:true};target.handwritingShadow={status:'ambiguous',review:true,slots:[],variants:{}};
 const obs=attachV40Integrated(attachV27Integrated(s.observation,template).observation,template).observation;
 const shadow=attachV48(obs,p,bank(opts),s.geometry);
 return {template,proofs:shadow.proofs,observation:{...obs,items:shadow.items},trace:p.trace};
}
const run49=(s,enabled=true)=>integrateV49(s.observation,s.template,s.proofs,1,enabled);
const target=s=>s.observation.items.find(i=>i.id==='N1');
for(const opts of [{},{cols:3,missingFilled:true},{pitch:30}]){
 test('registered template fallback through score and CSV '+JSON.stringify(opts),()=>{
  const s=setup(opts),before=JSON.stringify(s.observation),v=run49(s);
  assert.equal(v.summary.applied,1,JSON.stringify(v.summary));
  assert.equal(target(v).rawText,'1234');assert.equal(target(v).review,false);
  assert.equal(JSON.stringify(s.observation),before);
  const template=s.template;
  for(const answer of ['1234','5678']){
    const grade=attachBatchEvidence(gradeScan({template,observation:v.observation,history:[]},{template,answers:{N1:answer}}),v.observation.items);
    const item=grade.items.find(i=>i.id==='N1');
    assert.equal(item.points,Number(answer==='1234'));assert(!item.pending);assert(item.recovered);
    assert.equal(item.reason,'template-projected-geometry');
    const batch={results:[{page:1,grade}]};
    assert.match(compactRecognitionAuditCsv(batch),/v49-integrated/);
    assert.match(recognitionAuditCsv(batch),/v49-integrated/);
  }
  assert.equal(s.trace.localPassed,s.trace.passed+s.trace.localGained-s.trace.localLost);
 });
}
test('no promotion on missing evidence, legacy mode, conflicts, multiple marks or unregistered pages',()=>{
 const sample=setup();
 assert.equal(run49(sample,false).summary.applied,0);
 for(const mutate of [
  s=>s.proofs.clear(),s=>s.proofs.get('N1').page++,s=>s.proofs.get('N1').count--,
  s=>s.proofs.get('N1').state='filled',s=>s.observation.registration.status='failed',
  (s,i)=>i.review=false,(s,i)=>i.status='multiple',(s,i)=>i.recognitionTrace.multiple=true,
  (s,i)=>i.slots[1].status='multiple',(s,i)=>i.bubbleAudit.push({engine:'v24-adaptive-.18',shadow:true,groups:[{status:'multiple'}]}),(s,i)=>i.v27Integration.legacy.status='multiple',
  (s,i)=>i.v27Integration.reason='reader-disagreement',
  (s,i)=>i.nrStudentAudit.primary={status:'single',review:false,rawText:'4567'},
  (s,i)=>i.handwritingShadow={status:'single',review:false,rawText:'1235'},
  (s,i)=>i.handwritingShadow.slots=[{symbol:'4'}],
  (s,i)=>i.slots[1].choices[0].evidence.choiceObservable=false,
  (s,i)=>i.nrStudentAudit.v48Projected.rawText='12.3'
 ]){
  const s=structuredClone(sample);mutate(s,target(s));assert.equal(run49(s).summary.applied,0,String(mutate));
 }
 for(const opts of [{double:true},{drift:3},{pitch:22},{cols:1}]){
   if(opts.cols===1){assert.equal(run(sheet(opts)).trace.qualifiedPages,0);continue;}
   assert.equal(run49(setup(opts)).summary.applied,0);
 }
});
test('record advisory disagreement separately from qualified OCR',()=>{
 const s=setup();target(s).handwritingShadow.variants.test={status:'single',review:false,rawText:'1237'};
 const v=run49(s);assert.equal(v.summary.variantConflict,1);assert.equal(v.summary.applied,1);
 const d=createScannerDiagnostics('12345678');d.v49Integration({...v.summary,answer:'private'});d.v49Benchmark(false,120,1);
 assert.equal(JSON.parse(d.json()).v49Benchmark.mode,'classroom');assert(!d.json().includes('private'));
});
import {auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
test('teacher comparison accounts for the applied reader and excludes a reference review',()=>{
 const s=setup(),v=run49(s);
 const ref={kind:'teacher-reference',records:new Map([['1:N0',{response:null}],['1:N1',{response:'1234'}]])};
 const result=auditStudentNrPage(ref,1,s.template,v.observation.items,{N1:'1234'});
 assert.equal(result.referenceReview,1);assert.equal(result.engines.v49Integrated.exact,1);
 assert.equal(result.engines.v40Integrated.review,1);
});
test('expanded contrast neighbourhood and five-pose key experiment stay diagnostic',()=>{
 const pattern=Array.from({length:5},()=>Array(113).fill(0));
 const sites=Array.from({length:8},(_,i)=>({id:'example',j:i%4,symbol:'1',state:i?'unfilled':'filled',pattern,x:i?10+i/2:0,y:0,radius:1,
  photo:{paper:245,contrast:100,interior:pattern.map(a=>a.map(()=>i?0:95))}}));
 const {trace}=qualifyUnknownKeyPatternsV47(sites);
 assert.equal(trace.ink.positiveNoContrast,1);assert.equal(trace.ink.expandedPositivePass,1);
 assert.equal(trace.ink.consensusPositivePass,1);assert.equal(trace.qualifiedBlocks,0);
});
