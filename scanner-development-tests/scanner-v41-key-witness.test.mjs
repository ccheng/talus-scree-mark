import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifyUnknownKeyPatternsV41,summarizeUnknownKeyV41,inspectKeyHandVeto,qualifiedCnnArbitration} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {summarizeRectHandFailure} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const pattern=x=>Array.from({length:5},()=>Array(113).fill(x));
const neg=['5','6','7'].flatMap(symbol=>[0,1,2].map(j=>({id:'N'+symbol,j,symbol,state:'unfilled',pattern:pattern(.05),provenance:'measured'})));
const pos=['6','7'].flatMap(symbol=>[0,1].map(j=>({id:'P'+symbol,j,symbol,state:'filled',pattern:pattern(.85),provenance:'measured'})));
const target={id:'U',j:0,symbol:'5',state:'unknown',pattern:pattern(.05),provenance:'measured'};
const q=s=>qualifyUnknownKeyPatternsV41(s)[0];
test('cross-glyph controls use their own glyph masks and never the target truth',()=>{
 assert.equal(q([target,...neg,...pos]).reason,'negative-candidate');
 const f=[q([target,...neg,...pos])];assert.equal(summarizeUnknownKeyV41(f,{U:'1234'}).trueNegative,1);assert.equal(summarizeUnknownKeyV41(f,{U:'5234'}).falseNegative,1);
 assert.equal(q([target,...neg,...pos.slice(0,3)]).reason,'positive-controls');
 assert.equal(q([target,...neg,{...pos[0],pattern:pattern(.05)},...pos.slice(1)]).reason,'positive-controls');
 assert.equal(q([{...target,flagged:true},...neg,...pos]).reason,'flagged');
 assert.equal(q([{...target,pattern:null},...neg,...pos]).reason,'pattern-unavailable');
 assert.equal(q([{...target,pattern:null,provenance:'manual'},...neg,...pos]).reason,'provenance');
 assert.equal(q([{...target,pattern:pattern(.8)},...neg,...pos]).reason,'target-uncertain');
 assert.equal(q([target,...neg.filter(x=>!(x.symbol==='5'&&x.j===0)),...pos]).reason,'insufficient-negatives');
});
const makeH=()=>{const word='1234',r={status:'single',review:false,rawText:word};return {variants:Object.fromEntries(['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB','tinyHandRowA'].map(n=>[n,r])),poseSlots:[...word].map((label,j)=>({poses:[{label:j===0?'9':label,confidence:.98},{label:j===0?'9':label,confidence:.98}],tiny:Array.from({length:4},()=>({status:'glyph',label,confidence:.95}))}))}};
test('localized shadow requires all four Tiny witnesses and corroborating row, with no full-answer conflict',()=>{
 let h=makeH();assert(qualifiedCnnArbitration(h,'1234'));assert.equal(inspectKeyHandVeto(h,'1234').cnnConsensusConflict,1);
 h=makeH();h.poseSlots[0].tiny[3].label='9';assert(!qualifiedCnnArbitration(h,'1234'));
 h=makeH();delete h.variants.tinyHandRowA;assert(!qualifiedCnnArbitration(h,'1234'));
 h=makeH();h.variants.tinyHandRowB={status:'single',rawText:'9234',review:false};assert(!qualifiedCnnArbitration(h,'1234'));
 h=makeH();h.poseSlots[1].poses[1]=null;assert(!qualifiedCnnArbitration(h,'1234'));
 h=makeH();h.variants.handwritingPoseA={status:'single',rawText:'9234',review:false};assert(!qualifiedCnnArbitration(h,'1234'));
});
test('handwriting diagnostics do not modify the leading reader',()=>{
 assert.equal(summarizeRectHandFailure({variants:{handRowRectFusion:{status:'single',review:false}}}).resolved,1);
 assert.equal(summarizeRectHandFailure({variants:{handRowRectFusion:{status:'ambiguous',review:true}},poseSlots:[]}).weakOrMissingRows,1);
});
test('v41 exports aggregate counters only',()=>{const d=createScannerDiagnostics('12345678');d.v41KeyUnknown({sites:1,secret:'PRIVATE',details:{flagged:1,secret:'PRIVATE'}});d.v41KeyHandVeto({items:1,secret:'PRIVATE'});d.v41TransferAcquisition({attempted:1,secret:'PRIVATE'});d.v41HandFailure({items:1,secret:'PRIVATE'});assert(!d.json().includes('PRIVATE'));});
