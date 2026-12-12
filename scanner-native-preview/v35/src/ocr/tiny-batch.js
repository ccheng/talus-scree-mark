// One worker per blank discovery, with bounded sequential crops and cancellation.
import {rectifiedRegion} from '../psa-nr-discovery.js';
export function startTinyBatch(image,matrix,requests){
 const worker=new Worker(new URL('./tiny-worker.js',import.meta.url),{type:'module'});
 let done=false,fail,timer;const finish=()=>{done=true;clearTimeout(timer);worker.terminate();};
 const result=new Promise((resolve,reject)=>{
  fail=reject;const results=[];let index=0;
  const next=()=>{if(done)return;if(index===requests.length){finish();resolve(results);return;}
   const q=requests[index];try{const scale=q.scanner?Math.min(4,1584/Math.max(q.region.width,q.region.height),Math.sqrt(2_900_000/(q.region.width*q.region.height))):q.role.startsWith('site:')?6:4;
    const {pixels,width,height}=rectifiedRegion(image,matrix,q.region,scale);
    const bytes=new Uint8Array(pixels);worker.postMessage({pixels:bytes,width,height,mode:q.mode,ita:true,scanner:q.scanner===true,releaseId:q.scanner?document.querySelector('meta[name="scree-release"]')?.content:undefined},[bytes.buffer]);
   }catch(e){finish();reject(e);}};
  worker.onmessage=({data})=>{if(done)return;if(data?.error){finish();reject(Error(data.error));return;}
   const q=requests[index++];results.push({...q,text:data.text??[],ms:data.ms});next();};
  worker.onerror=()=>{if(!done){finish();reject(Error('Local OCR worker failed'));}};
  timer=setTimeout(()=>{if(!done){finish();reject(Error('Blank label checks timed out'));}},120000);next();
 });
 return {result,terminate(){if(!done){finish();fail(Error('Blank label checks canceled'));}}};
}
