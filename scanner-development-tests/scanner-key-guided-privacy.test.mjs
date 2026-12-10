import test from 'node:test';
import assert from 'node:assert/strict';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics.js';
test('guided key export retains only aggregate evidence and allowlisted status',()=>{
 const d=createScannerDiagnostics('12345678'),secret='SECRET-KEY';
 d.keyGeometry({status:'review',mc:{status:'review',diagnostics:{guided:{status:'review',anchorRows:17,measured:108,nrCompatible:true,matrix:[secret],unknown:secret}}},nr:{status:'review'}});
 d.keyOcr({status:'ok',readers:[{name:'Tiny OCR',status:'ok',tokens:20,raw:secret},{name:secret,status:'ok'}]});
 const json=d.json(),v=JSON.parse(json);
 assert.ok(!json.includes(secret));assert.equal(v.keyGeometry.mc.diagnostics.guided.measured,108);assert.equal(v.keyOcr.readers.length,1);
});
