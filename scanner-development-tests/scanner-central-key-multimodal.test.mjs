import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangleCentralInk} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {centralBlankDecision,attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {freezeKeyMultimodal,auditKeyMultimodal} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))},template={items:[t]};
const white=()=>new Float32Array(1444).fill(.98),blank=()=>rectangleCentralInk(white(),white());
test('central ink separates preliminary from guarded classification and rejects near-edge dots',()=>{
 const a=white(),b=white();assert(blank().blank);
 a[30*38]=.65;const q=rectangleCentralInk(a,b);assert(q.preliminary);assert(!q.blank);assert.equal(q.suspicious,1);
 a[30*38]=.98;a[20*38+20]=.6;assert(!rectangleCentralInk(a,b).preliminary);
});
test('peripheral shifted matching line is not handwriting; attached stroke or unsupported line vetoes',()=>{
 const a=white(),b=white();for(let y=5;y<32;y++){a[y*38]=.84;b[y*38+1]=.84;}
 const q=rectangleCentralInk(a,b);assert(q.blank);assert.equal(q.matchedPrint,1);
 assert(!rectangleCentralInk(a,white()).blank);
 a[20*38+1]=.84;a[20*38+2]=.84;assert(!rectangleCentralInk(a,b).blank);
});
test('central blank needs two observations, OCR vetoes, and affirmative decimal blank witness',()=>{
 const p=[blank(),blank()];
 assert(centralBlankDecision(p,[],[],false).blank);
 assert(!centralBlankDecision(p,[],[],true).blank);
 assert(centralBlankDecision(p,[{label:'blank',confidence:.95},{label:'blank',confidence:.95}],[],true).blank);
 assert(!centralBlankDecision(p,[],[{status:'glyph',label:'.',confidence:.65}],false).blank);
 assert(!centralBlankDecision(p,[{label:'7',confidence:.85}],[],false).blank);
 assert(!centralBlankDecision([blank(),null],[],[],false).blank);
 assert(!centralBlankDecision(p,[],[{status:'blank-evidence'},{status:'empty-uncertain'}],true).blank);
});
test('central evidence cannot change operational response and needs verified decimal blanks',()=>{
 const tinySlots=Array.from('123 ',c=>Array.from({length:4},()=>c===' '?null:{label:c,status:'glyph',confidence:.99}));
 const i={id:'NR1',kind:'nr',status:'single',rawText:'124 ',review:false,points:0,handwritingObservation:{tinySlots,centralRectangle:[null,null,null,[blank(),blank()]]}};
 const r=attachHandwritingShadow({items:[i]},template);
 assert.equal(r.observation.items[0].handwritingShadow.variants.handRectCentral.rawText,'123 ');
 assert.equal(r.observation.items[0].rawText,'124 ');assert.equal(r.observation.items[0].points,0);
 assert.equal(r.summary.centralBlank,1);
});
const geometry={authorization:'geometry-proposal-only',nr:{authorization:'geometry-proposal-only',diagnostics:{complete:1,numbered:1,structureSupported:1}}};
const word='123 ',make=()=>{
 const slots=t.slots.map((g,j)=>({status:'single',choices:g.map(symbol=>({symbol,state:symbol===word[j]?'filled':'unfilled'}))}));
 slots[0].choices[0].state='unknown';
 const i={id:'NR1',kind:'nr',status:'ambiguous',review:true,provisionalText:word,nrKeyProposal:{proposed:true,unknown:1,primaryMultiple:false,controlMultiple:false,controlConflict:false},nrAudit:{grid:t.slots,recoveredMask:{slots}}};
 const h={id:'NR1',handwritingShadow:{poseSlots:Array.from({length:4},()=>({poses:[]})),variants:Object.fromEntries(['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB'].map(n=>[n,{status:'single',review:false,rawText:word}]))}};
 return [i,h];
};
test('key shadow freezes proposal with all four agreeing reads; unknown negatives remain counted',()=>{
 const [i,h]=make(),before=JSON.stringify(i),f=freezeKeyMultimodal([i],[h],template,geometry);
 assert.equal(f[0].reason,'corroborated');assert.equal(f[0].unknown,1);assert.equal(f[0].rawText,word);assert.equal(JSON.stringify(i),before);
 i.provisionalText='124 ';const r=auditKeyMultimodal(f,{NR1:'123'},template);assert.equal(r.exact,1);assert.equal(r.candidates,1);assert.equal(r.fullyObserved,0);
 const d=createScannerDiagnostics('test');d.keyMultimodal(r);assert(!d.json().includes(word));assert.equal(JSON.parse(d.json()).keyMultimodal.exact,1);
});
test('key shadow refuses primary or control multiple, conflicting hand, missing or excessive negative evidence',()=>{
 const run=(fn)=>{const [i,h]=make();fn(i,h);return freezeKeyMultimodal([i],[h],template,geometry)[0].reason;};
 assert.equal(run(i=>i.nrKeyProposal.primaryMultiple=true),'primary-multiple');
 assert.equal(run(i=>i.nrKeyProposal.controlMultiple=true),'control-multiple');
 assert.equal(run(i=>i.nrKeyProposal.controlConflict=true),'control-conflict');
 assert.equal(run((i,h)=>h.handwritingShadow.variants.tinyHandRawA.rawText='124 '),'hand-conflict');
 assert.equal(run((i,h)=>delete h.handwritingShadow.variants.tinyHandRawA),'hand-unresolved');
 assert.equal(run(i=>i.nrAudit.recoveredMask.slots[0].choices[2].state='filled'),'primary-multiple');
 assert.equal(run(i=>i.nrAudit.recoveredMask.slots[0].choices[0].state='uncertain'),'missing-bubble-evidence');
 assert.equal(run(i=>{i.nrAudit.recoveredMask.slots[0].choices[2].state='unknown';i.nrAudit.recoveredMask.slots[0].choices[3].state='unknown';}),'unknown-excess');
 assert.equal(run(i=>i.nrAudit.recoveredMask.slots[0].choices.pop()),'missing-bubble-evidence');
 assert.equal(run(i=>i.geometryInferred=true),'geometry');
});
test('key shadow does not reinterpret a conflicting partial CNN prediction or invalid geometry',()=>{
 const [i,h]=make();h.handwritingShadow.poseSlots[2].poses=[{label:'9',confidence:.99}];
 assert.equal(freezeKeyMultimodal([i],[h],template,geometry)[0].reason,'hand-conflict');
 assert.equal(freezeKeyMultimodal([i],[h],template,{...geometry,authorization:'other'})[0].reason,'geometry');
});
