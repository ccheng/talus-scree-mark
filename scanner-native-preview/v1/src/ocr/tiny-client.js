import {rectifiedRegion} from '../psa-nr-discovery.js';
import {labelTokens} from '../mirage/advice.js';
import {semanticTokens} from '../document-semantics.js';
// Same return contract as the Mirage backend, but different independent runtime.
export function startTinyAdvice(image,matrix,region,{mode='full'}={}){
 const scale=Math.min(3,1584/Math.max(region.width,region.height)),{pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
 const worker=new Worker(new URL('./tiny-worker.js',import.meta.url),{type:'module'});let done=false,fail,timer;
 const finish=()=>{done=true;clearTimeout(timer);worker.terminate()};
 const result=new Promise((resolve,reject)=>{
  fail=reject;worker.onmessage=({data})=>{if(done)return;finish();if(data?.error)reject(Error(data.error+(data.diagnostic?': '+data.diagnostic:'')));else try{
    const tokens=labelTokens(data.text,region),lines=data.text.map(t=>{const [x,y,X,Y]=t.bbox;return {words:[{text:t.string,confidence:100*t.score,bounds:{x:region.x+x*region.width/1000,y:region.y+y*region.height/1000,width:(X-x)*region.width/1000,height:(Y-y)*region.height/1000}}]}});
    resolve({tokens,documentTokens:semanticTokens(lines),ms:data.ms,loadMs:data.loadMs,heapBytes:data.heapBytes});
  }catch{reject(Error('Invalid local OCR response'))}};
  worker.onerror=e=>{if(!done){finish();reject(Error('Local OCR worker could not start: '+(e.message??'')))}};
  timer=setTimeout(()=>{if(!done){finish();reject(Error('Local OCR timed out'))}},90000);
  const bytes=new Uint8Array(pixels);worker.postMessage({pixels:bytes,width,height,mode},[bytes.buffer]);
 });
 return {result,terminate(){if(!done){finish();fail(Error('Local OCR canceled'))}}};
}
