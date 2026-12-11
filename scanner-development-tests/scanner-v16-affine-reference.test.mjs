import test from 'node:test';
import assert from 'node:assert/strict';
import {geometryCorners,holdoutIndices,shouldSelectAffine,retryableRegistration,mergeAffineRaster,reconstructAffineScannerReference} from '../alberta-scanner-test/src/scanner-affine-reference-v16.js';
import {scannerPageFit} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {applyAffine} from '../alberta-scanner-test/src/scanner-grid-fit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const I=[1,0,0,0,1,0,0,0,1],page={width:100,height:70};
const image={pdfPage:page,pdfCorners:[{x:0,y:0},{x:100,y:0},{x:100,y:70},{x:0,y:70}]};
const fit=(matrix=I)=>({matrix,heldOutRms:.3,sites:32});
const close=(a,b)=>assert(Math.abs(a-b)<1e-7);
const retake=reason=>({status:'retake',registration:{reasons:[reason]}});
function rows(){return Array.from({length:8},(_,i)=>({number:i+1,observed:4,points:Array.from({length:4},(_,j)=>({x:15+j*7+(i>=4?32:0),y:10+(i%4)*12,radius:2})),conflict:false}));}
const checks=[
 ['native affine fitter recovers bounded scale/shear/translation',()=>{const m=[1.015,.009,1.4,-.008,.987,1.2,0,0,1],a=rows(),b=a.map(r=>({...r,points:r.points.map(p=>({...p,...applyAffine(m,p)}))})),f=scannerPageFit(a,b,page);assert(f&&f.heldOutRms<1e-7);for(let k=0;k<9;k++)close(f.matrix[k],m[k]);}],
 ['native pose is expressed in original image coordinate frame',()=>{const m=[1.015,.009,1.4,-.008,.987,1.2,0,0,1],c=geometryCorners(image,page,fit(m));assert(c?.length===4);close(c[0].x,1.4);close(c[0].y,1.2);close(c[2].x,103.53);close(c[2].y,69.49);}],
 ['pose refuses wrong page dimensions',()=>assert(!geometryCorners({...image,pdfPage:{width:101,height:70}},page,fit()))],
 ['pose refuses excessive displacement or scale',()=>{assert(!geometryCorners(image,page,fit([1,0,16,0,1,0,0,0,1])));assert(!geometryCorners(image,page,fit([1.05,0,0,0,1,0,0,0,1])));}],
 ['pose refuses missing and insufficient held-out evidence',()=>{assert(!geometryCorners(image,page,null));assert(!geometryCorners(image,page,{...fit(),sites:undefined}));assert(!geometryCorners(image,page,{...fit(),heldOutRms:.86}));}],
 ['holdout excludes every candidate construction page',()=>{const used=[1,5,9,12,16].map(index=>({index})),h=holdoutIndices(16,used);assert(h.length===3&&new Set(h).size===3&&h.every(i=>!used.some(v=>v.index===i)));}],
 ['too few independent pages prevents model replacement',()=>assert(!shouldSelectAffine([false],[true]))],
 ['control success cannot be displaced',()=>assert(!shouldSelectAffine([true,true,true],[true,true,true]))],
 ['all holdouts must pass to replace failed control',()=>{assert(shouldSelectAffine([false,false,false],[true,true,true]));assert(!shouldSelectAffine([false,false,false],[true,true,false]));assert(!shouldSelectAffine([false,true],[true]));}],
 ['only registration/print failures qualify for pose retry',()=>{for(const r of ['unobserved-geometry','printed-content','missing-print','displaced-row'])assert(retryableRegistration(retake(r)));for(const r of ['structural-symbolic-contradiction','alternate-print-hypothesis','cp29-reference-required','cp29-engine-error'])assert(!retryableRegistration(retake(r)));assert(!retryableRegistration({status:'read'}));}],
 ['affine pixel merge moves source print into the target frame',()=>{const a={width:5,height:3,values:new Uint8Array(15).fill(255)},b={...a,values:a.values.slice()};a.values[6]=30;b.values[7]=30;const high=a.values.slice(),second=new Uint8Array(15),counts=new Uint8Array(15).fill(1);mergeAffineRaster(a,b,[1,0,1,0,1,0,0,0,1],high,second,counts);assert(high[6]===30&&second[6]===30&&counts[6]===2);assert(counts[9]===1&&high[9]===255);}],
 ['second brightest requires two bright contributors and preserves print',()=>{const a={width:3,height:1,values:new Uint8Array([10,10,10])},high=a.values.slice(),second=new Uint8Array(3),counts=new Uint8Array(3).fill(1);for(const v of [[10,250,250],[10,10,250],[10,10,10]])mergeAffineRaster(a,{...a,values:new Uint8Array(v)},I,high,second,counts);assert.deepEqual([...second],[10,10,250]);assert.deepEqual([...counts],[4,4,4]);}],
 ['aggregate gate diagnostics do not export identities or raster data',()=>{const d=createScannerDiagnostics('12345678'),v=retake('printed-content');v.registration.diagnostics={registrationEvidence:{tiles:12,matched:9,missing:0,contradicted:3,bands:2,unobserved:0,displaced:0,unavailable:0,secret:'private'},cp29Outlines:[{questions:['MC999']}]};d.registrationTrial('control',v);d.registrationRetry('rejected');d.registrationPreflight({held:3,baselineRead:0,affineRead:2,affineSamples:5,selected:'control'});const j=JSON.parse(d.json());assert(j.registrationTrials.control.evidence.contradicted===3&&j.registrationTrials.control.reasons['printed-content']===1&&j.registrationRetry.rejected===1&&j.registrationPreflight.affineRead===2&&!d.json().includes('MC999')&&!d.json().includes('private'));}],
 ['all unreadable pages report failed not complete',()=>{const d=createScannerDiagnostics('12345678');d.studentReading(retake('printed-content'));d.studentReading(retake('unobserved-geometry'));d.finish(true);const j=JSON.parse(d.json());assert(j.outcome==='failed'&&j.failure==='all-student-pages-unreadable'&&j.studentRecognition.failed===2);}],
 ['partially unreadable batch reports partial',()=>{const d=createScannerDiagnostics('12345678');d.studentReading(retake('printed-content'));d.studentReading({status:'read',items:[]});d.finish(true);assert(JSON.parse(d.json()).outcome==='partial');}],
 ['fully read batch remains complete and cancellation takes priority',()=>{const d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:[]});d.finish(true);assert(JSON.parse(d.json()).outcome==='complete');d.finish(false,true);assert(JSON.parse(d.json()).outcome==='canceled');}]
];
for(const [name,fn] of checks)test(name,fn);

