import test from 'node:test';
import assert from 'node:assert/strict';
import {corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {compareReferenceReadings,compareNumericalGeometry} from '../alberta-scanner-test/src/scanner-reference-comparison.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
const page={width:200,height:200};
const row=(number,y)=>({number,header:true,observed:4,points:[20,35,50,65].map(x=>({x,y,radius:3}))});
const one=row(1,20),two=row(2,35),three=row(3,50);
function samples(){return [{index:1,rows:[one,two,three]},{index:2,rows:[one,three]}];}
test('registered blank provides missing independent row vote without fake PDF sample',()=>{
 const a=samples();
 const control=corroborateScannerMc(a,page);
 assert.equal(control.status,'unresolved');
 const r=corroborateScannerMc(a,page,[],{blankRows:[two]});
 assert.equal(r.status,'corroborated');assert.equal(r.stats.blankRecovered,1);assert.equal(r.stats.finalAccepted,3);assert.equal(a.length,2);
});
test('contradictory number and blank-only row cannot authorize geometry',()=>{
 const r=corroborateScannerMc(samples(),page,[],{blankRows:[{...two,number:7},row(4,65)]});
 assert.equal(r.status,'unresolved');assert.equal(r.stats.blankConflicts,1);assert.equal(r.stats.blankRecovered,0);
});
test('missing physical ring cannot be invented by a supplied blank',()=>{
 const missing={...two,observed:3,points:two.points.map((p,j)=>j===1?{...p,radius:null}:p)};
 const a=[{index:1,rows:[one,missing,three]},{index:2,rows:[one,three]}];
 assert.equal(corroborateScannerMc(a,page,[],{blankRows:[two]}).status,'unresolved');
 a[0].rings=[two.points[1]];
 assert.equal(corroborateScannerMc(a,page,[],{blankRows:[two]}).status,'corroborated');
});
test('reference comparison separates agreement, disagreement and unreviewed coverage',()=>{
 const items=[1,2,3,4].map((n,i)=>({id:String(n),kind:'mc',status:'single',rawText:'A',review:i===3}));
 const secondary=items.map((v,i)=>({...v,rawText:i===1?'B':'A',review:i===2}));
 const r=compareReferenceReadings({items},{items:secondary});assert.equal(r.agree,1);assert.equal(r.conflict,1);assert.equal(r.primaryOnly,1);assert.equal(r.secondaryOnly,1);assert.equal(r.compared,4);
});
test('NR corroboration requires matching slot symbols and coordinates',()=>{
 const i={kind:'nr',slots:[{choices:[{x:10,y:10,symbol:'1'},{x:10,y:20,symbol:'2'}]}]};
 const profile={components:[{kind:'nr',items:[i]}]},c={usable:true,block:{items:[i]}};
 assert.equal(compareNumericalGeometry(profile,[c]).matched,1);
 assert.equal(compareNumericalGeometry(profile,[c,c]).ambiguous,1);
});
test('fallback preserves rejection and clears abandoned discovery failure; diagnostics omit answer content',()=>{
 const d=createScannerDiagnostics('12345678');d.suppliedBlank({status:'rejected',reason:'blank-contains-marks'});d.fail('nr-validation');d.blankFallback('continue');d.resetBlankAttempt();d.referenceComparison('key',{compared:3,agree:2,rawText:'SECRET'});
 const j=d.json(),r=JSON.parse(j);assert.equal(r.failure,null);assert.equal(r.suppliedBlank.reason,'blank-contains-marks');assert.equal(r.blankFallback.decision,'continue');assert.ok(!j.includes('SECRET'));
});
