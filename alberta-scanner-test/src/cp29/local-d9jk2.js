import {blankReference} from '../cpas-recognition/reference-store.js';
import {storageKey,scannerRecognitionRevision} from './adapter-d9jk2.js';
export const getEnrollment=profile=>blankReference(storageKey(profile),'get');
export const putEnrollment=(profile,envelope)=>blankReference(storageKey(profile),'save',envelope);
export const removeEnrollment=profile=>blankReference(storageKey(profile),'remove');
export const serializeImage=image=>({id:image.id,width:image.width,height:image.height,...(image.pdfPage ? {pdfPage:image.pdfPage} : {}),pixels:image.pixels instanceof Uint8ClampedArray?image.pixels:image.pixels.data});
// One idle worker retains verified immutable model assets. Never retain an
// enrollment or student capture in the client pool; read current reference
// evidence directly from IndexedDB inside the worker on each application read.
let idle=null,idleTimer,nextId=0;
export function closeCandidateWorker(){clearTimeout(idleTimer);idle?.terminate();idle=null;}
globalThis.addEventListener?.('pagehide',closeCandidateWorker);
function acquire(){const worker=idle;idle=null;clearTimeout(idleTimer);return worker??new Worker(new URL('./worker-d9jk2.js',import.meta.url),{type:'module'});}
function release(worker){if(idle){worker.terminate();return;}idle=worker;idleTimer=setTimeout(closeCandidateWorker,45000);}
export function requestCandidate(type,payload,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Canceled','AbortError'));return;}
  const worker=acquire(),id=++nextId;
  let settled=false;
  const finish=(fn,value,keep=false)=>{
   if(settled)return;settled=true;
   signal?.removeEventListener('abort',abort);
   worker.removeEventListener('message',message);worker.removeEventListener('error',error);worker.removeEventListener('messageerror',messageerror);
   if(keep&&['discover','enroll-profile','enroll-scanner-profile','prepare-scanner-blank','read-scanner-key','read-profile','read-profile-local','read-key-handwriting'].includes(type))release(worker);else worker.terminate();
   fn(value);
  };
  const abort=()=>finish(reject,new DOMException('Canceled','AbortError'));
  const message=({data})=>{if(data.id===id){if(data.revision!==scannerRecognitionRevision){finish(reject,new Error('Scanner recognition version mismatch. Reopen the current development preview.'));return;}finish(data.ok?resolve:reject,data.ok?data.result:new Error(data.error),data.ok);}};
  const error=()=>finish(reject,new Error('CP29 worker failed.'));
  const messageerror=()=>finish(reject,new Error('CP29 worker response failed.'));
  signal?.addEventListener('abort',abort,{once:true});
  worker.addEventListener('message',message);worker.addEventListener('error',error);worker.addEventListener('messageerror',messageerror);
  try{worker.postMessage({id,type,...payload});}catch(error){finish(reject,error);}
 });
}
