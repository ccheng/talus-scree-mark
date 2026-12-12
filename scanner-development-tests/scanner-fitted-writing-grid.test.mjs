import test from 'node:test';
import assert from 'node:assert/strict';
import {fitWritingGrid,sampleFittedCell,fittedRectangleEvidence} from '../alberta-scanner-test/src/cp29/symbolic.js';
import {keyRivalDecision,keyControlStrong} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const boxes=Array.from({length:4},(_,j)=>({x:20+30*j,y:20,width:30,height:32})),zero=()=>({dx:0,dy:0});
const image=(dx,dy,mark=null,missing=false,partial=false)=>(x,y)=>{
 let lines=Array.from({length:5},(_,j)=>20+30*j+dx);if(missing)lines.splice(2,1);
 const horizontal=x>=20+dx&&x<=140+dx&&(!partial||x<110+dx);
 let dist=Math.min(...lines.map(p=>y>=20+dy&&y<=52+dy?Math.abs(x-p):999),...(horizontal?[Math.abs(y-20-dy),Math.abs(y-52-dy)]:[999]));
 let v=.98-.68*Math.max(0,1-dist/1.5);if(mark)v=Math.min(v,mark(x,y));return v;
};
test('shared-edge grid fits displaced rectangular boundaries, samples all four clean interiors',()=>{
 const a=image(3,-2),b=image(0,0),g=fitWritingGrid(boxes,1,zero,a),h=fitWritingGrid(boxes,1,zero,b);
 assert(g.qualified&&h.qualified);assert(g.maxShift>2);assert.equal(g.cells.length,4);
 for(let j=0;j<4;j++){const f=fittedRectangleEvidence(g,h,j,a,b);assert(f.qualified&&f.ink.blank);assert(sampleFittedCell(g,j,a).every(x=>x>.95));}
 assert(g.cells[0][1][0]<g.cells[1][0][0]);
});
test('fitted geometry rejects missing shared edge and missing horizontal segment',()=>{
 assert(!fitWritingGrid(boxes,1,zero,image(0,0,null,true)).qualified);
 assert(!fitWritingGrid(boxes,1,zero,image(0,0,null,false,true)).qualified);
 const bad=boxes.map(b=>({...b}));bad[2].x+=8;assert(!fitWritingGrid(bad,1,zero,image(0,0)).qualified);
});
test('fitted interior preserves near-edge dots, strokes and explicit missing reference veto',()=>{
 const b=image(0,0),h=fitWritingGrid(boxes,1,zero,b);
 for(const mark of [(x,y)=>Math.hypot(x-26,y-46)<1.1?.2:1,(x,y)=>x>=26&&x<=28&&y>=25&&y<=44?.3:1]){
  const a=image(3,-2,mark),g=fitWritingGrid(boxes,1,zero,a);assert(g.qualified);
  assert(!fittedRectangleEvidence(g,h,0,a,b).ink.blank);
  assert(!fittedRectangleEvidence(g,null,0,a,b).qualified);
 }
});
test('fitted reader requires two qualified poses and preserves all existing grades',()=>{
 const a=image(3,-2),b=image(0,0),g=fitWritingGrid(boxes,1,zero,a),h=fitWritingGrid(boxes,1,zero,b),ev=fittedRectangleEvidence(g,h,3,a,b);
 const t={id:'NR1',kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))};
 const source={tinySlots:Array.from('123 ',c=>Array.from({length:4},()=>c===' '?null:{label:c,confidence:.99,status:'glyph'})),fittedRectangle:[null,null,null,[ev,ev]]};
 const i={id:'NR1',kind:'nr',rawText:'124 ',status:'single',review:false,points:0,handwritingObservation:source};
 const r=attachHandwritingShadow({items:[i]},{items:[t]});assert.equal(r.observation.items[0].handwritingShadow.variants.handRectFitted.rawText,'123 ');assert.equal(r.observation.items[0].rawText,'124 ');assert.equal(r.observation.items[0].points,0);assert.equal(r.summary.fittedBlank,1);
 source.fittedRectangle[3][1]=null;assert(attachHandwritingShadow({items:[i]},{items:[t]}).observation.items[0].handwritingShadow.variants.handRectFitted.review);
});
test('margin signal can localize a multiple mark even when probability state is uncertain',()=>{
 const word='123 ',slots=['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s));
 const lead=slots.map((g,j)=>({status:'single',choices:g.map(symbol=>({symbol,state:symbol===word[j]?'filled':'unfilled'}))}));
 const cross=JSON.parse(JSON.stringify(lead));cross[0].status='multiple';cross[0].choices[2].state='uncertain';cross[0].choices[2].signal=.265;
 const i={id:'NR1',provisionalText:word,nrKeyProposal:{primaryMultiple:false,controlMultiple:true,controlConflict:false},nrAudit:{recoveredMask:{slots:lead},cross:{status:'multiple',slots:cross}}};
 const sites=lead.flatMap((s,j)=>s.choices.map(c=>({j,...c,flagged:j===0&&c.symbol==='2',measurement:c.state==='filled'?'high-ink':j===0&&c.symbol==='2'?'low-ink':null})));
 assert(keyControlStrong(cross[0].choices[2]));assert.equal(keyRivalDecision(i,sites),'accepted');
 const rival=sites.find(s=>s.flagged);rival.state='unknown';assert.equal(keyRivalDecision(i,sites),'rival-leading-state');rival.state='unfilled';rival.measurement='high-ink';assert.equal(keyRivalDecision(i,sites),'rival-ink');
 cross[0].choices[2].signal=.264;assert.equal(keyRivalDecision(i,sites),'unlocalized-multiple');
});
test('new diagnostics expose only bounded numeric reason counts and worker state',()=>{
 const d=createScannerDiagnostics('test');d.keyRivals({arbitrationReasons:{'rival-leading-state':1,PRIVATE:9}});d.keyCnnTrace({workerLoaded:1,attempted:16,PRIVATE:9});
 const a=JSON.parse(d.json());assert.equal(a.keyRivals.arbitrationReasons['rival-leading-state'],1);assert.equal(a.keyCnnTrace.workerLoaded,1);assert(!d.json().includes('PRIVATE'));
});