test('full affine reconstruction keeps common print and removes an isolated response mark',async()=>{
 const width=60,height=40,page={width,height},corners=[{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}];
 const shifts=[[0,0],[2,1],[-2,1],[1,-2],[2,-1]];
 const images=shifts.map(([dx,dy],i)=>{
  const pixels=new Uint8ClampedArray(width*height*4).fill(255);
  const set=(x,y,v)=>{const k=(y*width+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=v;};
  for(let y=11;y<=15;y++)for(let x=14;x<=18;x++)set(x+dx,y+dy,25);
  if(i===0)for(let y=21;y<=25;y++)for(let x=30;x<=34;x++)set(x,y,20);
  return {id:'synthetic-'+i,width,height,pixels,pdfPage:page,pdfCorners:corners};
 });
 const aligned=shifts.map(([dx,dy],i)=>({index:i+1,matrix:[1,0,dx,0,1,dy,0,0,1],heldOutRms:.2,sites:24}));
 const pdf={count:images.length,render:async index=>images[index-1]};
 const result=await reconstructAffineScannerReference(pdf,aligned,{throwIfAborted(){}},()=>{});
 assert(result?.used===5);const at=(x,y)=>result.image.pixels[(y*width+x)*4];
 assert(at(16,13)<=30&&at(32,23)>=250&&at(40,30)>=250);
 assert(images[0].pixels[(23*width+32)*4]===20,'source image mutated');
});
test('reference challenger refuses fewer than four verified construction pages',async()=>{
 const result=await reconstructAffineScannerReference({render:async()=>{throw Error('should not render');}},[{index:1},{index:2},{index:3}],{throwIfAborted(){}},()=>{});
 assert(result===null);
});
