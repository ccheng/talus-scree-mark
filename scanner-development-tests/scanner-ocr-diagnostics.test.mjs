import test from 'node:test';
import assert from 'node:assert/strict';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
test('OCR diagnostic export is aggregate-only and filters unknown engines',()=>{
 const d=createScannerDiagnostics('12345678'),secret='PRIVATE-ASSESSMENT';
 d.ocr({readers:[{name:'Tiny OCR',status:'ok',ms:80,tokens:4,headings:1,numbers:3,confirmedLabels:3,conflictingLabels:0,headingCandidates:1,raw:secret,fullPage:{tokens:3,headings:1,numbers:2,confirmedLabels:2,conflictingLabels:0,headingCandidates:1,raw:secret}},{name:secret,status:'ok'}],headingAgreements:1,numberAgreements:0,headerAgreements:0,conflicts:0,semanticDiscarded:1});
 const json=d.json(),report=JSON.parse(json);
 assert.ok(!json.includes(secret));assert.equal(report.ocr.readers.length,1);assert.equal(report.ocr.readers[0].fullPage.confirmedLabels,2);assert.equal(report.ocr.semanticDiscarded,1);
});
