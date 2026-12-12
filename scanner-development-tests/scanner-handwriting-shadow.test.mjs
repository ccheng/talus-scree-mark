import test from 'node:test';
import assert from 'node:assert/strict';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {handPolicy} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={items:[{id:'N',kind:'nr',slots:[Array.from('0123456789'),Array.from('0123456789.'),Array.from('0123456789.'),Array.from('0123456789')]}]};
const input=(word,extra={})=>({status:'read',items:[{id:'N',kind:'nr',status:'single',rawText:'1.2 ',review:false,points:1,handwritingObservation:word===null?null:{observations:Array.from(word,symbol=>({symbol,confidence:.99}))},...extra}]});
test('handwriting comparisons preserve bubble decisions even on disagreement or written-only response',()=>{
 for(const [word,extra,relation] of [['1.2 ',{},'agree'],['1.3 ',{},'disagree'],['1.2 ',{review:true,status:'ambiguous',rawText:null},'bubble-review'],['1.2 ',{status:'blank',rawText:'    '},'written-only'],['    ',{},'blank-writing'],[null,{},'unavailable']]){
  const o=input(word,extra),snap=JSON.stringify(o),r=attachHandwritingShadow(o,t),i=r.observation.items[0];
  assert.equal(JSON.stringify(o),snap);assert.equal(i.rawText,o.items[0].rawText);assert.equal(i.review,o.items[0].review);assert.equal(i.status,o.items[0].status);assert.equal(i.points,1);assert.equal(i.handwritingShadow.relation,relation);
 }
});
test('invalid positions, syntax, low confidence and unknown slots cannot produce a complete transcription',()=>{
 for(const word of ['.12 ','1. 2','01  ','1?2 ']){
  const r=attachHandwritingShadow(input(word),t);assert.equal(r.observation.items[0].handwritingShadow.review,true);
 }
 const o=input('1.2 ');o.items[0].handwritingObservation.observations[1].confidence=.90;
 assert.equal(attachHandwritingShadow(o,t).observation.items[0].handwritingShadow.review,true);
});
test('missing pose inference abstains, not a registration or recognition exception',()=>{
 const q={answer:'1234',review:false},item={groups:[]},e={hand:[[null,null],[null,null],[null,null],[null,null]]};
 const h=handPolicy(q,item,e);assert.equal(h.word,'????');assert.equal(h.conflict,false);assert.equal(h.rescue,false);
});
test('diagnostics export aggregate counts only',()=>{
 const d=createScannerDiagnostics('65e6e335');
 d.handwritingShadow({items:1,agree:1,rawText:'SECRET',id:'SECRET'});
 d.handwritingShadowFailure();const j=JSON.parse(d.json());assert.equal(j.handwritingShadow.items,1);assert.equal(j.handwritingShadow.agree,1);assert.equal(j.handwritingShadowFailures,1);assert(!d.json().includes('SECRET'));
});
