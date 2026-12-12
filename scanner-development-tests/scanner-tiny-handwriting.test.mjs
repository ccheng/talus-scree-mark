import test from 'node:test';
import assert from 'node:assert/strict';
import {tinyHandCrop,tinyHandResult,readPageTinyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const template={items:[{id:'NR1',kind:'nr',slots:[Array.from('0123456789'),Array.from('0123456789.'),Array.from('0123456789.'),Array.from('0123456789')]}]};
const blank=new Uint8Array(1444).fill(250),digit=blank.slice();digit.fill(170,500,550);
const original=()=>({status:'read',items:[{kind:'nr',id:'NR1',rawText:'2.3 ',status:'single',review:false,points:1,handwritingObservation:{observations:[],tinyPapers:[[digit,digit],[digit,digit],[digit,digit],[blank,blank]]}}]});
test('blank ink check and contrast enhancement',()=>{
 assert(tinyHandCrop(blank).blankEvidence);assert(!tinyHandCrop(digit).blankEvidence);
 assert(tinyHandCrop(digit,true).crop.pixels[510]<120);assert.equal(tinyHandCrop(new Uint8Array(1)),null);
});
test('empty OCR is not a blank unless independently supported; letters rejected',()=>{
 assert.equal(tinyHandResult({status:'empty',score:0},false).label,null);
 assert.equal(tinyHandResult({status:'empty',score:0},true).label,'blank');
 assert.equal(tinyHandResult({status:'glyph',glyph:'O',score:.99},false).label,null);
 assert.equal(tinyHandResult({status:'glyph',glyph:'.',score:.95},false).label,'.');
});
test('four OCR variants use same geometry, no labels/keys or pixels survive, no grade changes',async()=>{
 const h=await readPageTinyHandwriting({readRaw:async crops=>{
  if(crops[0]?.sequence)return crops.map(()=>({status:'sequence',sequence:'1.2',score:.95}));
  assert.equal(crops.length,16);assert(crops.every(c=>Object.keys(c).sort().join(',')==='height,pixels,width'));
  return ['1','.','2',' '].flatMap(s=>Array.from({length:4},()=>s===' '?{status:'empty',score:0}:{status:'glyph',glyph:s,score:.95}));
 }},original());
 assert(!h.failed);assert(!JSON.stringify(h.observation).includes('tinyPapers'));
 const r=attachHandwritingShadow(h.observation,template),i=r.observation.items[0];
 assert.equal(i.rawText,'2.3 ');assert.equal(i.points,1);assert(!i.review);
 assert.equal(i.handwritingShadow.variants.tinyHandEnhancedConsensus.rawText,'1.2 ');
 assert.equal(r.summary.tinyEnhancedConsensusComplete,1);assert.equal(r.summary.tinyBlank,4);
 const d=createScannerDiagnostics('a3412f77');d.handwritingShadow(r.summary);
 assert.equal(JSON.parse(d.json()).handwritingShadow.tinyEnhancedConsensusComplete,1);assert(!d.json().includes('1.2 '));
});
test('worker rejection preserves bubble decision and strips crops',async()=>{
 const h=await readPageTinyHandwriting({readRaw:async()=>{throw Error('unavailable')}},original());
 assert(h.failed);assert(!JSON.stringify(h.observation).includes('tinyPapers'));assert.equal(h.observation.items[0].rawText,'2.3 ');
 const r=attachHandwritingShadow(h.observation,template);assert.equal(r.summary.tinyAvailable,0);assert(r.observation.items[0].handwritingShadow.variants.tinyHandRawA.review);
});
test('unavailable worker safely abstains',async()=>{
 const h=await readPageTinyHandwriting(null,original());assert(!h.failed);assert(!JSON.stringify(h.observation).includes('tinyPapers'));
 assert.equal(attachHandwritingShadow(h.observation,template).summary.tinyAvailable,0);
});
