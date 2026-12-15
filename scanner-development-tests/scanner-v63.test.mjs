import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,pencilDecision,numberedLayout,structure} from '../alberta-scanner-test/src/scanner-collective.js';
import {wholeHand} from '../alberta-scanner-test/src/scanner-collective-writing.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {jpegZip} from '../alberta-scanner-test/src/scanner-pixel-export.js';

test('Interior row preceded by a small digit requires four unique sites',()=>{
 const points=Array.from({length:8},(_,i)=>[0,1,2,3].map(j=>({x:160+42*j,y:80+52*i,radius:10}))).flat();
 const loop={x:116,y:235,radius:6};
 const inputs=[...points,loop];
 assert.equal(structure(inputs).mc.length,7);
 const counts={numberedRows:0};
 assert.deepEqual(numberedLayout(inputs,counts).mc.flat(),points);
 assert.equal(counts.numberedRows,1);
 assert.equal(numberedLayout(inputs.filter(p=>p!==points[13]),counts).mc.length,7);
 assert.equal(numberedLayout([...inputs,{...points[13]}],counts).mc.length,7);
 assert.equal(numberedLayout([...points,{...loop,radius:10}],counts).mc.length,7);
});
test('Lower density needs isolated broad ink above the page floor',()=>{
 const q={reason:'uncertain',scores:[0,.45,0,0],ink:[.01,.30,.015,.01].map(mean=>({mean,coverage:mean>.20 ? .86 : .015}))};
 assert.equal(pencilDecision(q,.01,.80).method,'isolated-pencil');
 assert.equal(pencilDecision({...q,reason:'multiple'},.01,.80),null);
 assert.equal(pencilDecision(q,.04,.80),null);
 q.ink[0].coverage=.09;
 assert.equal(pencilDecision(q,.01,.80),null);
});
function sheet(){
 const width=500,height=400,values=new Uint8Array(width*height).fill(255);
 const nr=[50,260].map(x=>[1,2,...Array.from({length:40},(_,k)=>k)].map((n,i)=>({
  x:x+n%4*36,y:i<2?30:60+Math.floor(n/4)*30,radius:10
 })));
 function draw(p,fill=0){
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
   const d=Math.hypot(i,j);
   if(d<=10&&(d>=8.5||d<fill))values[(p.y+j)*width+p.x+i]=10;
  }
 }
 nr.flat().forEach((p,k)=>draw(p,1+k%3*.25));
 draw(nr[0][14],5.2);
 return {g:{width,height,values},layout:{mc:[],nr},draw};
}
test('Adaptive and local evidence rescue isolated weak ink only in student mode',()=>{
 const {g,layout,draw}=sheet();
 const read=()=>measure(g,layout).nr[0];
 assert.equal(measure(g,layout,{student:false}).nr[0].reason,'uncertain');
 assert.equal(read().value,'3   ');
 assert.equal(read().slots[0].method,'adaptive-spatial');
 layout.nr[0][14].projected=true;
 assert.equal(read().reason,'uncertain');
 delete layout.nr[0][14].projected;
 draw(layout.nr[0][18],5.2);
 assert.equal(read().reason,'uncertain');
 draw(layout.nr[0][14],8);draw(layout.nr[0][18],8);
 assert.equal(read().reason,'multiple');
});
test('Complete OCR pose survives abstention, but never strong conflict or missing blank',()=>{
 const slots=[...'1.7 '].map(ch=>ch===' '?{cnn:[['blank',.99],['blank',.99]],tiny:[['blank',0,'blank-evidence']]}:
  {cnn:[[ch,.99],['other',.52]],tiny:[[ch,.99,'glyph']]});
 assert.equal(wholeHand(slots).value,'1.7 ');
 assert.equal(wholeHand(slots,[{sequence:'17',confidence:.95}]).value,undefined);
 slots[2].cnn[1]=['9',.93];assert.equal(wholeHand(slots).value,undefined);
 slots[2].cnn[1]=null;slots[3].tiny=[];assert.equal(wholeHand(slots).value,undefined);
 slots[3].tiny=[['blank',0,'blank-evidence']];slots[1].cnn[0]=null;slots[0].tiny[0]=null;
 assert.equal(wholeHand(slots).candidates.length,0);
});
test('Handwriting ZIP starts with student one and reports exclude private inputs',async()=>{
 const zip=await jpegZip([{jpeg:new Blob(['sample'])}],new AbortController().signal,1);
 assert.match(await zip.text(),/student-0001.jpg/);
 const d=createScannerDiagnostics('12345678');
 d.v63({spatialWords:1,originals:'private',candidates:'secret'});d.finish(true);
 assert.equal(JSON.parse(d.json()).v63.spatialWords,1);
 assert.doesNotMatch(d.json(),/private|secret/);
});

test('Stitched evidence supports one abstention only with a stable complete CNN word',()=>{
 const slots=[...'1623'].map(ch=>({cnn:[[ch,.99],[ch,.96]],tiny:[[ch,.99,'glyph']]}));
 const rows=[{sequence:'1623',confidence:.98}];
 slots[1].tiny=[];
 assert.equal(wholeHand(slots).value,undefined);
 assert.equal(wholeHand(slots,rows).value,'1623');
 slots[2].tiny=[];
 assert.equal(wholeHand(slots,rows).value,undefined);
});
