import {rectifiedRegion} from '../psa-nr-discovery.js';
import {labelTokens} from './advice.js';
// Fresh worker per explicit request. Termination releases the WASM heap.
// Only a local grayscale crop is sent to the worker, never to a server.
export function startMirageAdvice(image,matrix,region){
 const scale=Math.min(3,1400/Math.max(region.width,region.height)),{pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
 const rgb=new Uint8Array(width*height*3);for(let i=0;i<pixels.length;i++)rgb.fill(pixels[i],i*3,i*3+3);
 const worker=new Worker(new URL('./worker.js',import.meta.url));let done=false,fail,timer;
 const finish=()=>{done=true;clearTimeout(timer);worker.terminate()};
 const result=new Promise((resolve,reject)=>{
  fail=reject;worker.onmessage=({data})=>{if(done)return;finish();if(data?.error)reject(Error(data.error));else try{resolve({tokens:labelTokens(data.text,region),ms:data.ms,heapBytes:data.heapBytes})}catch{reject(Error('Invalid local assistance response'))}};
  worker.onerror=()=>{if(!done){finish();reject(Error('Local assistance could not start'))}};
  timer=setTimeout(()=>{if(!done){finish();reject(Error('Local assistance timed out'))}},90000);
  worker.postMessage({rgb,width,height},[rgb.buffer]);
 });
 return {result,terminate(){if(!done){finish();fail(Error('Local assistance canceled'))}}};
}
