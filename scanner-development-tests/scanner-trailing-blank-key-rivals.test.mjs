import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangleResidualBlank} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {residualBlankDecision,trailingRowCandidate,attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {compareRivalInk,keyRivalPattern,inspectKeyRivals} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const t={id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))},template={items:[t]};
const white=()=>new Float32Array(1444).fill(.98),blank=()=>rectangleResidualBlank(white(),white());
test('uniform blank policy accepts clean paper and matched faint residue, not unexplained strokes',()=>{
 const a=white(),b=white();assert(blank().blank);
 a[500]=a[501]=b[500]=b[501]=.91;
 const p=rectangleResidualBlank(a,b);assert(p.blank);assert.equal(p.referenceNoise,1);
 assert(!rectangleResidualBlank(a,white()).blank);
 a[501]=.78;assert(!rectangleResidualBlank(a,b).blank);
});
test('near-edge compact dots, digit strokes and erasures veto blank even in matched reference',()=>{
 for(const [x,y] of [[0,1],[37,36],[18,37],[1,18],[20,20]]){
  const a=white(),b=white();a[y*38+x]=.72;b[y*38+x]=.72;
  assert(!rectangleResidualBlank(a,b).blank);
 }
 const a=white(),b=white();for(let y=6;y<25;y++)a[y*38+1]=.80;
 assert(!rectangleResidualBlank(a,b).blank);
 const e=white();for(let x=10;x<15;x++)e[20*38+x]=.90;assert(!rectangleResidualBlank(e,b).blank);
});
test('reference-supported thin border is tolerated, connected inward writing is not',()=>{
 const a=white(),b=white();for(let y=5;y<32;y++){a[y*38]=.84;b[y*38+1]=.84;}
 assert(rectangleResidualBlank(a,b).blank);
 a[20*38+1]=a[20*38+2]=.84;assert(!rectangleResidualBlank(a,b).blank);
});
test('same physical blank rule across every column and no missing witnesses or OCR contradictions',()=>{
 const p=[blank(),blank()];
 for(let j=0;j<4;j++)assert(residualBlankDecision(p,[],[]).blank);
 assert(!residualBlankDecision([blank(),null],[],[]).blank);
 assert(!residualBlankDecision(p,[{label:'.',confidence:.5}],[]).blank);
 assert(!residualBlankDecision(p,[],[{status:'glyph',confidence:.5,label:'7'}]).blank);
});
test('all four valid lengths including decimals require physically supported trailing blanks',()=>{
 for(const word of ['7','42','123','1234','2.5','1.25']){
  const p=Array.from({length:4},(_,j)=>j>=word.length),row={sequence:word,confidence:.99};
  assert.equal(trailingRowCandidate(row,p,t).rawText,word.padEnd(4,' '));
  if(word.length<4){p[3]=false;assert(trailingRowCandidate(row,p,t).review);}
 }
 assert(trailingRowCandidate({sequence:'123',confidence:.99},[false,true,false,true],t).review);
 assert(trailingRowCandidate({sequence:'12.',confidence:.99},[false,false,false,true],t).review);
 assert(trailingRowCandidate({sequence:'01',confidence:.99},[false,false,true,true],t).review);
});
test('physical blank fusion never changes operational answer and rejects internal blanks',()=>{
 const raw='7   ',tinySlots=Array.from(raw,c=>Array.from({length:4},()=>c===' '?null:{label:c,status:'glyph',confidence:.99}));
 const source={tinySlots,residualRectangle:[null,[blank(),blank()],[blank(),blank()],[blank(),blank()]],tinyRows:[{sequence:'7',confidence:.99},{sequence:'7',confidence:.99}]};
 const i={id:'NR1',kind:'nr',status:'single',rawText:'8   ',review:false,points:0,handwritingObservation:source};
 const r=attachHandwritingShadow({items:[i]},template);
 assert.equal(r.observation.items[0].handwritingShadow.variants.handRowTrailingFusion.rawText,raw);
 assert.equal(r.observation.items[0].rawText,'8   ');assert.equal(r.observation.items[0].points,0);
 source.residualRectangle[2]=null;assert(attachHandwritingShadow({items:[i]},template).observation.items[0].handwritingShadow.variants.handRowTrailingFusion.review);
});
const pattern=v=>Array.from({length:5},()=>Array(113).fill(v));
test('rival photometry uses same-symbol peers and multiple poses, abstains when witnesses fail',()=>{
 assert.equal(compareRivalInk(pattern(.05),[pattern(.04),pattern(.05)]).status,'low-ink');
 assert.equal(compareRivalInk(pattern(.70),[pattern(.04),pattern(.05)]).status,'high-ink');
 const unstable=pattern(.05);unstable[2].fill(.7);assert.equal(compareRivalInk(unstable,[pattern(.04),pattern(.05)]).status,'uncertain');
 assert.equal(compareRivalInk(pattern(.05),[pattern(.04)]).status,'insufficient');
 assert.equal(compareRivalInk(pattern(.05),[pattern(.04),pattern(.70)]).status,'insufficient');
 assert.equal(compareRivalInk(null,[]).status,'unavailable');
});
test('raw bubble sampling distinguishes a printed ring from a solid deposit; invalid geometry abstains',()=>{
 const c={x:50,y:50,radius:10},project=(_,x,y)=>({x,y});
 const pixel=(fill)=>(_,x,y)=>{const d=Math.hypot(x-50,y-50)/10;return (d>=.84&&d<=1.08)||fill&&d<=.75?20:250;};
 const p=keyRivalPattern({},null,c,project,pixel(false)),filled=keyRivalPattern({},null,c,project,pixel(true));
 assert.equal(p[0].length,113);assert.equal(compareRivalInk(p,[p,p]).status,'low-ink');
 assert.equal(compareRivalInk(filled,[p,p]).status,'high-ink');
 assert.equal(keyRivalPattern({},null,{...c,radius:0},project,pixel(false)),null);
});
test('key rival and CNN exports whitelist numeric aggregates only',()=>{
 const d=createScannerDiagnostics('test');d.keyRivals({sites:1,lowInk:1,answer:'PRIVATE'});d.keyCnnTrace({modelLoaded:1,attempted:16,accepted:0,otherTop:16,answer:'PRIVATE'});
 const r=JSON.parse(d.json());assert.equal(r.keyRivals.lowInk,1);assert.equal(r.keyCnnTrace.otherTop,16);assert(!d.json().includes('PRIVATE'));
});
