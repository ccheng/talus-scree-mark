import {blankReference} from '../cpas-recognition/reference-store.js';
import {storageKey} from './adapter.js';
export const getEnrollment=profile=>blankReference(storageKey(profile),'get');
export const putEnrollment=(profile,envelope)=>blankReference(storageKey(profile),'save',envelope);
export const removeEnrollment=profile=>blankReference(storageKey(profile),'remove');
export const serializeImage=image=>({id:image.id,width:image.width,height:image.height,pixels:image.pixels instanceof Uint8ClampedArray?image.pixels:image.pixels.data});
export function requestCandidate(type,payload,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Canceled','AbortError'));return;}
  const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
  const id=1;
  const finish=(fn,value)=>{worker.terminate();signal?.removeEventListener('abort',abort);fn(value);};
  const abort=()=>finish(reject,new DOMException('Canceled','AbortError'));
  signal?.addEventListener('abort',abort,{once:true});
  worker.addEventListener('message',({data})=>{if(data.id===id)finish(data.ok?resolve:reject,data.ok?data.result:new Error(data.error));});
  worker.addEventListener('error',()=>finish(reject,new Error('CP29 worker failed.')));
  worker.addEventListener('messageerror',()=>finish(reject,new Error('CP29 worker response failed.')));
  try{worker.postMessage({id,type,...payload});}catch(error){finish(reject,error);}
 });
}
