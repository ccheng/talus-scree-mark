import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStudentNrReference,validateStudentNrReference,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const template={items:[1,2].map(n=>({id:'NR'+n,kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>[...s])}))};
const box=(page,q,d,review='False')=>[page,'NRbox',q,d,review].join(',');
const csv=(rows)=>'Page,Type,Question,Detected,Review\n'+rows.join('\n');
const pageRows=(p)=>['7','2','-','-','1','.','2','5'].map((d,i)=>box(p,i+1,d));
const throws=f=>{try{f();return false}catch{return true}};
const tests=[
['NRbox reconstructs two responses with trailing blanks and decimal',()=>{const r=parseStudentNrReference(csv(pageRows(0)));validateStudentNrReference(r,template,1);assert(r.records.get('1:NR1').response==='72  '&&r.records.get('1:NR2').response==='1.25');}],
['one flagged slot excludes entire response',()=>{const rows=pageRows(0);rows[1]=box(0,2,'2','True');const r=parseStudentNrReference(csv(rows));validateStudentNrReference(r,template,1);assert(r.records.get('1:NR1').response===null&&r.skipped===1);}],
['missing slot or changed order rejected',()=>{assert(throws(()=>validateStudentNrReference(parseStudentNrReference(csv(pageRows(0).slice(1))),template,1)));const rows=pageRows(1);[rows[0],rows[1]]=[rows[1],rows[0]];assert(throws(()=>validateStudentNrReference(parseStudentNrReference(csv([...pageRows(0),...rows])),template,2)));}],
['summary compares only complete NR totals',()=>{const r=parseStudentNrReference('Page,DV,PR_MC,PR_NR\n0,5,12,1');validateStudentNrReference(r,template,1);const obs=[{id:'NR1',nrStudentAudit:{maskEnsemble:{status:'single',rawText:'72  ',review:false}}},{id:'NR2',nrStudentAudit:{maskEnsemble:{status:'blank',rawText:'    ',review:false}}}];const a=auditStudentNrPage(r,1,template,obs,{NR1:'72',NR2:'25'});assert(a.engines.maskEnsemble.agree===1&&a.engines.primary.review===1);}],
['handwriting is distinct comparator',()=>{const r=parseStudentNrReference('Page,NR,Handwriting,Confidence,Bubbles,Key,Status\n0,1,72--,.9,73--,72--,review_required');assert(r.kind==='python-handwriting'&&r.records.get('1:NR1').response==='72  ');}],
['startup export is allowlisted, score export aggregate only',()=>{const d=createScannerDiagnostics('12345678');d.startupFailure('private-name.csv');d.studentReferenceStart({kind:'python-score',rows:1,skipped:0,expected:1});d.studentReferencePage({matched:1,engines:{maskEnsemble:{compared:1,agree:1}}});const j=JSON.parse(d.json());assert(j.startupFailure==='other'&&j.nrStudentReference.engines.maskEnsemble.agree===1&&!JSON.stringify(j).includes('private-name'));}]
];
for(const [name,fn] of tests)test(name,fn);
