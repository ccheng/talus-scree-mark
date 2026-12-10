import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePixel,compareReferencePixels} from '../alberta-scanner-test/src/scanner-reference-compare.js';
test('one white sample removes a common mark with max but not second-highest',()=>{
 const pixels=[20,20,20,20,20,20,20,250];
 assert.equal(referencePixel(pixels,'brightest'),250);
 assert.equal(referencePixel(pixels,'second-brightest'),20);
 assert.equal(referencePixel(pixels,'percentile85'),20);
});
test('one bright outlier cannot erase persistent print under second-highest or percentile85',()=>{
 const pixels=[20,20,20,20,20,20,20,250];
 const result=compareReferencePixels([pixels],[20]);
 assert.equal(result[0].meanAbsoluteError,230);
 assert.equal(result[1].meanAbsoluteError,0);
 assert.equal(result[2].meanAbsoluteError,0);
});
test('several unmarked samples recover a blank without erasing stable print',()=>{
 const result=compareReferencePixels([[20,20,20,250,250,250,250,250],[20,20,20,20,20,20,20,20]],[250,20]);
 assert.ok(result.every(r=>r.meanAbsoluteError===0));
});
test('full-stack 85th percentile retains some common marks',()=>{
 const samples=[...Array(15).fill(60),250,250];
 assert.equal(referencePixel(samples,'percentile85'),60);
 assert.equal(referencePixel(samples,'second-brightest'),250);
});
