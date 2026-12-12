import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangleInk} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {combineHandRows,multimodalWeak,attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {auditKeyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={id:'NR1',kind:'nr',slots:[Array.from('0123456789'),Array.from('0123456789.'),Array.from('0123456789.'),Array.from('0123456789')]};
const white=()=>new Float32Array(1444).fill(.98);
const r=()=>({status:'single',review:false,rawText:'1.2 '});
const slot=s=>({symbol:s,conflict:false});
test('rectangle photometry forbids expansion, qualifies clean blank, measures ink and rejects faint stroke or isolated dot',()=>{
 const b=white(),s=white();assert(rectangleInk(s,b,.9).blank);assert(rectangleInk(s,b,.8).blank);
 assert.equal(rectangleInk(s,b,1.01),null);assert.equal(rectangleInk(s,b,1),null);
 s[100]=.82;s[101]=.82;assert(!rectangleInk(s,b,.9).blank);assert(rectangleInk(s,b,.9).residualInk>0);
 s[101]=.98;s[100]=.6;assert(!rectangleInk(s,b,.8).blank);
 b[100]=.6;assert(!rectangleInk(s,b,.9).qualified);assert(!rectangleInk(s,b,.9).blank);
});
test('rectangle photometry compensates illumination but rejects contaminated reference',()=>{
 const a=white(),b=white().fill(.85);assert(rectangleInk(a,b,.9).blank);
 b.fill(.3,0,100);assert(!rectangleInk(a,b,.9).qualified);
});
test('row fusion requires row support, respects all slot and row conflicts',()=>{
 const slots=['1','.',null,' '].map(slot);
 assert.equal(combineHandRows(slots,[r(),r()],2,t).rawText,'1.2 ');
 assert(combineHandRows(slots,[r()],2,t).review);
 assert.equal(combineHandRows(slots,[r()],1,t).rawText,'1.2 ');
 assert(combineHandRows(slots,[r(),{...r(),rawText:'1.3 '}],2,t).review);
 assert(combineHandRows([slot('9'),...slots.slice(1)],[r(),r()],2,t).review);
});
test('multimodal narrow shadow requires qualified weak bubble and three matching slots; never overrides conflict',()=>{
 const i={nrStudentAudit:{v27Integrated:{review:true},v28WeakCorroboration:r()},v27Integration:{reason:'insufficient-corroboration'}};
 const slots=['1','.',null,' '].map(slot);assert.equal(multimodalWeak(i,t,r(),slots).rawText,'1.2 ');
 assert.equal(multimodalWeak(i,t,r(),[slot(null),...slots.slice(1)]),null);
 assert.equal(multimodalWeak(i,t,{...r(),rawText:'1.3 '},slots),null);
 assert.equal(multimodalWeak({...i,recognitionTrace:{multiple:true}},t,r(),slots),null);
 assert.equal(multimodalWeak({...i,v27Integration:{reason:'reader-disagreement'}},t,r(),slots),null);
});
test('key diagnostics disclose only aggregate categories, not key answers',()=>{
 const i={id:'NR1',handwritingShadow:{poseSlots:Array.from('1.2 ',label=>({poses:[{label:label===' '?'blank':label,confidence:.99}],tiny:[]})),variants:{handwritingPoseA:r()}}};
 const a=auditKeyHandwriting([i],{NR1:'1.2 '});assert.equal(a.slots.cnnA.digitExact,2);assert.equal(a.slots.cnnA.dotExact,1);assert.equal(a.slots.cnnA.blankExact,1);
 const d=createScannerDiagnostics('test');d.keyHandwriting(a);d.keyHandwritingSlots(a.slots);assert(!d.json().includes('1.2 '));assert.equal(JSON.parse(d.json()).keyHandwritingSlots.cnnA.dotExact,1);
});
