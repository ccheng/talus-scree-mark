globalThis.self=globalThis;
import test from 'node:test';
import assert from 'node:assert/strict';
const {tinyScannerTokens}=await import('../alberta-scanner-test/src/scanner-ocr.js');
test('Tiny normalized text boxes map to native page points and join adjacent heading fragments',()=>{
 const region={x:40,y:20,width:200,height:100};
 const tokens=tinyScannerTokens([{region,text:[{string:'Multiple',score:.95,bbox:[10,100,210,200]},{string:'Choice',score:.97,bbox:[220,100,370,200]},{string:'14',score:.99,bbox:[30,400,60,460]}]}]);
 const h=tokens.find(t=>t.key==='heading-mc');assert.ok(h);assert.equal(h.bounds.x,42);assert.equal(h.bounds.y,30);assert.equal(h.bounds.width,72);assert.equal(tokens.filter(t=>t.key==='number:14').length,1);
});
test('distant words on a shared baseline are not a heading',()=>{
 const region={x:0,y:0,width:300,height:100};
 const tokens=tinyScannerTokens([{region,text:[{string:'Multiple',score:.95,bbox:[10,100,100,160]},{string:'Choice',score:.97,bbox:[800,100,900,160]}]}]);assert.equal(tokens.filter(t=>t.key==='heading-mc').length,0);
});
test('five choice letters retain their correct count',()=>{
 const region={x:0,y:0,width:200,height:100};
 const tokens=tinyScannerTokens([{region,text:[...'ABCDE'].map((string,i)=>({string,score:.95,bbox:[100+i*60,100,120+i*60,180]}))}]);
 assert.equal(tokens.find(t=>t.key==='choices-header')?.choiceCount,5);
});
