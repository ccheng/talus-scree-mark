import test from 'node:test';
import assert from 'node:assert/strict';
import {landmarkRegions,landmarkOwner,checkPrintedLandmarks} from '../app/src/printed-landmarks.js';
const I=[1,0,0,0,1,0,0,0,1],A=[1,.01,1,0,1,-1,0,0,1],B=[1,-.01,-1,0,1,1,0,0,1];
test('DTR landmark ownership groups coherent rows and rejects ambiguous or distant attribution',()=>{
 const profile={components:[{id:'m1',bounds:{x:30,y:40,width:50,height:8}},{id:'m2',bounds:{x:30,y:60,width:50,height:8}},{id:'n',bounds:{x:110,y:40,width:50,height:40}},{id:'global',bounds:{x:190,y:40,width:50,height:40}}]};
 const regions=landmarkRegions(profile,{pageToSource:I,refined:[{id:'m1',matrix:A},{id:'m2',matrix:A},{id:'n',matrix:B}]});
 assert.equal(regions.length,3);
 assert.deepEqual(landmarkOwner(regions,{x:22,y:54}).ids,['m1','m2']);
 assert.equal(landmarkOwner(regions,{x:95,y:55}),null);
 assert.equal(landmarkOwner(regions,{x:100,y:55}).ids[0],'n');
 assert.equal(landmarkOwner(regions,{x:210,y:90}).local,false);
 assert.equal(landmarkOwner(regions,{x:300,y:300}),null);
});

test('regional affine matching accepts genuine deformation, rejects independently displaced identity print',()=>{
 const sites=[{x:40,y:36},{x:70,y:36},{x:140,y:36},{x:165,y:36}];
 const components=[{id:'A',bounds:{x:30,y:45,width:55,height:70}},{id:'B',bounds:{x:130,y:45,width:50,height:70}}];
 const shape=(x,y,k)=>(Math.abs(x)<.9&&Math.abs(y)<5.5||Math.abs(y-2+k*.3)<.8&&x>-1&&x<5.2||(x+2.8)**2+(y+2.5-k*.4)**2<2.2)?35:245;
 const patch=k=>{let s='';for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++)s+=(shape(x/2,y/2,k)>>4).toString(16);return s;};
 const profile={components,printedLandmarks:sites.map((s,k)=>({...s,patch:patch(k)}))};
 // Render a genuine raster at 4px/pt, using the inverse affine transformation.
 const G=[4,0,0,0,4,0,0,0,1],a=[1,.02,2,0,1,-1,0,0,1],b=[1,-.015,-2,0,1,1,0,0,1];
 const scaled=m=>m.map((v,i)=>i<6?v*4:v);
 const pose={pageToSource:G,refined:[{id:'A',matrix:scaled(a),transform:a},{id:'B',matrix:scaled(b),transform:b}]};
 const image=wrong=>{
  const width=800,height=520,values=new Uint8Array(width*height);values.fill(245);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   for(let k=0;k<sites.length;k++){const s=sites[k],m=k<2?a:b,dy=j/4-m[5]-s.y,dx=i/4-m[2]-m[1]*(j/4-m[5])-s.x-(wrong&&k<2?5:0);if(Math.abs(dx)<6.5&&Math.abs(dy)<6.5){values[j*width+i]=shape(dx,dy,k);break;}}
  }
  return {width,height,values};
 };
 assert.equal(checkPrintedLandmarks(image(false),profile,pose).status,'corroborated');
 const bad=checkPrintedLandmarks(image(true),profile,pose);
 assert.equal(bad.status,'incompatible');assert.equal(bad.blocks[0].disagreement,2);
});
test('landmarks outside the local response neighborhood do not extrapolate an affine model',()=>{
 const regions=landmarkRegions({components:[{id:'A',bounds:{x:30,y:40,width:50,height:80}}]},{pageToSource:I,refined:[{id:'A',matrix:A}]});
 assert.ok(landmarkOwner(regions,{x:20,y:65}));
 assert.equal(landmarkOwner(regions,{x:101,y:65}),null);
});
