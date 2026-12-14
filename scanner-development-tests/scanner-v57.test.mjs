import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectPrint} from '../alberta-scanner-test/src/cp29/print-v57.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
function probe(mode){
 const rows=[{state:'contradicted',x:400,y:400,band:2,dx:-10,dy:9}];
 const tile={x:400,y:400,w:96,h:48,samples:[],ink:.25};
 const photo={width:800,height:800,pixels:new Float32Array(640000).fill(1)};
 for(let y=100;y<=700;y+=150)for(let x=100;x<=700;x+=150){
  if(x===400&&y===400)continue;
  const band=Math.floor(y/150);
  rows.push({x,y,band,ncc:.96,state:'matched',dx:mode==='drift'&&band===1?9:3,dy:-2});
 }
 if(mode==='missing')rows[0].state='missing';
 if(mode==='multiple')rows[1].state='contradicted';
 if(mode==='sparse')rows.length=7;
 if(mode==='outlier')rows[2].dy=10;
 if(mode==='edge')rows.splice(1,10);
 for(let y=-24;y<24;y+=3)for(let x=-48;x<48;x+=3){
  const ink=x%12===0;
  tile.samples.push(ink?0:1);
  if(mode==='replacement'?!ink:mode==='loss'?ink&&y<0:ink||mode==='extra'&&y<0)
   photo.pixels[(398+y)*800+403+x]=0;
 }
 return inspectPrint(rows,[tile],photo);
}
test('independent fit ignores the disputed displacement and isolated outlier',()=>{
 for(const mode of ['clean','outlier']){
  const r=probe(mode);
  assert.equal(r.stats.stable,1);assert.equal(r.stats.rematched,1);
  assert.ok(r.match.ncc>.99);assert.ok(r.stats.held>=5);
  if(mode==='outlier')assert.equal(r.stats.outliers,1);
 }
});
for(const [mode,key] of Object.entries({missing:'missing',multiple:'distributed',replacement:'unexplained',
 loss:'lostInk',extra:'addedInk',sparse:'sparse',drift:'inconsistent',edge:'sparse'})){
 test('withhold '+mode,()=>{
  const r=probe(mode);assert.equal(r.match,undefined);assert.equal(r.stats[key],1);
 });
}
test('separate passes, retain worst held-out error and exclude coordinates',()=>{
 const d=createScannerDiagnostics('abcdef12');
 d.v57('calibration',{stable:1,dx:12,raw:'private',rmsMilliPixels:521});
 d.v57('calibration',{stable:1,landmarks:-1,rmsMilliPixels:11});
 d.v57('marking',{examined:1});d.v57('unknown',{error:1});
 assert.deepEqual(JSON.parse(d.json()).v57,{calibration:{stable:2,maxRmsMilliPixels:521},marking:{examined:1}});
});
