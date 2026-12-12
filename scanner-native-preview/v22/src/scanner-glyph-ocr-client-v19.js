// One local OCR worker for the complete experiment. No expected labels,
// student responses, page metadata or key values enter model inference.
import {glyphAlphabet,glyphCropModes,glyphCrop,glyphEvidence,makePageGlyphSites,attachGlyphShadow,glyphSummary} from './scanner-glyph-ocr-shadow-v19.js';
export function startGlyphResearch(signal){
 const releaseId=document.querySelector('meta[name="scree-release"]')?.content;
 if(!/^[a-f0-9]{24}$/.test(releaseId??''))throw Error('Local glyph model release unavailable');
 const worker=new Worker(new URL('./ocr/glyph-worker-v19.js',import.meta.url),{type:'module'});
 let stopped=false,pending=null,timer=null;
 const close=()=>{if(stopped)return;stopped=true;clearTimeout(timer);signal.removeEventListener('abort',close);worker.terminate();const p=pending;pending=null;p?.reject(Error('Local glyph research stopped'));};
 signal.addEventListener('abort',close,{once:true});if(signal.aborted)close();
 worker.onerror=close;
 worker.onmessage=({data})=>{if(!pending)return;const p=pending;pending=null;clearTimeout(timer);if(data?.error||!Array.isArray(data?.reads)||data.reads.length!==p.n){p.reject(Error('Local glyph OCR unavailable'));close();return;}p.resolve(data.reads);};
 async function read(entries,progress){
  for(let i=0;i<entries.length;i+=12){
   signal.throwIfAborted();if(stopped)throw Error('Glyph worker stopped');
   const chunk=entries.slice(i,i+12),crops=chunk.map(e=>e.crop);
   const reads=await new Promise((resolve,reject)=>{pending={resolve,reject,n:crops.length};timer=setTimeout(close,60000);try{worker.postMessage({releaseId,crops},crops.map(c=>c.pixels.buffer));}catch{close();}});
   for(let j=0;j<chunk.length;j++)chunk[j].result=glyphEvidence(chunk[j].expected,reads[j]);
   progress?.(Math.min(entries.length,i+12),entries.length);
  }
 }
 return {read,close};
}
function syntheticGlyph(symbol,font,level){
 // Render directly at small source resolution, rather than supply the
 // recognizer a clean high-resolution character. All labels are synthetic.
 const size=32,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d',{willReadFrequently:true}),x=16,y=16,r=9;
 g.fillStyle='#fff';g.fillRect(0,0,size,size);
 g.strokeStyle='#222';g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
 g.font='14px '+font;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#222';g.fillText(symbol,x,y+.5);
 if(level>0){g.fillStyle='rgba(20,20,20,'+level+')';g.beginPath();g.arc(x,y,r*.83,0,Math.PI*2);g.fill();}
 const rgba=g.getImageData(0,0,size,size).data,values=new Uint8Array(size*size);
 for(let i=0;i<values.length;i++)values[i]=rgba[i*4];
 return {gray:{width:size,height:size,values},region:{x,y,radius:r}};
}
export async function runSyntheticGlyphResearch(job,progress){
 const entries=[];
 for(const font of ['Arial','Times New Roman'])for(const level of [0,.35,.85])for(const symbol of glyphAlphabet){
  const {gray,region}=syntheticGlyph(symbol,font,level);
  for(const mode of glyphCropModes)entries.push({font,level,mode,expected:symbol,crop:glyphCrop(gray,region,mode)});
 }
 await job.read(entries,progress);
 const groups=new Map();
 for(const e of entries){
  const kind=/^[0-9]$/.test(e.expected)?'digit':'letter',k=[e.font,e.level,e.mode,kind].join(':');
  const a=groups.get(k)??{font:e.font,level:e.level,mode:e.mode,kind,total:0,match:0,other:0,empty:0,strongMatch:0,scoreSum:0,scoreCount:0};
  const v=e.result;a.total++;a[v.status==='match'?'match':v.status==='empty'?'empty':'other']++;a.strongMatch+=Number(v.status==='match'&&v.score>=.80);if(Number.isFinite(v.score)){a.scoreSum+=v.score;a.scoreCount++;}groups.set(k,a);
 }
 return [...groups.values()];
}
export async function runPageGlyphResearch(job,image,profile,observation,progress){
 const sites=makePageGlyphSites(image,profile,observation),entries=[];
 for(const s of sites){s.ocr={};for(const mode of glyphCropModes){const crop=s.crops[mode];if(crop)entries.push({site:s,mode,expected:s.symbol,crop});}}
 await job.read(entries,progress);
 for(const e of entries)e.site.ocr[e.mode]=e.result;
 const result=attachGlyphShadow(observation,sites);
 return {observation:result,summary:glyphSummary(sites)};
}
