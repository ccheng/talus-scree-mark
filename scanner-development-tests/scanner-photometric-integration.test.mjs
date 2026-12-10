import test from 'node:test';
import assert from 'node:assert/strict';
import {reconstructPhotometricReference} from '../alberta-scanner-test/src/scanner-photometric-reference.js';
import {toGrayImage} from '../alberta-scanner-test/src/omr-image.js';
import {observeBubble} from '../alberta-scanner-test/src/marks.js';
import {pageTransform} from '../alberta-scanner-test/src/markerless-registration.js';
const page={width:80,height:50},width=241,height=151;
const corners=[{x:0,y:0},{x:240,y:0},{x:240,y:150},{x:0,y:150}];
const mc={x:20,y:25,radius:4,symbol:'A'},nr={x:52,y:25,radius:4,symbol:'8'};
function raster(shift,marked){
 const pixels=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const X=x/3-shift,Y=y/3;let v=250;
  for(const c of [mc,nr]){const dx=X-c.x,dy=Y-c.y,d=Math.hypot(dx,dy);
   if(Math.abs(d-c.radius)<=.52||marked&&d<c.radius*.87)v=18;
   if(c===nr&&!marked&&Math.abs(dx)<.65&&Math.abs(dy)<2.5)v=18;
  }
  if(x<8&&y<8)v=40;
  const k=4*(y*width+x);pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;
 }
 return {width,height,pdfPage:page,pdfCorners:corners,pixels};
}
test('assembled affine patches recover real blank interiors and preserve NR print and unrelated page pixels',async()=>{
 const images=[raster(0,true),raster(1,false),raster(-1,false),raster(.5,false)];
 const aligned=[0,1,-1,.5].map((x,i)=>({index:i+1,matrix:[1,0,x,0,1,0,0,0,1],rings:[]}));
 const profile={page,components:[{kind:'mc',items:[{kind:'mc',choices:[mc]}]},{kind:'nr',items:[{kind:'nr',slots:[{choices:[nr]}]}]}]};
 let d;const out=await reconstructPhotometricReference({render:async i=>images[i-1]},images[0],profile,aligned,{throwIfAborted(){}},()=>{},{photometric:v=>{d=v;}});
 const matrix=pageTransform(page,corners),before=toGrayImage(images[0]),after=toGrayImage(out),a=observeBubble(after,matrix,mc),b=observeBubble(after,matrix,nr);
 assert.equal(d.status,'compared');assert.equal(d.replaced,2);assert.ok(a.score<.105);assert.ok(b.score>.035&&b.score<.55);assert.equal(before.values[0],after.values[0]);assert.ok(d.kinds.mc.selected.keySafe>d.kinds.mc.before.keySafe);
});
