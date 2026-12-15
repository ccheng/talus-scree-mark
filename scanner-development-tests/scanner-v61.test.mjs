import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../alberta-scanner-test/src/scanner-collective.js';
import {makeTemplate,provisional,collectiveCsv} from '../alberta-scanner-test/src/scanner-collective-batch.js';
import {writingCrops,independentHand} from '../alberta-scanner-test/src/scanner-collective-writing.js';
import {readPageTinyHandwriting} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';
import {attachHandwritingShadow} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';

const page={width:612,height:741.36};
function raster(offset=0,frames=true){
 const width=1635,height=1980,values=new Uint8Array(width*height).fill(250);
 const put=(x,y,v=15)=>values[(y+offset)*width+x+offset]=v;
 function disk(x,y,r,filled){
  for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
   const d=Math.hypot(u,v);
   if(d<=r&&(d>=r-1.6||filled))put(x+u,y+v);
  }
 }
 for(let i=0;i<17;i++)for(let j=0;j<4;j++)
  disk(180+320*Math.floor(i/9)+42*j,240+50*(i%9),9,j===(i+offset+4)%4);
 for(const [n,X] of [840,1150].entries()){
  for(let k=-1;k<=9;k++)for(let j=0;j<4;j++){
   if(k<0&&(j===0||j===3))continue;
   disk(X+36*j,480+30*k,k===-1?8:11,k===(n===0?[2,-1,2,2]:[3,9,7,1])[j]);
  }
  if(frames){
   for(let x=X-18;x<=X+126;x++)for(const y of [374,375,421,422])put(x,y);
   for(let j=0;j<=4;j++)for(let y=374;y<=422;y++)for(let w=0;w<2;w++)put(X-18+j*36+w,y);
   for(let j=0;j<4;j++)for(let y=385;y<=410;y++)put(X+j*36,y);
  }
 }
 return {width,height,values};
}
const g=raster(),pts=c.circles(g),layout=c.structure(pts);
test('17 MC across two columns and two numerical grids at cropped full-page dimensions',()=>{
 const pool=c.recurring([-2,0,1,3].map(i=>c.circles(raster(i))));
 const common=c.structure(pool);
 assert.deepEqual([common.mc.length,common.nr.length],[17,2]);
 assert.equal(c.allSites(common).length,152);
 assert.ok(c.pairLayouts(layout,common));
 const pose=c.register(common,pts);
 const r=c.measure(g,pose.layout);
 assert.deepEqual(r.nr.map(x=>x.value),['2.22','3971']);
 assert.deepEqual(r.mc.map(x=>x.value),Array.from({length:17},(_,i)=>'ABCD'[i%4]));
});
test('Writing acquisition needs complete printed frames and never uses masked bubble sites',()=>{
 const crops=writingCrops(g,page,layout);
 assert.equal(crops.flatMap(i=>i.handwritingObservation.tinyPapers.flat()).filter(Boolean).length,16);
 const empty=writingCrops(raster(0,false),page,layout);
 assert.ok(empty.every(i=>i.handwritingObservation.tinyPapers.flat().every(x=>!x)));
});
test('Full transcription requires stable CNN and TinyOCR agreement',async()=>{
 const items=writingCrops(g,page,layout).slice(0,1);
 const word='2.22';
 items[0].handwritingObservation.poses=[...word].map(label=>[0,1].map(()=>({label,confidence:.99})));
 const mock={readRaw:async crops=>crops.map((q,j)=>({status:'glyph',glyph:word[Math.floor(j/4)],score:.99}))};
 const h=await readPageTinyHandwriting(mock,{items},()=>{},null,{extendedResearch:false});
 const variants=attachHandwritingShadow(h.observation,makeTemplate(layout)).observation.items[0].handwritingShadow.variants;
 assert.equal(independentHand(variants).value,word);
 assert.equal(independentHand({...variants,handwritingPoseB:null}).value,null);
 assert.equal(independentHand({...variants,tinyHandEnhancedConsensus:{rawText:'2.12',status:'single'}}).status,'conflict');
});
test('Separate whole responses can earn credit once, never splice or bypass identity',()=>{
 const t=makeTemplate(layout),r=c.measure(g,layout);
 const key=Object.fromEntries(t.items.map((i,j)=>[i.id,r.mc[j]?.value??'2.22']));
 r.nr[1].hand={status:'verified',value:'2.22'};
 const graded=provisional(t,key,r,true);
 assert.equal(graded.score,19);
 assert.equal(graded.items.at(-1).raw,'3971');
 assert.equal(graded.items.at(-1).method,'handwriting');
 assert.equal(provisional(t,key,r,false).score,'');
 const csv=collectiveCsv({results:[{page:1,reading:r,grade:graded}]});
 assert.equal(csv.trim().split('\r\n').length,20);
 assert.ok(csv.includes('"3971","2.22","handwriting"'));
 r.nr[1].hand.value='2.21';key.NR2='2.27';
 assert.ok(provisional(t,key,r,true).items.at(-1).pending);
 r.nr[1].hand.value='3971';key.NR2='3971';
 assert.equal(provisional(t,key,r,true).score,19);
});
function marks(pattern){
 const width=220,values=new Uint8Array(width*50).fill(255);
 const row=pattern.map((paint,k)=>{
  const x=30+k*45,y=25;
  for(let u=-10;u<=10;u++)for(let v=-10;v<=10;v++){
   const r=Math.hypot(u,v);
   if(r<=10)values[(y+v)*width+x+u]=r>=8.5?20:paint(u,v);
  }
  return {x,y,radius:10};
 });
 return c.readMc({width,height:50,values},row);
}
test('Weak pencil, residual, blank, double, smudge and competing marks',()=>{
 const empty=()=>255,filled=()=>12,light=(x,y)=>(x+y)%3===0?136:157;
 const patch=(x,y)=>x%4===0?20:255;
 assert.equal(marks([empty,light,empty,empty]).method,'broad-fill');
 assert.equal(marks([empty,patch,empty,filled]).method,'patchy-residual');
 assert.equal(marks([empty,empty,empty,empty]).value,' ');
 assert.equal(marks([filled,empty,filled,empty]).reason,'multiple');
 assert.equal(marks([patch,empty,empty,empty]).reason,'uncertain');
 assert.equal(marks([light,empty,light,empty]).reason,'uncertain');
});
