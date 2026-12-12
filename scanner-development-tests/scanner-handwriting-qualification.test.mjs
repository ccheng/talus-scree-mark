import test from 'node:test';
import assert from 'node:assert/strict';
import {attachHandwritingShadow,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {handPolicy,summarizeHandPose} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {compactRecognitionAuditCsv,recognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={items:[{id:'NR1',kind:'nr',slots:[Array.from('0123456789'),Array.from('0123456789.'),Array.from('0123456789.'),Array.from('0123456789')]}]};
const pose=(label,confidence=.99)=>({label,confidence,runnerUp:'other',runnerConfidence:1-confidence,crop:{background:.98,inkFraction:.12,edgeInkFraction:.01,secret:'PRIVATE'},pixels:'PRIVATE'});
const observation=(word='1.2 ',p=.99)=>({status:'read',items:[{id:'NR1',kind:'nr',status:'single',rawText:'1.3 ',review:false,points:1,handwritingObservation:{observations:Array.from(word,()=>({symbol:null,confidence:0})),poses:Array.from(word,s=>[pose(s===' '?'blank':s,p),pose(s===' '?'blank':s,p),pose(s===' '?'blank':s)])}}]});
test('pose evidence preserves abstention, evaluates independent global hypothesis without changing grades',()=>{
 const o=observation('1.2 ',.90),snap=JSON.stringify(o),r=attachHandwritingShadow(o,t),i=r.observation.items[0];
 assert.equal(JSON.stringify(o),snap);assert.equal(i.rawText,'1.3 ');assert.equal(i.review,false);assert.equal(i.points,1);
 assert.equal(i.handwritingShadow.status,'ambiguous');assert.equal(i.handwritingShadow.variants.handwritingGlobal.rawText,'1.2 ');
 assert.equal(i.handwritingShadow.variants.handwritingRelaxedConsensus.rawText,'1.2 ');
 assert.equal(r.summary.belowThreshold,2);assert.equal(r.summary.globalComplete,1);assert.equal(r.summary.relaxedComplete,1);
 assert(!JSON.stringify(i.handwritingShadow).includes('PRIVATE'));
});
test('disagreement and missing pose are distinct and relaxed consensus never guesses',()=>{
 const o=observation();o.items[0].handwritingObservation.poses[0][1]=pose('9');o.items[0].handwritingObservation.poses[1][0]=null;
 const r=attachHandwritingShadow(o,t);assert.equal(r.summary.poseDisagreement,1);assert.equal(r.summary.noPose,1);
 assert.equal(r.observation.items[0].handwritingShadow.variants.handwritingRelaxedConsensus.review,true);
});
test('pose probability summaries preserve raw top and runner up without pixels',()=>{
 const labels=[...Array.from('0123456789.'),'blank','other'],p={probabilities:Object.fromEntries(labels.map(l=>[l,l==='.'?.81:l==='other'?.12:.006])),crop:{background:.97,edgeInkFraction:.02,pixels:'PRIVATE'}};
 const a=summarizeHandPose(p);assert.equal(a.label,'.');assert.equal(a.confidence,.81);assert.equal(a.runnerUp,'other');assert(!JSON.stringify(a).includes('PRIVATE'));assert.equal(summarizeHandPose({}),null);
});
test('aggregate diagnostics include only counts; optional reference compares all new shadow variants',()=>{
 const a=attachHandwritingShadow(observation('1.2 ',.90),t),d=createScannerDiagnostics('1d73ad26');
 d.handwritingShadow({...a.summary,response:'PRIVATE'});const q=JSON.parse(d.json()).handwritingShadow;assert.equal(q.globalComplete,1);assert.equal(q.slots,4);assert(!d.json().includes('PRIVATE'));
 const reference={kind:'teacher-reference',records:new Map([['1:NR1',{response:'1.2 '}]])};
 const comparison=auditStudentNrPage(reference,1,t,a.observation.items,{'NR1':'1.2 '});
 assert.equal(comparison.engines.handwritingGlobal.exact,1);assert.equal(comparison.engines.handwritingRelaxedConsensus.exact,1);
});
test('compact audit has one row per question and preserves reader decisions; forensic remains per bubble',()=>{
 const h=attachHandwritingShadow(observation('1.2 ',.90),t).observation.items[0];
 const r={engine:'nr-demo',response:'1.3 ',status:'single',selected:true,groups:[{slot:1,status:'single',choices:[{symbol:'1',score:.5},{symbol:'2',score:.1}]}]};
 const batch={results:[{page:1,grade:{items:[{id:'NR1',raw:'1.3 ',effective:'1.3 ',recognitionKind:'nr',recognitionStatus:'single',pending:false,points:1,bubbleAudit:[r],handwritingShadow:h.handwritingShadow,nrReaderSummary:h.nrStudentAudit},{id:'MC1',raw:'A',effective:'A',recognitionKind:'mc',recognitionStatus:'single',points:1,bubbleAudit:[]}]}},{page:2,error:'PRIVATE'}]};
 const csv=compactRecognitionAuditCsv(batch),full=recognitionAuditCsv(batch);
 assert.equal(csv.trimEnd().split('\r\n').length,4);assert.equal(full.trimEnd().split('\r\n').length,3);
 assert(csv.includes('handwritingGlobal'));assert(csv.includes('nr-demo'));assert(csv.includes('Page unreadable'));assert(!csv.includes('PRIVATE'));
});
