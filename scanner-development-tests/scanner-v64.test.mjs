import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFrame,compareWriting,agreement} from '../alberta-scanner-test/src/scanner-handwriting-v64.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {provisional,makeTemplate} from '../alberta-scanner-test/src/scanner-collective-batch.js';

function box(mark=()=>false){
 const width=38,height=72;
 const pixels=Uint8Array.from({length:width*height},(_,i)=>{
  const x=i%width,y=Math.floor(i/width);
  return x===1||x===36||y===1||y===70||mark(x,y)?20:250;
 });
 return {pixels,width,height};
}
test('Frame removal retains interior decimal and does not stretch it',()=>{
 const empty=normalizeFrame(box());
 assert.equal(empty.kind,'blank');assert.equal(empty.frameLines,4);
 const dot=normalizeFrame(box((x,y)=>x>=17&&x<=20&&y>=51&&y<=54));
 assert.equal(dot.kind,'small');assert.ok(dot.paper.some(v=>v<120));
 assert.ok(dot.paper.filter(v=>v<120).length<=9);
 const faint=box();faint.pixels[800]=230;
 assert.equal(normalizeFrame(faint).kind,'uncertain');
 assert.equal(normalizeFrame(null),null);
});
test('Isotropic scaling preserves proportions and centres off-axis ink',()=>{
 const q=normalizeFrame(box((x,y)=>x>=7&&x<=16&&y>=26&&y<=55));
 const ink=[...q.paper.keys()].filter(i=>q.paper[i]<128);
 const span=a=>Math.max(...a)-Math.min(...a)+1;
 const x=ink.map(i=>i%38),y=ink.map(i=>Math.floor(i/38));
 assert.ok(Math.abs(span(y)/span(x)-3)<.4);
 for(const a of [x,y])assert.ok(Math.abs(a.reduce((u,v)=>u+v)/a.length-18.5)<1);
});
test('Unique complete word only, no voting or mixed slots',()=>{
 const poses=[{word:'1.2 '},{word:'1.3 '}];
 assert.equal(agreement(poses,[{sequence:'1.2'}]).word,'1.2 ');
 assert.equal(agreement(poses,poses.map(p=>({sequence:p.word.trim()}))).reason,'competing');
 assert.equal(agreement([{word:'12? '},{word:'?23 '}],[{sequence:'123'}]).word,null);
});
test('Normalized row and CNN use copied inputs and cannot authorize a grade',async()=>{
 const blocks=[{id:'NR1',papers:true,originals:[1,2,3].map(()=>box((x,y)=>x===18&&y>10&&y<52)).concat(box())}];
 const hand={status:'uncertain',rows:[],candidates:[]};
 const counts={combinedShared:0,normalRead:0,normalShared:0};
 await compareWriting(blocks,new Map([['NR1',hand]]),async p=>p.map(()=>({label:'1',confidence:.98})),async crops=>crops.map(c=>{
  structuredClone(c.pixels,{transfer:[c.pixels.buffer]});
  return c.sequence?{status:'sequence',sequence:'111',score:.9}:{status:'glyph',glyph:'1',score:.9};
 }),counts);
 assert.equal(hand.comparison.normalized.word,'111 ');
 assert.equal(blocks[0].normal[0].paper.length,1444);
 assert.equal(counts.normalShared,1);
 const grade=provisional(makeTemplate({mc:[],nr:[[]]}),{NR1:'111 '},{mc:[],nr:[{value:'222 ',hand}]},true);
 assert.equal(grade.score,0);assert.equal(grade.pending,1);
});
test('Diagnostic totals omit images and predictions',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v64({normalRead:5,pixels:'private',word:'private'});d.finish(true);
 assert.equal(JSON.parse(d.json()).v64.normalRead,5);
 assert.ok(!d.json().includes('private'));
});
