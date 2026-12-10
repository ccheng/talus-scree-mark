import test from 'node:test';
import assert from 'node:assert/strict';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
test('aggregate diagnostic export excludes input data and identities',()=>{
 const d=createScannerDiagnostics('12345678'),secret='CONFIDENTIAL-ASSESSMENT';
 d.pages({pdfPage:{width:612,height:289.44},width:1980,height:936,name:secret,pixels:[secret]},null);
 d.stage('mc-validation');d.fail(secret);
 const row={number:99,points:[[10,20],[20,20],[30,20],[40,20]],observed:[true,true,true,true],rawText:secret};
 const native={mc:{rows:[row],outlines:[[10,20,4,1]],observations:{outlines:1,glyphs:4}},nr:{proposals:[]}};
 const established={components:[{kind:'mc',items:[{id:secret,choices:[{x:10,y:20,radius:4,symbol:secret},{x:20,y:20,radius:4,symbol:secret}]}]}],issues:[secret]};
 d.layout(established,native,1);d.probe('reference-native','ok',native.mc,1,612,false);d.finish(false);
 const json=d.json(),report=JSON.parse(json);
 assert.ok(!json.includes(secret));assert.ok(!json.includes('rawText'));assert.ok(!json.includes('points'));assert.ok(!json.includes('symbol'));assert.equal(report.failure,'unclassified');assert.equal(report.layout.corroboration.withUniqueCompleteNumberedRow,1);assert.equal(report.probes[0].mc.numberedCompleteRows,1);
});
test('reconstruction records aggregate loss and alignment only',()=>{
 const d=createScannerDiagnostics('12345678');d.reference({count:8,matched:5,scores:[.5,.8],dimensionRejected:1,alignmentRejected:2,mode:'second-brightest',changed:20,dark:10,darkLost:3,total:100});
 const r=JSON.parse(d.json()).reconstruction;assert.equal(r.brightenedFraction,.2);assert.equal(r.firstPageDarkToLightFraction,.3);assert.equal(r.matched,5);
});
