import { startDocumentOcr } from './document-ocr.js';
import { startTinyBatch } from './ocr/tiny-batch.js';
import { semanticTokens } from './document-semantics.js';
import { pageTransform } from './markerless-registration.js';
import { semanticMetrics,reconcileScannerSemantics } from './scanner-spatial-semantics.js';

function word(t,region){
 const b=t.bbox;
 if(!Array.isArray(b)||b.length!==4||!b.every(v=>Number.isFinite(v)&&v>=0&&v<=1000)||!Number.isFinite(t.score)||b[2]<=b[0]||b[3]<=b[1])return null;
 return {text:t.string,confidence:t.score*100,bounds:{x:region.x+b[0]*region.width/1000,y:region.y+b[1]*region.height/1000,width:(b[2]-b[0])*region.width/1000,height:(b[3]-b[1])*region.height/1000}};
}
// Tiny detects regions, not necessarily whole words on a common line.
// Merge only nearby, horizontally ordered allowlisted fragments.
export function tinyScannerTokens(reads){
 const out=[];
 for(const r of reads){
  const words=r.text.map(t=>word(t,r.region)).filter(Boolean).sort((a,b)=>a.bounds.y-b.bounds.y||a.bounds.x-b.bounds.x);
  const lines=[];
  for(const w of words){
   const b=w.bounds,cy=b.y+b.height/2;
   let line=lines.find(l=>Math.abs(cy-l.cy)<=Math.max(1,Math.min(b.height,l.h)*.45));
   if(!line){line={cy,h:b.height,words:[]};lines.push(line);}
   line.words.push(w);
  }
  // Preserve isolated words as well as adjacent phrases; do not join distant
  // tokens just because their baselines happen to coincide.
  for(const l of lines){
   l.words.sort((a,b)=>a.bounds.x-b.bounds.x);
   let group=[];
   for(const w of l.words){
    const prev=group.at(-1),gap=prev?w.bounds.x-prev.bounds.x-prev.bounds.width:0;
    if(prev&&gap>Math.max(8,2.5*Math.max(w.bounds.height,prev.bounds.height))){out.push(...semanticTokens([{words:group}]));group=[];}
    group.push(w);
   }
   if(group.length)out.push(...semanticTokens([{words:group}]));
  }
 }
 return out.filter((t,i)=>!out.slice(0,i).some(q=>q.key===t.key&&Math.hypot(q.bounds.x+q.bounds.width/2-t.bounds.x-t.bounds.width/2,q.bounds.y+q.bounds.height/2-t.bounds.y-t.bounds.height/2)<2)).slice(0,240);
}
function cropCandidate(c,page){
 const p=c.seed.points,pitch=(p.at(-1).x-p[0].x)/(p.length-1);
 const x=Math.max(0,p[0].x-4*pitch),y=Math.max(0,Math.min(...p.map(q=>q.y))-.8*pitch);
 const X=Math.min(page.width,p.at(-1).x+1.5*pitch),Y=Math.min(page.height,Math.max(...p.map(q=>q.y))+.8*pitch);
 return {x,y,width:X-x,height:Y-y};
}
export async function readScannerSemantics(image,consensus,signal,progress,diagnostics){
 const page=image.pdfPage,matrix=pageTransform(page,image.pdfCorners),readers=[];
 if(!matrix)return readers;
 const run=async(name,start,decode)=>{
  signal.throwIfAborted();progress('Checking printed layout with '+name+'…');
  let job,abort,unavailable=false;
  const t=performance.now();
  try{
   job=start(()=>{unavailable=true;});
   abort=()=>job.terminate();
   signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
   const value=await job.result;signal.throwIfAborted();
   const decoded=decode(value),tokens=decoded.tokens??decoded;
   readers.push({name,status:unavailable?'unavailable':tokens.length?'ok':'empty',tokens,fullPage:decoded.fullPage??tokens,ms:performance.now()-t});
  }catch(error){signal.throwIfAborted();readers.push({name,status:'unavailable',tokens:[],fullPage:[],ms:performance.now()-t});}
  finally{if(abort)signal.removeEventListener('abort',abort);job?.terminate();}
 };
 const items=consensus.items??consensus.blocks?.flatMap(b=>b.items)??[],pending=consensus.pending??[];
 await run('Tesseract',onDiagnostic=>startDocumentOcr(image,matrix,page,{timeout:20000,onDiagnostic}),v=>v??[]);
 // Same original image and coordinate system; full-page control plus at
 // most four small unresolved row crops. No key values or free-form text
 // enter the diagnostic projection.
 const requests=[{id:'document',role:'document',mode:'full',scanner:true,region:{x:0,y:0,width:page.width,height:page.height}},
 ...pending.slice(0,4).map((c,i)=>({id:'candidate-'+i,role:'candidate',mode:'full',scanner:true,region:cropCandidate(c,page)}))];
 await run('Tiny OCR',()=>startTinyBatch(image,matrix,requests),v=>({tokens:tinyScannerTokens(v),fullPage:tinyScannerTokens(v.slice(0,1))}));
 const result=reconcileScannerSemantics({items,pending},readers);
 diagnostics?.ocr({readers:readers.map(r=>({name:r.name,status:r.status,ms:r.ms,...semanticMetrics(r.tokens,items,pending),fullPage:semanticMetrics(r.fullPage,items,pending)})),
  headingAgreements:result.headingAgreements,numberAgreements:result.numberAgreements,headerAgreements:result.headerAgreements,conflicts:result.conflicts,semanticDiscarded:result.discarded,singleReaderDiscarded:result.singleReaderDiscarded,gates:result.gates});
 return readers;
}
