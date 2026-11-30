// Offline general OCR adapter. Runtime URLs are all exact same-origin assets.
import {rectifiedRegion} from './psa-nr-discovery.js';
import {semanticTokens} from './document-semantics.js';
import {project} from './projective.js';
let library;
const asset=name=>new URL('../assets/document-ocr/'+name,import.meta.url).href;
export function startDocumentOcr(image,matrix,page,{timeout=15000}={}){
 let worker,canceled=false,timer,finish;
 const terminate=()=>{canceled=true;clearTimeout(timer);worker?.terminate().catch(()=>{});finish?.([]);};
 const result=new Promise(resolve=>{
  finish=resolve;timer=setTimeout(terminate,timeout);
  (async()=>{
   try{
    if(!matrix||typeof document==='undefined')return [];
    library??=import('../assets/document-ocr/tesseract.min.js');
    await library;
    if(canceled)return [];
    const api=globalThis.Tesseract;if(!api?.createWorker)throw Error('Local OCR unavailable');
    const scale=Math.min(2.7,2200/Math.max(page.width,page.height),Math.sqrt(3_000_000/(page.width*page.height)));
    const region={x:0,y:0,width:page.width,height:page.height};
    const {pixels,width,height}=rectifiedRegion(image,matrix,region,scale);
    worker=await api.createWorker('eng',1,{workerPath:asset('worker.min.js'),corePath:asset('tesseract-core-lstm.wasm.js'),langPath:asset(''),workerBlobURL:false,gzip:true,cacheMethod:'none'});
    if(canceled){await worker.terminate();return [];}
    await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:String(Math.round(72*scale)),preserve_interword_spaces:'1'});
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),rgba=ctx.createImageData(width,height);
    for(let i=0;i<pixels.length;i++){const k=i*4;rgba.data[k]=rgba.data[k+1]=rgba.data[k+2]=pixels[i];rgba.data[k+3]=255;}
    ctx.putImageData(rgba,0,0);
    try{
     const {data}=await worker.recognize(canvas,{}, {blocks:true,text:false});
     if(canceled)return [];
     const lines=(data.blocks??[]).flatMap(b=>b.paragraphs??[]).flatMap(p=>p.lines??[]).map(l=>({words:(l.words??[]).map(w=>({text:w.text,confidence:w.confidence,bounds:{x:w.bbox.x0/scale,y:w.bbox.y0/scale,width:(w.bbox.x1-w.bbox.x0)/scale,height:(w.bbox.y1-w.bbox.y0)/scale}}))}));
     return semanticTokens(lines);
    }finally{canvas.width=canvas.height=1;}
   }catch{return [];}finally{clearTimeout(timer);if(worker&&!canceled)await worker.terminate().catch(()=>{});}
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
