// Use the scanner's existing local runtime. Compare against CPU on 20 dev slots.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../../alberta-scanner-test/assets/tiny-ocr/',import.meta.url);
const ort=await import(new URL('ort.wasm.min.mjs',root));
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.wasm.wasmPaths=root.href;
ort.env.wasm.wasmBinary=fs.readFileSync(new URL('ort-wasm-simd-threaded.wasm',root));
const expected=JSON.parse(fs.readFileSync(process.env.OUT+'/reference.json','utf8'));
const inputs=fs.readFileSync(process.env.OUT+'/rows0','utf8').split('\n').slice(0,5)
 .flatMap(line=>JSON.parse(line).patches).map(encoded=>{
  const a=Buffer.from(encoded,'base64');
  assert.equal(a.length,38*38);
  return Float32Array.from({length:784},(_,j)=>{
   const x=(j%28+.5)*38/28-.5,y=(Math.floor(j/28)+.5)*38/28-.5;
   const i=Math.floor(y)*38+Math.floor(x),u=x%1,v=y%1;
   return 255-((1-u)*a[i]+u*a[i+1])*(1-v)-((1-u)*a[i+38]+u*a[i+39])*v;
  });
 });
for(const [k,labels] of Object.entries(expected)){
 const s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(process.env.MODELS+'/'+k+'.onnx')),{executionProviders:['wasm']});
 const predictions=[];
 for(const x of inputs){
  const values=x.map(v=>k==='mnist-12-int8'?v:k==='mnist-12'?v/255:(v/255-.1307)/.3081);
  const t=new ort.Tensor('float32',values,[1,1,28,28]);
  const outputs=await s.run({[s.inputNames[0]]:t});
  const out=outputs[s.outputNames[0]].data;
  assert.equal(out.length,10);
  predictions.push(out.indexOf(Math.max(...out)));
 }
 assert.deepEqual(predictions,labels);
 console.log(k,labels.length,'matching top digits');
 await s.release();
}
