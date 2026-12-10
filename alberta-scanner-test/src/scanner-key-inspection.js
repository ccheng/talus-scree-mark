import { startDocumentOcr } from './document-ocr.js';
import { pageTransform } from './markerless-registration.js';
import { requestCandidate, serializeImage } from './cp29/local.js';

// Explicit development inspection; not called by marking or key import.
// Only structural label tokens are passed to the local worker.
export async function inspectScannerKeyGeometry(image,profile,signal){
 signal?.throwIfAborted();
 const page=image.pdfPage,corners=image.pdfCorners;
 if(!page||!corners)return {status:'unresolved',reason:'key-native-page-missing'};
 const matrix=pageTransform(page,corners);
 if(!matrix)return {status:'unresolved',reason:'invalid-key-page-transform'};
 const job=startDocumentOcr(image,matrix,page);
 const cancel=()=>job.terminate();
 signal?.addEventListener('abort',cancel,{once:true});
 try{
  const tokens=await job.result;
  signal?.throwIfAborted();
  return await requestCandidate('inspect-scanner-key-geometry',{profile,image:serializeImage(image),corners,tokens},signal);
 }finally{signal?.removeEventListener('abort',cancel);job.terminate();}
}
