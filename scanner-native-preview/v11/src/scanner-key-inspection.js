import {readScannerSemantics} from './scanner-ocr.js';
import { pageTransform } from './markerless-registration.js';
import { requestCandidate, serializeImage } from './cp29/local.js';

// Explicit development inspection; not called by marking or key import.
// Only structural label tokens are passed to the local worker.
export async function inspectScannerKeyGeometry(image,profile,signal,diagnostics,progress=()=>{}){
 signal?.throwIfAborted();
 const page=image.pdfPage,corners=image.pdfCorners;
 if(!page||!corners)return {status:'unresolved',reason:'key-native-page-missing'};
 const matrix=pageTransform(page,corners);
 if(!matrix)return {status:'unresolved',reason:'invalid-key-page-transform'};
 // Use the same local OCR backends as student discovery, without mixing
 // their metrics into the student report. Retain Tesseract's successful
 // NR labels; Tiny is an independent source for MC identity verification.
 const readers=await readScannerSemantics(image,{items:[],pending:[]},signal,progress);
 signal?.throwIfAborted();
 const t=readers.find(r=>r.name==='Tesseract'),tiny=readers.find(r=>r.name==='Tiny OCR');
 const tokens=t?.tokens?.some(v=>/^nr:/.test(v.key))?t.tokens:tiny?.tokens??[];
 diagnostics?.keyOcr({status:t?.status,tokens:t?.tokens?.length,nrLabels:t?.tokens?.filter(v=>/^nr:/.test(v.key)).length,readers:readers.map(r=>({name:r.name,status:r.status,ms:r.ms,tokens:r.tokens.length,nrLabels:r.tokens.filter(v=>/^nr:/.test(v.key)).length,numbers:r.tokens.filter(v=>/^number:/.test(v.key)).length}))});
 return requestCandidate('inspect-scanner-key-geometry',{profile,image:serializeImage(image),corners,tokens,readers:readers.map(r=>({name:r.name,status:r.status,tokens:r.tokens}))},signal);
}
