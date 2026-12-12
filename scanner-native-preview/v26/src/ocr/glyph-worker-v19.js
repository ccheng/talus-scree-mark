// Dedicated v19 glyph research worker; local pinned OCR model, no text export.
import {loadTiny,readTinyGlyphBatch} from './tiny-engine.js';
let loading;
self.onmessage=async({data})=>{
 try{
  if(!/^[a-f0-9]{24}$/.test(data?.releaseId??''))throw Error('Invalid local release');
  await (loading??=loadTiny({scanner:true,releaseId:data.releaseId,recognitionOnly:true}));
  const t=performance.now(),reads=await readTinyGlyphBatch(data.crops);
  self.postMessage({reads,ms:performance.now()-t});
 }catch{self.postMessage({error:'glyph-ocr-unavailable'});}
};
