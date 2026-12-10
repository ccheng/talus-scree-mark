import test from 'node:test';
import assert from 'node:assert/strict';
import {nativePdfPage,engineRaster,scannerEngineKey} from '../alberta-scanner-test/src/scanner-page.js';
test('native viewport preserves fractional cropped dimensions and orientation',()=>{
 const p=nativePdfPage(612,289.44);
 assert.deepEqual(p,{width:612,height:289.44,orientation:'landscape',units:'pt',origin:'top-left'});
 assert.deepEqual(engineRaster(p),{width:1530,height:724});
});
test('letter, rotated, and narrow portrait sizes are preserved',()=>{
 for(const [w,h] of [[612,792],[792,612],[298.5,612],[612,612]]){
  const p=nativePdfPage(w,h);
  assert.equal(p.width,w);assert.equal(p.height,h);
  assert.equal(p.orientation,w>h?'landscape':'portrait');
  assert.deepEqual(engineRaster(p),{width:Math.ceil(w*2.5),height:Math.ceil(h*2.5)});
 }
});
test('invalid dimensions rejected, fractional sizes have distinct cache identities',()=>{
 for(const [w,h] of [[NaN,612],[0,612],[1441,612]])assert.throws(()=>nativePdfPage(w,h));
 assert.notEqual(scannerEngineKey(nativePdfPage(612,289.44)),scannerEngineKey(nativePdfPage(612,300)));
 assert.throws(()=>engineRaster(nativePdfPage(1440,1440),3));
});
