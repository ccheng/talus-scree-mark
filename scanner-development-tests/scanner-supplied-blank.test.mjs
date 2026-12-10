import test from 'node:test';
import assert from 'node:assert/strict';
import {fitSuppliedBlank,warpSuppliedBlank,validateSuppliedBlank} from '../alberta-scanner-test/src/scanner-supplied-blank.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
const page={width:120,height:100},blankPage={width:130,height:110};
const shift=p=>({...p,x:1.02*p.x+4,y:1.01*p.y+5,radius:p.radius*1.015});
const choices=Array.from({length:6},(_,i)=>Array.from({length:4},(_,j)=>({x:20+15*j,y:15+13*i,radius:3,symbol:'ABCD'[j]})));
const rows=choices.map((points,i)=>({number:i+1,points,observed:4}));
const shifted=rows.map(r=>({...r,points:r.points.map(shift)}));
test('different native crop dimensions fit using independent held-out row observations',()=>{const f=fitSuppliedBlank(rows,shifted,page,blankPage);assert.equal(f.status,'affine');assert.ok(f.stats.heldRms<.001);assert.equal(f.stats.heldSites,f.stats.heldSupported);});
test('contradictory landmark geometry is rejected rather than silently choosing identity',()=>{const r=shifted.map((v,i)=>({...v,points:v.points.map(p=>({...p,y:p.y+(i%2?10:0)}))}));assert.equal(fitSuppliedBlank(rows,r,page,page).status,'rejected');});
test('low-anchor same-frame candidate is not verified; incompatible dimensions reject',()=>{assert.equal(fitSuppliedBlank([],[],page,page).status,'same-frame-candidate');assert.equal(fitSuppliedBlank([],[],page,blankPage).status,'rejected');});
const raster=(p,sites,marked=false)=>{
 const width=p.width*3+1,height=p.height*3+1,pixels=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const d=sites.map(c=>({r:c.radius,d:Math.hypot(x/3-c.x,y/3-c.y)}));
  const v=d.some((q,i)=>Math.abs(q.d-q.r)<=.45||marked&&i===0&&q.d<q.r*.85)?15:250;
  const k=(y*width+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;
 }
 return {id:'synthetic',width,height,pixels,pdfPage:p,pdfCorners:[{x:0,y:0},{x:width-1,y:0},{x:width-1,y:height-1},{x:0,y:height-1}]};
};
const profile={page,components:[{kind:'mc',items:choices.map((c,i)=>({id:'MC'+(i+1),kind:'mc',choices:c}))}]};
test('warped genuine blank is measured in student frame; filled source and wrong numbers reject',()=>{
 const fit=fitSuppliedBlank(rows,shifted,page,blankPage),student=raster(page,choices.flat(),true);
 const source=raster(blankPage,shifted.flatMap(r=>r.points)),blank=warpSuppliedBlank(source,student,fit.matrix);
 assert.equal(blank.width,student.width);assert.equal(blank.pdfPage.width,page.width);
 assert.equal(validateSuppliedBlank(profile,blank,shifted,fit.matrix).status,'verified');
 const dirty=warpSuppliedBlank(raster(blankPage,shifted.flatMap(r=>r.points),true),student,fit.matrix);
 assert.equal(validateSuppliedBlank(profile,dirty,shifted,fit.matrix).reason,'blank-contains-marks');
 const wrong=shifted.map(r=>({...r,number:r.number+1}));
 assert.equal(validateSuppliedBlank(profile,blank,wrong,fit.matrix).reason,'blank-numbering-mismatch');
});
test('blank diagnostics are aggregate-only',()=>{const d=createScannerDiagnostics('12345678');d.suppliedBlank({status:'verified',sites:24,usable:24,filename:'SECRET',matrix:['SECRET']});d.referenceEnrollment('supplied');const j=d.json();assert.ok(!j.includes('SECRET'));assert.equal(JSON.parse(j).referenceEnrollment,'supplied');assert.equal(JSON.parse(j).suppliedBlank.usable,24);});
