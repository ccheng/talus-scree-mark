import test from 'node:test';
import assert from 'node:assert/strict';
import {measureRectHalo,rectangleResidualBlank,fitWritingGrid,haloRectangleEvidence} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {freezeKeyMultimodal,readPageTinyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const white=()=>new Float32Array(1444).fill(.98);
const halo=()=>Float32Array.from({length:1444},(_,i)=>.98-([.25,.16,.09,.04][Math.min(i%38,37-i%38,Math.floor(i/38),37-Math.floor(i/38))]??0));
test('long decaying edge halo removed without cropping, original unchanged and aperture mass monotone',()=>{
 const a=halo(),b=a.slice(),h=measureRectHalo(a);
 assert(h.removed>.03);assert(h.corrected.every(v=>v>.95));assert(a.every((v,i)=>v===b[i]));
 assert.equal(h.corrected.length,1444);assert(h.apertures[0].mass>h.apertures[1].mass);assert(h.apertures[1].mass>h.apertures[2].mass);assert(h.apertures[2].mass<.001);
 assert(rectangleResidualBlank(h.corrected,white()).blank);
});
test('near-edge dots and strokes survive halo subtraction; isolated marks never create a halo',()=>{
 for(const [x,y] of [[0,15],[2,32],[15,37],[36,22],[18,18]]){
  const a=halo();a[y*38+x]=.18;
  const h=measureRectHalo(a);assert(h.corrected[y*38+x]<.6);assert(!rectangleResidualBlank(h.corrected,white()).blank);
 }
 const b=white();b[14*38]=.3;const h=measureRectHalo(b);assert.equal(h.profiles[0].levels[0],0);assert(!rectangleResidualBlank(h.corrected,white()).blank);
 const c=halo();for(let x=0;x<9;x++)c[21*38+x]=.28;assert(!rectangleResidualBlank(measureRectHalo(c).corrected,white()).blank);
});
test('non-decaying edge band and unsupported narrow stroke are not subtracted',()=>{
 const a=white();for(let y=0;y<38;y++)for(let x=0;x<9;x++)a[y*38+x]=.78;
 const h=measureRectHalo(a);assert(h.profiles[0].levels.every(x=>x===0));assert(!rectangleResidualBlank(h.corrected,white()).blank);
 const b=white();for(let y=12;y<25;y++)b[y*38]=.72;assert.equal(measureRectHalo(b).profiles[0].levels[0],0);
});
test('halo evidence requires fitted student and reference geometry',()=>{
 assert.equal(haloRectangleEvidence(null,null,0,()=>1,()=>1),null);
 const g={qualified:true,cells:[[[0,0],[38,0],[38,38],[0,38]]]};
 const h=haloRectangleEvidence(g,g,0,()=>.98,()=>.98);assert(h.evidence.ink.blank);assert.equal(h.paper.length,1444);
});
const t={id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))},template={items:[t]},word='123 ';
const geom={authorization:'geometry-proposal-only',nr:{authorization:'geometry-proposal-only',diagnostics:{complete:1,numbered:1,structureSupported:1}}};
function fixture(){
 const lead=t.slots.map((g,j)=>({status:'single',choices:g.map(symbol=>({symbol,state:symbol===word[j]?'filled':'unfilled'}))}));
 const i={id:'NR1',kind:'nr',status:'ambiguous',review:true,provisionalText:word,nrKeyProposal:{proposed:true,unknown:0,primaryMultiple:false,controlMultiple:false,controlConflict:false},nrAudit:{grid:t.slots,recoveredMask:{slots:lead}}};
 const h={id:'NR1',handwritingShadow:{poseSlots:Array.from({length:4},()=>({poses:[]})),variants:Object.fromEntries(['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB'].map(n=>[n,{status:'single',review:false,rawText:word}]))}};
 return {i,h};
}
test('single-pose CNN conflict remains strict baseline veto, consensus policy still vetoes repeated strong disagreement',()=>{
 const {i,h}=fixture(),p=h.handwritingShadow.poseSlots[0];p.poses=[{label:'7',confidence:.99},{label:'1',confidence:.99}];
 assert.equal(freezeKeyMultimodal([i],[h],template,geom)[0].reason,'hand-conflict');
 assert.equal(freezeKeyMultimodal([i],[h],template,geom,null,'consensus')[0].reason,'corroborated');
 p.poses[1]={label:'7',confidence:.99};assert.equal(freezeKeyMultimodal([i],[h],template,geom,null,'consensus')[0].reason,'hand-conflict');
 p.poses[1]=null;h.handwritingShadow.variants.tinyHandRowA={status:'single',review:false,rawText:'723 '};
 assert.equal(freezeKeyMultimodal([i],[h],template,geom,null,'consensus')[0].reason,'hand-conflict');
});
test('corrected crop bytes stripped even with no OCR worker',async()=>{
 const x={items:[{id:'NR1',handwritingObservation:{haloPapers:[[new Uint8Array(1444)]],tinyPapers:[],inkInspection:[]}}]};
 const y=await readPageTinyHandwriting(null,x,()=>{});const h=y.observation.items[0].handwritingObservation;
 assert(!Object.hasOwn(h,'haloPapers'));assert(!Object.hasOwn(h,'tinyPapers'));assert(!Object.hasOwn(h,'inkInspection'));
});
test('halo blank and corrected OCR shadow preserve operational answer',()=>{
 const g={qualified:true,cells:[[[0,0],[38,0],[38,38],[0,38]]]},e=haloRectangleEvidence(g,g,0,()=>.98,()=>.98).evidence;
 const source={tinySlots:Array.from(word,c=>Array.from({length:4},()=>c===' '?null:{label:c,confidence:.99,status:'glyph'})),haloRectangle:[null,null,null,[e,e]],haloTiny:Array.from(word,c=>[0,1].map(()=>c===' '?{label:'blank',confidence:.99,status:'blank-evidence'}:{label:c,confidence:.99,status:'glyph'}))};
 const i={id:'NR1',kind:'nr',rawText:'124 ',status:'single',review:false,points:0,handwritingObservation:source};
 const r=attachHandwritingShadow({items:[i]},template);assert.equal(r.summary.haloBlank,1);assert.equal(r.observation.items[0].handwritingShadow.variants.handRectHalo.rawText,word);assert.equal(r.observation.items[0].handwritingShadow.variants.handHaloTiny.rawText,word);assert.equal(r.observation.items[0].rawText,'124 ');assert.equal(r.observation.items[0].points,0);
 source.haloRectangle[3][1]=null;assert.equal(attachHandwritingShadow({items:[i]},template).summary.haloBlank,0);
});
test('consensus key diagnostics do not expose private fields',()=>{
 const d=createScannerDiagnostics('test');d.keyConsensusCnn({candidates:2,exact:2,PRIVATE:'secret'});const a=JSON.parse(d.json());assert.equal(a.keyConsensusCnn.exact,2);assert(!d.json().includes('secret'));
});
