// Offline general OCR adapter. Runtime URLs are all exact same-origin assets.
import {rectifiedRegion} from './psa-nr-discovery.js';
import {semanticTokens} from './document-semantics.js';
import {project} from './projective.js';
// Pinned executable/model digests from the vendored provenance manifest.
const ocrDigests=Object.freeze({"worker.min.js":"38645599043239c0eb6db08a6504a92dcdc292200535f3e9339cd77c4443b842","tesseract-core-lstm.wasm.js":"775a35df6f2ae100e02609443e6bd5cafcd07983dd6175454ca4a432a7730687","eng.traineddata.gz":"45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91"});

// Load with the ordinary app module graph, including on offline reopen.
import '../assets/document-ocr/tesseract.min.js';
const asset=name=>new URL('../assets/document-ocr/'+name,import.meta.url).href;
// WebKit may reject a newly created classic worker URL while offline even
// when the service worker has cached it. Construct the worker from exact,
// release-verified cached assets instead. No fetched text is ever executed.
async function cachedAsset(name){
 const scope=new URL('../',import.meta.url).href;
 const releaseId=document.querySelector('meta[name="scree-release"]')?.content;
 if(!/^[a-f0-9]{24}$/.test(releaseId??''))throw Error('OCR release unavailable');
 const cache=await caches.open('scree-mark-shell:'+scope+':'+releaseId);
 const response=await cache.match(asset(name));
 if(!response?.ok)throw Error('OCR asset not cached');
 const bytes=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==ocrDigests[name])throw Error('OCR asset integrity failed');
 return bytes;
}
async function localWorkerUrl(){
 const [core,worker,language]=await Promise.all(['tesseract-core-lstm.wasm.js','worker.min.js','eng.traineddata.gz'].map(cachedAsset));
 const data=new Uint8Array(language);
 let encoded='';
 // Encode bounded chunks; nonfinal chunks are multiples of three.
 for(let i=0;i<data.length;i+=24576)encoded+=btoa(String.fromCharCode(...data.subarray(i,i+24576)));
 const languageUrl=asset('eng.traineddata.gz');
 const bootstrap='self.fetch=async function(input){if(String(input)!=='+JSON.stringify(languageUrl)+')throw Error("OCR network disabled");return new Response(Uint8Array.from(atob('+JSON.stringify(encoded)+'),c=>c.charCodeAt(0)));};\n';
 return URL.createObjectURL(new Blob([bootstrap,core,'\n;self.TesseractCore=TesseractCore;\n',worker],{type:'text/javascript'}));
}
export function startDocumentOcr(image,matrix,page,{timeout=15000,onDiagnostic=()=>{}}={}){
 let worker,workerUrl,canceled=false,timer,finish,stage='library';
 const terminate=()=>{canceled=true;clearTimeout(timer);worker?.terminate().catch(()=>{});if(workerUrl)URL.revokeObjectURL(workerUrl);finish?.([]);};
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
    stage='verified-assets';
    workerUrl=await localWorkerUrl();
    if(canceled){URL.revokeObjectURL(workerUrl);return [];}
    stage='worker-initialization';
    worker=await api.createWorker('eng',1,{workerPath:workerUrl,corePath:asset('tesseract-core-lstm.wasm.js'),langPath:asset(''),workerBlobURL:false,gzip:true,cacheMethod:'none'});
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
   }catch(error){onDiagnostic({stage,status:'unavailable',name:error?.name??'Error'});return [];}finally{clearTimeout(timer);if(worker&&!canceled)await worker.terminate().catch(()=>{});if(workerUrl)URL.revokeObjectURL(workerUrl);}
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
