import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverGuidedKeyMC,fitGuidedKeyPose} from '../alberta-scanner-test/src/scanner-key-guided.js';
const page={width:400,height:300};
const map=p=>({...p,x:p.x*1.08+.012*p.y+7,y:p.y*1.06-3,radius:p.radius*Math.sqrt(1.08*1.06),observed:true});
function fixture(){
 const items=Array.from({length:8},(_,i)=>({id:'MC'+(i+1),kind:'mc',choices:Array.from({length:4},(_,j)=>({x:40+j*13,y:35+i*16,radius:3,symbol:'ABCD'[j]}))}));
 const rows=items.map((i,j)=>({number:j+1,points:i.choices.map(map)}));
 const rings=rows.flatMap(r=>r.points);
 const extra={number:4,points:rows[3].points.map(p=>({...p,y:p.y+70}))};
 rows.push(extra);
 const nrItem={id:'NR1',kind:'nr',slots:Array.from({length:4},(_,j)=>({choices:Array.from({length:10},(_,k)=>({x:220+j*12,y:30+k*12,radius:3,symbol:String(k)}))}))};
 const nr={status:'review',blocks:[{items:[{...nrItem,slots:nrItem.slots.map(s=>({choices:s.choices.map(p=>({...map(p),provenance:'measured'}))}))}]}]};
 return {profile:{components:[{id:'MC',kind:'mc',items},{id:'NR',kind:'nr',items:[nrItem]}]},rows,rings,nr,page};
}
test('global affine resolves duplicate proposal and independently validates NR',()=>{const f=fixture(),r=recoverGuidedKeyMC(f);assert.equal(r.status,'review');assert.equal(r.stats.duplicateRowsResolved,1);assert.equal(r.stats.measured,32);assert.equal(r.stats.nrCompatible,true);assert.ok(r.blocks[0].items.every(i=>i.choices.every(c=>c.provenance==='measured')));});
test('independently displaced NR is measured as not compatible with global MC fit',()=>{const f=fixture();for(const s of f.nr.blocks[0].items[0].slots)for(const p of s.choices)p.y+=10;const r=recoverGuidedKeyMC(f);assert.equal(r.status,'review');assert.equal(r.stats.nrCompatible,false);});
test('missing ring is not silently synthesized; targeted measurement may recover it',()=>{const f=fixture(),removed=f.rings.pop();assert.equal(recoverGuidedKeyMC(f).reason,'key-guided-unobserved-ring');const r=recoverGuidedKeyMC({...f,searchRing:p=>Math.hypot(p.x-removed.x,p.y-removed.y)<1?removed:null});assert.equal(r.status,'review');assert.equal(r.stats.localMeasured,1);});
test('ambiguous near ring rejects',()=>{const f=fixture();f.rings.push({...f.rings[0],x:f.rings[0].x+.9});assert.equal(recoverGuidedKeyMC(f).reason,'key-guided-ambiguous-ring');});
test('missing interior number may be bracketed but not a missing terminal number',()=>{const f=fixture();f.rows=f.rows.filter(r=>r.number!==3);assert.equal(recoverGuidedKeyMC(f).status,'review');f.rows=f.rows.filter(r=>r.number!==8);assert.equal(recoverGuidedKeyMC(f).reason,'key-guided-numbering-incomplete');});
test('high-confidence contradictory printed number blocks mapping',()=>{const f=fixture(),p=f.rings[0];f.readers=[{name:'Tiny OCR',status:'ok',tokens:[{key:'number:9',confidence:99,bounds:{x:p.x-14,y:p.y-2,width:4,height:4}}]}];assert.equal(recoverGuidedKeyMC(f).reason,'key-guided-identity-conflict');});
test('each NR grid requires its own independent observed coverage',()=>{const f=fixture();for(const p of f.nr.blocks[0].items[0].slots[0].choices)p.provenance='fitted';assert.equal(fitGuidedKeyPose(f.profile,f.rows,f.nr).stats.nrCompatible,false);});
