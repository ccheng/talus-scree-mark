import test from 'node:test';
import assert from 'node:assert/strict';
import {loadVerifiedHandwriting,browserAsset} from '../alberta-scanner-test/src/cp29/assets.js';
import {inkComponentInspection} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {qualifiedKeyRivalArbitration,freezeKeyMultimodal,auditKeyMultimodal,readPageTinyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
test('shared loader exposes weights and gate failure stages',async()=>{
 try{await loadVerifiedHandwriting(async()=>{throw Error('missing');});throw Error('accepted missing assets');}catch(e){assert.equal(e.modelStage,'weights');}
 // The genuine asset integrity/inference test is separate from this failure-path control.
});
test('ink inspection maps connected components and records area, peak and mass',()=>{
 const a=new Float32Array(1444).fill(.98),b=a.slice();a[100]=a[101]=.78;a[500]=.68;
 const p=inkComponentInspection(a,b);assert.equal(p.components.length,2);assert.equal(p.components[0].area,2);assert.equal(p.labels[100],p.labels[101]);assert(p.labels[500]!==p.labels[100]);assert(Math.abs(p.components[0].mass-.4)<.00001);assert.equal(p.components[0].refMass,0);
});
test('inspection rasters are removed before even the no-worker audit path',async()=>{
 const x={items:[{id:'NR1',handwritingObservation:{inkInspection:[[{sample:new Uint8Array(1444)}]],tinyPapers:[]}}]};
 const y=await readPageTinyHandwriting(null,x,()=>{});assert(!Object.hasOwn(y.observation.items[0].handwritingObservation,'inkInspection'));assert(!Object.hasOwn(y.observation.items[0].handwritingObservation,'tinyPapers'));
});
const word='123 ',slots=['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s)),t={id:'NR1',kind:'nr',slots},template={items:[t]};
const geom={authorization:'geometry-proposal-only',nr:{authorization:'geometry-proposal-only',diagnostics:{complete:1,numbered:1,structureSupported:1}}};
function fixture(){
 const lead=slots.map((g,j)=>({status:'single',choices:g.map(symbol=>({symbol,state:symbol===word[j]?'filled':'unfilled'}))}));
 const cross=JSON.parse(JSON.stringify(lead));cross[0].status='multiple';cross[0].choices[2].state='filled';
 const i={id:'NR1',kind:'nr',status:'ambiguous',review:true,provisionalText:word,nrKeyProposal:{proposed:true,unknown:0,primaryMultiple:false,controlMultiple:true,controlConflict:false},nrAudit:{grid:slots,recoveredMask:{slots:lead},cross:{status:'multiple',slots:cross}}};
 const sites=lead.flatMap((s,j)=>s.choices.map(c=>({j,...c,flagged:j===0&&c.symbol==='2',measurement:c.state==='filled'?'high-ink':j===0&&c.symbol==='2'?'low-ink':null})));
 const h={id:'NR1',handwritingShadow:{poseSlots:Array.from({length:4},()=>({poses:[]})),variants:Object.fromEntries(['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB'].map(n=>[n,{status:'single',review:false,rawText:word}]))}};
 return {i,sites,h};
}
test('arbitration only clears a localized low-ink rival with high-ink selected sites',()=>{
 const {i,sites}=fixture();assert(qualifiedKeyRivalArbitration(i,sites));
 const rival=sites.find(s=>s.flagged);rival.measurement='high-ink';assert(!qualifiedKeyRivalArbitration(i,sites));rival.measurement='low-ink';rival.state='unknown';assert(!qualifiedKeyRivalArbitration(i,sites));rival.state='unfilled';
 const selected=sites.find(s=>s.state==='filled');selected.measurement='uncertain';assert(!qualifiedKeyRivalArbitration(i,sites));selected.measurement='high-ink';
 i.nrAudit.legacy={status:'multiple'};assert(!qualifiedKeyRivalArbitration(i,sites));
});
test('arbitrated key remains a separate frozen shadow, rejects conflicting handwriting',()=>{
 const {i,sites,h}=fixture(),before=JSON.stringify(i),a=new Map([[i.id,qualifiedKeyRivalArbitration(i,sites)]]);
 assert.equal(freezeKeyMultimodal([i],[h],template,geom)[0].reason,'control-multiple');
 const f=freezeKeyMultimodal([i],[h],template,geom,a);assert.equal(f[0].reason,'rival-arbitrated');assert.equal(JSON.stringify(i),before);
 const v=auditKeyMultimodal(f,{NR1:'123'},template);assert.equal(v.exact,1);const d=createScannerDiagnostics('test');d.keyArbitrated(v);assert.equal(JSON.parse(d.json()).keyArbitrated.reasons['rival-arbitrated'],1);assert(!d.json().includes(word));
 h.handwritingShadow.variants.tinyHandRawA.rawText='124 ';assert.equal(freezeKeyMultimodal([i],[h],template,geom,a)[0].reason,'hand-conflict');
});
