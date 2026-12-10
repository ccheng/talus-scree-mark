import test from 'node:test';
import assert from 'node:assert/strict';
import {improvesReference,refineScannerReference} from '../alberta-scanner-test/src/scanner-guided-reference.js';
test('guided reference requires nondegrading improvement',()=>{
 assert.equal(improvesReference({usable:2,blank:2},{usable:4,blank:3}),true);
 assert.equal(improvesReference({usable:4,blank:2},{usable:3,blank:3}),false);
 assert.equal(improvesReference({usable:3,blank:3},{usable:4,blank:2}),false);
 assert.equal(improvesReference({usable:4,blank:4},{usable:4,blank:4}),false);
});

// Synthetic physical raster control: no actual assessment data.
test('guided reconstruction improves MC blanks without touching NR pixels',async()=>{
 const width=200,height=150,page={width:199,height:149,orientation:'landscape',units:'pt',origin:'top-left'};
 const corners=[{x:0,y:0},{x:199,y:0},{x:199,y:149},{x:0,y:149}];
 const choices=['A','B','C','D'].map((symbol,i)=>({symbol,x:25+i*25,y:30,radius:7}));
 const item={id:'MC1',kind:'mc',choices,bounds:{x:16,y:21,width:93,height:18}};
 const profile={page,components:[{kind:'mc',items:[item]},{kind:'nr',bounds:{x:130,y:10,width:50,height:100}}]};
 function image(mark){
  const pixels=new Uint8ClampedArray(width*height*4).fill(255);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   let dark=x>=135&&x<=140&&y>=15&&y<=100;
   for(const [i,p] of choices.entries()){
    const d=Math.hypot(x-p.x,y-p.y);
    if(Math.abs(d-p.radius)<1||i===mark&&d<p.radius-1)dark=true;
   }
   if(dark){const k=(y*width+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=20;}
  }
  return {width,height,pixels,pdfPage:page,pdfCorners:corners};
 }
 const blank=image(0),original=blank.pixels.slice();
 const identity=[1,0,0,0,1,0,0,0,1];
 const aligned=[1,2,3].map(index=>({index,matrix:identity}));
 let stats;
 const output=await refineScannerReference({render:async index=>image(index-1)},blank,profile,aligned,{throwIfAborted(){}},{guided:s=>{stats=s;}});
 assert.equal(stats.replaced,1);assert.equal(stats.beforeBlank,3);assert.equal(stats.afterBlank,4);
 assert.equal(output.pixels[(30*width+25)*4],255);
 for(let y=10;y<110;y++)for(let x=130;x<180;x++)for(let k=0;k<4;k++)assert.equal(output.pixels[(y*width+x)*4+k],original[(y*width+x)*4+k]);
 assert.equal(blank.pixels[(30*width+25)*4],20);
});
