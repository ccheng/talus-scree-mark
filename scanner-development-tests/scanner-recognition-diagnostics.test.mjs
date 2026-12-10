import test from 'node:test';
import assert from 'node:assert/strict';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
test('student recognition exports only aggregate cause counts',()=>{const d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:[{id:'SECRET',kind:'nr',review:true,rawText:'SECRET',recognitionTrace:{unobservable:true,poseDisagreement:true}}]});d.studentReading({status:'error',registration:{reasons:['SECRET']}});const j=d.json();assert.ok(!j.includes('SECRET'));assert.equal(JSON.parse(j).studentRecognition.nr.unobservable,1);assert.equal(JSON.parse(j).studentRecognition.failed,1);});
