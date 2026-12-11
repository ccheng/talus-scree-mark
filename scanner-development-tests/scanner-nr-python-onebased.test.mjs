import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStudentNrReference,validateStudentNrReference,auditStudentNrPage,summarizeStudentQualification} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const template={items:[1,2].map(n=>({id:'NR'+n,kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>[...s])}))};
const csv=rows=>'Page,Type,Question,Detected,Review\n'+rows.join('\n');
const pageRows=p=>['8','2','-','-','3','.','2','7'].map((d,j)=>[p,'NRbox',j+1,d,'False'].join(','));
const checks=[
['actual one-based 17-page eight-slot contract',()=>{const r=parseStudentNrReference(csv(Array.from({length:17},(_,i)=>pageRows(i+1)).flat()));const a=validateStudentNrReference(r,template,17);assert(a.pageBase===1&&a.rows===34&&a.expected===34&&r.records.get('1:NR1').response==='82  '&&r.records.get('17:NR2').response==='3.27');}],
['legacy zero-based audit retains explicit zero',()=>{const r=parseStudentNrReference(csv([...pageRows(0),...pageRows(1)]));assert(validateStudentNrReference(r,template,2).pageBase===0&&r.records.has('2:NR2'));}],
['one-based score summary compares all 17 pages',()=>{const r=parseStudentNrReference('Page,DV,PR_MC,PR_NR\n'+Array.from({length:17},(_,i)=>[i+1,5,10,1].join(',')).join('\n'));const a=validateStudentNrReference(r,template,17);assert(a.pageBase===1&&a.rows===17&&r.records.has(17));}],
['first-page slot swap cannot silently change reference',()=>{const rows=pageRows(1);[rows[0],rows[1]]=[rows[1],rows[0]];let code;try{validateStudentNrReference(parseStudentNrReference(csv(rows)),template,1)}catch(e){code=e.referenceCode}assert(code==='csv-slot-order');}],
['leading blank is not silently left-shifted',()=>{const rows=pageRows(1);rows[0]='1,NRbox,1,-,False';const r=parseStudentNrReference(csv(rows));validateStudentNrReference(r,template,1);assert(r.records.get('1:NR1').response===null);}],
['out of range page is distinct from slot count',()=>{let code;try{validateStudentNrReference(parseStudentNrReference(csv(pageRows(18))),template,17)}catch(e){code=e.referenceCode}assert(code==='csv-page-range');}],
['comparison failure is private and nonqualifying',()=>{const d=createScannerDiagnostics('12345678');d.studentReferenceStart({kind:'python-comparator',rows:34,expected:34,skipped:0,pageBase:1});d.comparisonFailure('csv-slot-count');d.finish(true);const j=JSON.parse(d.json());assert(j.outcome==='complete'&&j.comparisonFailure==='csv-slot-count'&&j.nrStudentReference.incomplete&&j.nrStudentReference.pageBase===1&&summarizeStudentQualification(j.nrStudentReference)===null);}]
];
for(const [name,fn] of checks)test(name,fn);
