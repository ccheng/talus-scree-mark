import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeStudentQualification} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

const sample={kind:'python-comparator',expected:2,matched:2,missing:0,referenceReview:0,engines:{maskEnsemble:{compared:2,exact:2,incorrect:0,review:0,gradeAgree:2,falseCredit:0,falseDenial:0}}};
const checks=[
 ['complete exact comparison is descriptive, not promotion',()=>{const q=summarizeStudentQualification(sample);assert(q.complete&&q.exact&&q.referenceKind==='python-comparator'&&!('promoted' in q));}],
 ['incomplete reference cannot qualify as exact full batch',()=>{const r={...sample,matched:1,missing:1,engines:{maskEnsemble:{...sample.engines.maskEnsemble,compared:1,exact:1,gradeAgree:1}}};assert(!summarizeStudentQualification(r).complete&&!summarizeStudentQualification(r).exact);}],
 ['inconsistent counts cannot qualify',()=>{const q=summarizeStudentQualification({...sample,engines:{maskEnsemble:{...sample.engines.maskEnsemble,exact:1}}});assert(!q.consistent&&!q.exact);}],
 ['external witness reasons exported as aggregate counters',()=>{const d=createScannerDiagnostics('12345678');d.keyReading({status:'review',items:[{id:'NR1',kind:'nr',review:true,nrKeyRecovery:{candidates:1,externalRecovered:1,recovered:1}}]});const j=JSON.parse(d.json());assert(j.recognitionRevision==='D9k4s-v14.1'&&j.keyReading.nrKeyRecovery.externalRecovered===1&&!JSON.stringify(j).includes('NR1'));}]
];
for(const [name,fn] of checks)test(name,fn);
