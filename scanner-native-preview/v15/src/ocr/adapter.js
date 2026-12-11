// Interchangeable blank-authoring OCR; no dependency from student grading.
import {startMirageAdvice} from '../mirage/client.js';
import {startTinyAdvice} from './tiny-client.js';
export const authoringBackend='mirage'; // Preview builder selects the experimental backend.
export function startAuthoringAdvice(image,matrix,region){
 return authoringBackend==='tiny'?startTinyAdvice(image,matrix,region):startMirageAdvice(image,matrix,region);
}
