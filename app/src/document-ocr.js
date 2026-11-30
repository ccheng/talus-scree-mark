// Offline general OCR adapter. Runtime URLs are all exact same-origin assets.
import {rectifiedRegion} from './psa-nr-discovery.js';
import {semanticTokens} from './document-semantics.js';
import {project} from './projective.js';
// Load with the ordinary app module graph, including on offline reopen.
import '../assets/document-ocr/tesseract.min.js';
const asset=name=>new URL('../assets/document-ocr/'+name,import.meta.url).href;
export function startDocumentOcr(image,matrix,page,{timeout=15000,onDiagnostic=()=>{}}={}){
 let worker,canceled=false,timer,finish,stage='library';
 const terminate=()=>{canceled=true;clearTimeout(timer);worker?.terminate().catch(()=>{});finish?.([]);};
 const result=new Promise(resolve=>{
  finish=resolve;timer=setTimeout(terminate,timeout);
  (async()=>{
   try{
    if(!matrix||typeof document==='undefined')return [];
    if(canceled)return [];
    const api=globalThis.Tesseract;if(!api?.createWorker)throw Error('Local OCR unavailable');
    const scale=Math.min(2.7,2200/Math.max(page.width,page.height),Math.sqrt(3_000_000/(page.width*page.height)));
    const region={x:0,y:0,width:page.width,height:page.height};
    const {pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
    stage='worker-initialization';
    worker=await api.createWorker('eng',1,{workerPath:asset('worker.min.js'),corePath:asset('tesseract-core-lstm.wasm.js'),langPath:asset(''),workerBlobURL:false,gzip:true,cacheMethod:'none'});
    if(canceled){await worker.terminate();return [];}
    stage='parameters';
    await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:String(Math.round(72*scale)),preserve_interword_spaces:'1'});
    // Send lossless grayscale PGM bytes directly. Avoid the browser-specific
    // canvas-to-Blob decode/encode path (especially offline WebKit).
    stage='recognition';
    const header=new TextEncoder().encode('P5\n'+width+' '+height+'\n255\n');
    const raster=new Uint8Array(header.length+pixels.length);raster.set(header);raster.set(pixels,header.length);
    {
     const {data}=await worker.recognize(raster,{}, {blocks:true,text:false});
     if(canceled)return [];
     const lines=(data.blocks??[]).flatMap(b=>b.paragraphs??[]).flatMap(p=>p.lines??[]).map(l=>({words:(l.words??[]).map(w=>({text:w.text,confidence:w.confidence,bounds:{x:w.bbox.x0/scale,y:w.bbox.y0/scale,width:(w.bbox.x1-w.bbox.x0)/scale,height:(w.bbox.y1-w.bbox.y0)/scale}}))}));
     return semanticTokens(lines);
    }
   }catch(error){onDiagnostic({stage,status:'unavailable',name:error?.name??'Error'});return [];}finally{clearTimeout(timer);if(worker&&!canceled)await worker.terminate().catch(()=>{});}
  })().then(tokens=>resolve(tokens??[]),()=>resolve([]));
 });
 return {result,terminate};
}
export async function documentSourceEvidence(image,matrix,profile,signal){
 if(!matrix||(profile.documentReferences??[]).length<6||signal?.aborted)return [];
 const job=startDocumentOcr(image,matrix,profile.page);
 const abort=()=>job.terminate();signal?.addEventListener('abort',abort,{once:true});
 try{
  const tokens=await job.result;if(signal?.aborted)return [];
  return tokens.flatMap(t=>{const p=project(matrix,t.bounds.x+t.bounds.width/2,t.bounds.y+t.bounds.height/2);return p?[{key:t.key,x:p.x,y:p.y}]:[];});
 }finally{signal?.removeEventListener('abort',abort);}
}
