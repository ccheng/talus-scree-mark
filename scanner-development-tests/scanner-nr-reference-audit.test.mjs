import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStudentNrReference,validateStudentNrReference,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const template={items:[{id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>[...s])}]};
const keys={NR1:'25'};
const read=(text,review=false,status='single')=>({status,review,rawText:text});
const obs=(r)=>[{id:'NR1',kind:'nr',nrStudentAudit:{mask:r,primary:read(null,true,'ambiguous')}}];
const throws=f=>{try{f();return false}catch{return true}};
const checks=[
 ['manual reference is one-based and preserves exact response',()=>{const r=parseStudentNrReference('Page,Question,Response\r\n1,NR1,"25--"\r\n');assert(r.kind==='teacher-reference'&&r.records.get('1:NR1').response==='25  ');}],
 ['Python comparator uses zero-based pages and skips flagged readings',()=>{const r=parseStudentNrReference('Page,Type,Question,Detected,Review\n0,MC,1,A,False\n0,NR,1,25--,False\n1,NR,1,34--,True');assert(r.kind==='python-comparator'&&r.records.get('1:NR1').response==='25  '&&r.records.get('2:NR1').response===null&&r.skipped===1);}],
 ['duplicate or out-of-range reference fails explicitly',()=>{assert(throws(()=>parseStudentNrReference('Page,Question,Response\n1,NR1,1\n1,NR1,2'))&&throws(()=>validateStudentNrReference(parseStudentNrReference('Page,Question,Response\n2,NR1,1'),template,1)));}],
 ['exact agreement and grading disagreement are independently measured',()=>{const r=parseStudentNrReference('Page,Question,Response\n1,NR1,24');const a=auditStudentNrPage(r,1,template,obs(read('25  ')),keys);assert(a.engines.mask.incorrect===1&&a.engines.mask.falseCredit===1&&a.engines.primary.review===1);}],
 ['wrong response can still agree on zero grade',()=>{const r=parseStudentNrReference('Page,Question,Response\n1,NR1,24');const a=auditStudentNrPage(r,1,template,obs(read('26  ')),keys);assert(a.engines.mask.incorrect===1&&a.engines.mask.gradeAgree===1);}],
 ['reference review is not counted as truth',()=>{const r=parseStudentNrReference('Page,Type,Question,Detected,Review\n0,NR,1,25--,True');const a=auditStudentNrPage(r,1,template,obs(read('25  ')),keys);assert(a.referenceReview===1&&a.matched===0&&a.engines.mask.compared===0);}],
 ['diagnostics export only fixed aggregate counters',()=>{const r=parseStudentNrReference('Page,Question,Response\n1,NR1,25');const d=createScannerDiagnostics('12345678');d.studentReferenceStart(validateStudentNrReference(r,template,1));d.studentReferencePage(auditStudentNrPage(r,1,template,obs(read('25  ')),keys));const j=JSON.parse(d.json());assert(j.nrStudentReference.engines.mask.exact===1&&j.nrStudentReference.matched===1&&!JSON.stringify(j).includes('NR1')&&!JSON.stringify(j).includes('rawText')&&!JSON.stringify(j).includes('25  '));}]
];
for(const [name,fn] of checks)test(name,fn);
test('a single reading without actual text remains review, never blank',()=>{const r=parseStudentNrReference('Page,Question,Response\n1,NR1,----');const a=auditStudentNrPage(r,1,template,obs(read(null)),keys);assert(a.engines.mask.review===1&&a.engines.mask.exact===0);});
