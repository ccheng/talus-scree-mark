import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangleWeightedInk,rectangleInk} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {auditKeyHandwriting,keyHandwritingComparison} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {normalizeAnswer} from '../alberta-scanner-test/src/grading.js';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))};
const white=()=>new Float32Array(1444).fill(.98);
test('key comparison restores physical blank columns and separates numerical equivalence',()=>{
 assert.equal(keyHandwritingComparison('123 ','123',t,normalizeAnswer),'exact');
 assert.equal(keyHandwritingComparison('1.20','1.2',t,normalizeAnswer),'equivalentOnly');
 assert.equal(keyHandwritingComparison('1234','123',t,normalizeAnswer),'incorrect');
 assert.equal(keyHandwritingComparison('01  ','1',t,normalizeAnswer),'review');
 assert.equal(keyHandwritingComparison('1.2 ','1.2 ',t,normalizeAnswer),'exact');
});
test('all four key slots are evaluated even when teacher enters a shorter value; privacy preserved',()=>{
 const variant={status:'single',review:false,rawText:'123 '};
 const i={id:'NR1',handwritingShadow:{poseSlots:Array.from('123 ',c=>({poses:[{label:c===' '?'blank':c,confidence:.99}],tiny:[]})),variants:{handwritingPoseA:variant}}};
 const a=auditKeyHandwriting([i],{NR1:'123'},{items:[t]},normalizeAnswer);
 assert.equal(a.handwritingPoseA.exact,1);assert.equal(a.handwritingPoseA.numericExact,1);assert.equal(a.slots.cnnA.digitExact,3);assert.equal(a.slots.cnnA.blankExact,1);
 i.handwritingShadow.variants.handwritingPoseA.rawText='1.20';
 const b=auditKeyHandwriting([i],{NR1:'1.2'},{items:[t]},normalizeAnswer);assert.equal(b.handwritingPoseA.equivalentOnly,1);assert.equal(b.handwritingPoseA.numericExact,1);assert.equal(b.handwritingPoseA.incorrect,0);
 const d=createScannerDiagnostics('test');d.keyHandwriting(b);d.keyHandwritingSlots(b.slots);assert(!d.json().includes('1.20'));assert.equal(JSON.parse(d.json()).keyHandwriting.handwritingPoseA.equivalentOnly,1);
});
test('weighted rectangle separates core and periphery; a genuine dark edge dot vetoes blank',()=>{
 const a=white(),b=white();assert(rectangleWeightedInk(a,b).blank);a[38*30+1]=.60;
 const r=rectangleWeightedInk(a,b);assert(r.centralClear);assert(!r.edgeClear);assert(!r.blank);
 a[38*30+1]=.98;a[20*38+20]=.60;assert(!rectangleWeightedInk(a,b).centralClear);
});
test('matched pale printed trace can be discounted, unmatched or extra deposit cannot',()=>{
 const a=white(),b=white();for(let y=5;y<32;y++){a[y*38]=.86;b[y*38]=.86;}
 const r=rectangleWeightedInk(a,b);assert(r.printSupported);assert(r.blank);
 assert(!rectangleWeightedInk(a,white()).blank);
 a[20*38]=.64;assert(!rectangleWeightedInk(a,b).blank);
});
test('peripheral faint connected strokes veto, sparse light noise is tolerated',()=>{
 const a=white(),b=white();a[9*38]=.88;a[10*38]=.88;assert(!rectangleWeightedInk(a,b).blank);
 a[10*38]=.98;assert(rectangleWeightedInk(a,b).blank);
 b.fill(.2,200,400);assert(!rectangleWeightedInk(a,b).qualified);
});
test('weighted evidence requires both local poses and the inner aperture; no grade mutation',()=>{
 const blank=rectangleWeightedInk(white(),white()),r80=rectangleInk(white(),white(),.8),r90=rectangleInk(white(),white(),.9);
 const tinySlots=Array.from('123 ',c=>Array.from({length:4},()=>c===' '?null:{label:c,confidence:.99,status:'glyph'}));
 const source={tinySlots,rectangle:[null,null,null,[[r80,r90],[r80,r90]]],weightedRectangle:[null,null,null,[blank,blank]],tinyRows:[]};
 const o={items:[{id:'NR1',kind:'nr',status:'single',rawText:'124 ',review:false,points:0,handwritingObservation:source}]};
 const a=attachHandwritingShadow(o,{items:[t]});assert.equal(a.observation.items[0].handwritingShadow.variants.handRectWeighted.rawText,'123 ');assert.equal(a.observation.items[0].rawText,'124 ');assert.equal(a.observation.items[0].points,0);
 source.weightedRectangle[3][1]=null;assert(attachHandwritingShadow(o,{items:[t]}).observation.items[0].handwritingShadow.variants.handRectWeighted.review);
 source.weightedRectangle[3][1]=blank;source.rectangle[3][0][0]=null;assert(attachHandwritingShadow(o,{items:[t]}).observation.items[0].handwritingShadow.variants.handRectWeighted.review);
});
