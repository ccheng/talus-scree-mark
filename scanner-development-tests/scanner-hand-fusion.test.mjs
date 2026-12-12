import test from 'node:test';
import assert from 'node:assert/strict';
import {handBlankSpatial,tinyHandRow,safeHandRowResult,auditKeyHandwriting,readPageTinyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {fuseHandSlot,attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={items:[{id:'NR1',kind:'nr',slots:[Array.from('0123456789'),Array.from('0123456789.'),Array.from('0123456789.'),Array.from('0123456789')]}]};
const white=new Uint8Array(1444).fill(250);
test('fusion needs corroboration and abstains on accepted conflicts',()=>{
 assert.equal(fuseHandSlot(null,['2',null,null,null],2).symbol,null);
 assert.equal(fuseHandSlot(null,['2','2',null,null],2).symbol,'2');
 assert.equal(fuseHandSlot('2',['2',null,null,null],2).symbol,'2');
 assert.equal(fuseHandSlot('2',['3','3',null,null],2).conflict,true);
 assert.equal(fuseHandSlot(null,['2','2','3',null],2).symbol,null);
});
test('spatial blank permits sparse noise, rejects connected faint pencil and strong dot',()=>{
 const noise=white.slice();noise[42]=235;noise[500]=234;noise[800]=235;
 assert(handBlankSpatial(noise));
 const faint=white.slice();faint[100]=235;faint[101]=235;assert(!handBlankSpatial(faint));
 const dot=white.slice();dot[100]=210;assert(!handBlankSpatial(dot));
 assert(!handBlankSpatial(new Uint8Array(1444).fill(150)));
});
test('row montage preserves four positions, bounds output and rejects unsupported text',()=>{
 const row=tinyHandRow([white,white,white,white]);assert.equal(row.width,164);assert.equal(row.pixels.length,164*38);assert(row.sequence);
 assert.equal(tinyHandRow([white,null,white,white]),null);
 assert.equal(safeHandRowResult({status:'sequence',sequence:'1.2',score:.9}).sequence,'1.2');
 assert.equal(safeHandRowResult({status:'sequence',sequence:'SECRET',score:.99}).sequence,null);
});
test('fusion and row do not change grade, placement requires blank evidence; aggregate key comparison safe',()=>{
 const symbols=['1','.','2',' '],tinySlots=symbols.map(s=>Array.from({length:4},()=>s===' '?{label:null,status:'empty-uncertain',confidence:0}:{label:s,status:'glyph',confidence:.95}));
 const o={items:[{id:'NR1',kind:'nr',status:'single',rawText:'2.3 ',points:1,review:false,handwritingObservation:{tinySlots,spatialBlank:[[false,false],[false,false],[false,false],[true,true]],tinyRows:[{sequence:'1.2',confidence:.99},{sequence:'1.2',confidence:.99}]}}]};
 const r=attachHandwritingShadow(o,t),i=r.observation.items[0];
 assert.equal(i.rawText,'2.3 ');assert.equal(i.points,1);assert.equal(i.review,false);
 assert.equal(i.handwritingShadow.variants.handFusionTwo.status,'ambiguous');
 assert.equal(i.handwritingShadow.variants.handFusionSpatial.rawText,'1.2 ');
 assert.equal(i.handwritingShadow.variants.tinyHandRowA.rawText,'1.2 ');
 o.items[0].handwritingObservation.spatialBlank[3]=[true,false];
 assert.equal(attachHandwritingShadow(o,t).observation.items[0].handwritingShadow.variants.tinyHandRowA.status,'ambiguous');
 const d=createScannerDiagnostics('test');d.keyHandwriting(auditKeyHandwriting([i],{NR1:'1.2 '}));assert.equal(JSON.parse(d.json()).keyHandwriting.tinyHandRowA.exact,1);assert(!d.json().includes('1.2 '));
});
