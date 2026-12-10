import test from 'node:test';
import assert from 'node:assert/strict';
import {keyPoseSummary} from '../alberta-scanner-test/src/scanner-key-probe.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
const pairs=Array.from({length:6},(_,i)=>Array.from({length:4},(_,j)=>({row:String(i),from:{x:20+j*12,y:20+i*15},to:{x:1.1*(20+j*12)+8,y:1.05*(20+i*15)-4}}))).flat();
test('axis-scaled pose produces negligible held-out residual',()=>{const p=keyPoseSummary(pairs);assert.ok(p.axisScale.rms<.001);assert.ok(p.translation.rms>1);});
test('privacy projection excludes answers, ids, coordinates, arbitrary reason text',()=>{const d=createScannerDiagnostics('12345678');const secret='PRIVATE';d.keyRegistration({status:'partial',items:[{rawText:secret}],registration:{reasons:[secret]},keyTrace:{global:{status:'proposed',matrix:[secret]}}},1,2);d.keyGeometry({status:'review',mc:{status:'unresolved',reason:'missing-key-question',missing:[secret],diagnostics:{pose:keyPoseSummary(pairs),raw:secret}},nr:{reason:secret}});d.keyReading({status:'unresolved',reason:'missing-key-question',id:secret});assert.ok(!d.json().includes(secret));assert.equal(JSON.parse(d.json()).keyGeometry.mc.missing,1);});
