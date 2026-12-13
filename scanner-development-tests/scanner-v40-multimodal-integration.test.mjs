import test from 'node:test';
import assert from 'node:assert/strict';
import {attachV40Integrated} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {qualifyUnknownKeyPatterns,auditUnknownKeySites} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const fixture=()=>{const t={id:'N',kind:'nr',slots:Array.from({length:4},()=>Array.from('0123456789'))},single={status:'single',rawText:'1234',review:false},prior={status:'ambiguous',rawText:null,review:true},i={id:'N',kind:'nr',...prior,v27Integration:{enabled:true,reason:'insufficient-corroboration',legacy:single},nrStudentAudit:{v27Integrated:prior,v28WeakCorroboration:single,handMultimodalWeak:single},slots:t.slots.map(g=>({choices:g.map(symbol=>({symbol,evidence:{choiceObservable:true}}))})),bubbleAudit:[{engine:'v28-weak-corroboration',status:'single',response:'1234',groups:Array.from({length:4},()=>({}))}]};return {i,t};};
test('v40 recovery requires matching independent handwriting, bubble and legacy readings, preserves inputs and updates slots',()=>{
 const {i,t}=fixture(),before=JSON.stringify(i),r=attachV40Integrated({items:[i]},{items:[t]});
 assert.equal(r.summary.applied,1);assert.equal(r.observation.items[0].rawText,'1234');assert.equal(r.observation.items[0].slots[2].symbol,'3');assert.equal(r.observation.items[0].bubbleAudit.filter(e=>e.selected).length,1);assert.equal(JSON.stringify(i),before);
 assert.equal(attachV40Integrated({items:[i]},{items:[t]},{enabled:false}).observation.items[0].review,true);
});
test('missing evidence, disagreement, multiple, unobservable and disabled integration veto promotion',()=>{
 for(const mutate of [x=>x.nrStudentAudit.handMultimodalWeak={status:'ambiguous',review:true},x=>x.nrStudentAudit.handMultimodalWeak={status:'single',rawText:'1235',review:false},x=>x.v27Integration.reason='multiple-marks',x=>x.recognitionTrace={unobservable:true},x=>x.recognitionTrace={multiple:true},x=>x.slots[0].choices[0].evidence.choiceObservable=false,x=>x.bubbleAudit=[],x=>x.v27Integration.legacy={status:'single',rawText:'1235',review:false},x=>x.v27Integration.enabled=false]){
 const {i,t}=fixture();mutate(i);assert.equal(attachV40Integrated({items:[i]},{items:[t]}).summary.applied,0);
 }
});
const pattern=x=>Array.from({length:5},()=>Array(113).fill(x));
const target={id:'U',j:0,symbol:'5',state:'unknown',pattern:pattern(.05)},neg=[1,2,3].map(j=>({id:'N',j,symbol:'5',state:'unfilled',pattern:pattern(.05)})),pos={id:'P',j:0,symbol:'5',state:'filled',pattern:pattern(.8)};
test('key unknown negative candidates require held-out same-print controls; truth is used only after freezing',()=>{
 const q=qualifyUnknownKeyPatterns([target,...neg,pos]);assert.equal(q[0].reason,'negative-candidate');assert.equal(auditUnknownKeySites(q,{U:'1234'}).trueNegative,1);assert.equal(auditUnknownKeySites(q,{U:'5234'}).falseNegative,1);
 assert.equal(qualifyUnknownKeyPatterns([target,...neg])[0].reason,'insufficient-controls');
 assert.equal(qualifyUnknownKeyPatterns([target,...neg,{...pos,pattern:pattern(.05)}])[0].reason,'positive-control-failure');
 assert.equal(qualifyUnknownKeyPatterns([{...target,pattern:pattern(.8)},...neg,pos])[0].reason,'target-uncertain');
 assert.equal(qualifyUnknownKeyPatterns([{...target,flagged:true},...neg,pos])[0].reason,'unsupported');
 assert.equal(qualifyUnknownKeyPatterns([target,...neg.slice(0,2),pos])[0].reason,'insufficient-controls');
});
test('new diagnostics whitelist aggregate numbers only',()=>{
 const d=createScannerDiagnostics('12345678');d.v40Integration({items:1,recovered:1,secret:'PRIVATE'});d.v40KeyUnknown({sites:1,candidates:1,reasons:{'negative-candidate':1,PRIVATE:1},secret:'PRIVATE'});assert(!d.json().includes('PRIVATE'));assert.equal(JSON.parse(d.json()).v40KeyUnknown.sites,1);
});

import {gradeScan} from '../alberta-scanner-test/src/grading.js';
import {attachBatchEvidence,compactRecognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
test('v40 regrading and comparison use recovered decision and preserve prior reader',()=>{
 const {i,t}=fixture(),template={id:'mock',revision:1,items:[t]},key={template,answers:{N:'1234'}},raw={items:[i]},p=attachV40Integrated(raw,template);
 assert.equal(gradeScan({template,observation:raw,history:[]},key).pending,1);
 const g=attachBatchEvidence(gradeScan({template,observation:p.observation,history:[]},key),p.observation.items);assert.equal(g.pending,0);assert.equal(g.score,1);assert.equal(g.items[0].reason,'weak-multimodal-corroboration');assert(compactRecognitionAuditCsv({results:[{page:1,grade:g}]}).includes('v40-integrated'));
 const a=auditStudentNrPage({kind:'teacher-reference',records:new Map([['1:N',{response:'1234'}]])},1,template,p.observation.items,key.answers);assert.equal(a.engines.v40Integrated.exact,1);assert.equal(a.engines.v27Integrated.review,1);
});
