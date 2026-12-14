import test from 'node:test';
import assert from 'node:assert/strict';
import {replayNr} from './nr-policy-replay.mjs';
const ok=text=>({text,reliable:true});
test('independent complete readings in either order with no character splicing',()=>{
 for(const [a,b,expected] of [['1234','1284','credit'],['1234',null,'credit'],['1284',null,'review'],
  ['1234','1234','credit'],['1284','1294','deny'],['12 4','1 34','review'],['123','    ','review']]){
  for(const [x,y] of [[a,b],[b,a]])assert.equal(replayNr(ok(x),ok(y),'1234'),expected);
 }
 assert.equal(replayNr(ok('1284'),{text:'1234',reliable:false},'1234'),'review');
});
test('score formatting is an explicit research variable',()=>{
 assert.equal(replayNr(ok('1.2 '),ok('9.99'),'1.20'),'deny');
 assert.equal(replayNr(ok('1.2 '),ok('9.99'),'1.20',{numeric:true}),'credit');
});
