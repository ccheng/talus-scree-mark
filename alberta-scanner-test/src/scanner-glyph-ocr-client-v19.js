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
 async function readRaw(crops,progress){
  const results=[];
  for(let i=0;i<crops.length;i+=12){
   signal.throwIfAborted();if(stopped)throw Error('Glyph worker stopped');
   const part=crops.slice(i,i+12);
   const reads=await new Promise((resolve,reject)=>{pending={resolve,reject,n:part.length};timer=setTimeout(close,60000);try{worker.postMessage({releaseId,crops:part},part.map(c=>c.pixels.buffer));}catch{close();}});
   results.push(...reads);progress?.(Math.min(crops.length,i+12),crops.length);
  }
  return results;
 }
 async function read(entries,progress){
  for(let i=0;i<entries.length;i+=12){
   signal.throwIfAborted();if(stopped)throw Error('Glyph worker stopped');
   const chunk=entries.slice(i,i+12),crops=chunk.map(e=>e.crop);
   const reads=await new Promise((resolve,reject)=>{pending={resolve,reject,n:crops.length};timer=setTimeout(close,60000);try{worker.postMessage({releaseId,crops},crops.map(c=>c.pixels.buffer));}catch{close();}});
   for(let j=0;j<chunk.length;j++)chunk[j].result=glyphEvidence(chunk[j].expected,reads[j]);
   progress?.(Math.min(entries.length,i+12),entries.length);
  }
 }
 return {read,readRaw,close};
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


// Same 38x38 local pose samples as the handwritten digit CNN, quantized
// to 8-bit grayscale. No expected answer or printed glyph enters inference.
export function tinyHandCrop(paper,enhanced=false){
 if(!(paper instanceof Uint8Array)||paper.length!==38*38)return null;
 const sorted=Array.from(paper).sort((a,b)=>a-b),background=sorted[Math.floor(sorted.length*.9)],dark=sorted[Math.floor(sorted.length*.02)];
 // A blank requires positive low-ink evidence, not just an empty OCR string.
 const inkPixels=paper.reduce((n,v)=>n+Number(background-v>=9),0);
 const blankEvidence=background>=180&&inkPixels<=2&&background-sorted[0]<=18;
 const span=Math.max(24,background-dark);
 const pixels=enhanced?Uint8Array.from(paper,v=>Math.round(255*(1-Math.max(0,Math.min(1,(background-v)/span))))):new Uint8Array(paper);
 return {crop:{pixels,width:38,height:38},blankEvidence};
}
export function tinyHandResult(result,blankEvidence){
 const score=Number.isFinite(result?.score)&&result.score>=0&&result.score<=1?result.score:null;
 if(result?.status==='empty')return {label:blankEvidence?'blank':null,confidence:score,status:blankEvidence?'blank-evidence':'empty-uncertain'};
 if(result?.status==='glyph'&&typeof result.glyph==='string'&&/^[0-9.]$/.test(result.glyph)&&score!==null)return {label:result.glyph,confidence:score,status:'glyph'};
 return {label:null,confidence:score,status:result?'other':'unavailable'};
}
// Consume and erase all crop bytes before any observation can enter the
// ordinary evidence, diagnostics or grading paths. Failures remain advisory.
export async function readPageTinyHandwriting(job,observation,progress){
 const entries=[],rows=[],byId=new Map(),rowById=new Map();
 const clean={...observation,items:observation.items.map(i=>{
  const source=i.handwritingObservation;if(!source)return i;
  const {tinyPapers,...rest}=source;
  const tinySlots=Array.from({length:4},(_,j)=>Array.from({length:4},(_,k)=>{
   const q=tinyHandCrop(tinyPapers?.[j]?.[k%2],k>=2);
   if(q&&job)entries.push({id:i.id,j,k,...q});
   return null;
  }));
  byId.set(i.id,tinySlots);
  const spatialBlank=Array.from({length:4},(_,j)=>[0,1].map(k=>handBlankSpatial(tinyPapers?.[j]?.[k])));
  const tinyRows=[null,null];rowById.set(i.id,tinyRows);
  for(let k=0;k<2;k++){const crop=tinyHandRow(Array.from({length:4},(_,j)=>tinyPapers?.[j]?.[k]));if(job&&crop)rows.push({id:i.id,k,crop});}
  return {...i,handwritingObservation:{...rest,tinySlots,spatialBlank,tinyRows}};
 })};
 let failed=false;
 if(entries.length){
  try{
   const reads=await job.readRaw(entries.map(e=>e.crop),progress);
   if(reads.length!==entries.length)throw Error('Handwriting OCR result count');
   entries.forEach((e,n)=>{byId.get(e.id)[e.j][e.k]=tinyHandResult(reads[n],e.blankEvidence);});
  }catch{failed=true;}
 }
 if(rows.length&&!failed){
  try{const reads=await job.readRaw(rows.map(e=>e.crop),progress);if(reads.length!==rows.length)throw Error('Handwriting row count');rows.forEach((e,n)=>{rowById.get(e.id)[e.k]=safeHandRowResult(reads[n]);});}catch{failed=true;}
 }
 return {observation:clean,failed};
}

// Spatial blank control: robust interior background, no coherent dark stroke.
// Keep the v31 blank gate frozen for its original readers.
export function handBlankSpatial(paper){
 if(!(paper instanceof Uint8Array)||paper.length!==1444)return false;
 const values=Array.from(paper).sort((a,b)=>a-b),bg=values[Math.floor(values.length*.9)];
 if(bg<180)return false;
 const weak=new Uint8Array(1444);let strong=0,weakCount=0;
 for(let i=0;i<1444;i++){const d=bg-paper[i];weak[i]=Number(d>=10);weakCount+=weak[i];strong+=Number(d>=25);}
 if(strong>0||weakCount>18)return false;
 // Reject even a small contiguous faint stroke or dot.
 for(let y=0;y<38;y++)for(let x=0;x<38;x++){
  const i=y*38+x;if(!weak[i])continue;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&x+dx>=0&&x+dx<38&&y+dy>=0&&y+dy<38&&weak[i+dy*38+dx])return false;
 }
 return true;
}
export function tinyHandRow(papers){
 if(!Array.isArray(papers)||papers.length!==4)return null;
 const parts=papers.map(p=>tinyHandCrop(p,true));if(parts.some(p=>!p))return null;
 const width=164,height=38,pixels=new Uint8Array(width*height).fill(255);
 for(let j=0;j<4;j++)for(let y=0;y<38;y++)pixels.set(parts[j].crop.pixels.subarray(y*38,y*38+38),y*width+j*42);
 return {pixels,width,height,sequence:true};
}
export function safeHandRowResult(r){
 return {sequence:r?.status==='sequence'&&typeof r.sequence==='string'&&/^[0-9.]{1,4}$/.test(r.sequence)?r.sequence:null,confidence:Number.isFinite(r?.score)&&r.score>=0&&r.score<=1?r.score:null};
}

// The teacher-confirmed field is trimmed by the UI. Restore trailing
// blank columns before physical transcription comparison; compare numerical
// equivalence separately using the application's actual grading normalizer.
export function keyHandwritingComparison(prediction,confirmed,item,normalize){
 if(typeof prediction!=='string'||typeof confirmed!=='string'||!item||typeof normalize!=='function')return 'review';
 const a=normalize(item,prediction),b=normalize(item,confirmed);
 if(a.status!=='valid'||b.status!=='valid')return 'review';
 if(prediction.padEnd(4,' ')===confirmed.padEnd(4,' '))return 'exact';
 return a.value===b.value?'equivalentOnly':'incorrect';
}
export function auditKeyHandwriting(items,answers,template,normalize){
 const names=['handwritingPoseA','handwritingPoseB','handwritingRelaxedConsensus','handRowFusionTwo','handRowFusionOne','tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB','tinyHandEnhancedConsensus','handFusionTwo','handFusionOne','handFusionSpatial','tinyHandRowA','tinyHandRowB'];
 const out=Object.fromEntries(names.map(n=>[n,{items:0,exact:0,equivalentOnly:0,numericExact:0,incorrect:0,review:0}]));
 const fallback={kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))};
 const itemFor=i=>template?.items?.find(t=>t.id===i.id)??fallback;
 // Backward-compatible default for isolated callers; production passes normalizeAnswer.
 const norm=normalize??((item,s)=>{if(typeof s!=='string'||s.length>4||!/^(?:0|[1-9][0-9]*)(?:\\.[0-9]+)? *$/.test(s)||[...s.trimEnd()].some((v,j)=>!item.slots[j]?.includes(v)))return {status:'invalid'};const [whole,frac='']=s.trimEnd().split('.'),tail=frac.replace(/0+$/,'');return {status:'valid',value:tail?whole+'.'+tail:whole};});
 const slots=Object.fromEntries(['cnnA','cnnB','tinyA','tinyB','tinyEnhancedA','tinyEnhancedB'].map(n=>[n,{digitExact:0,digitMismatch:0,digitReview:0,dotExact:0,dotMismatch:0,dotReview:0,blankExact:0,blankMismatch:0,blankReview:0}]));
 for(const i of items){const value=answers[i.id];if(norm(itemFor(i),value).status!=='valid')continue;const expected=value.padEnd(4,' ');
  for(let j=0;j<4;j++){const s=i.handwritingShadow?.poseSlots?.[j],want=expected[j],kind=want===' '?'blank':want==='.'?'dot':'digit';
   const cnn=k=>{const p=s?.poses?.[k],label=p?.label;return label==='blank'&&p.confidence>=.85?' ':typeof label==='string'&&/^[0-9.]$/.test(label)&&p.confidence>=(label==='.'?.8:.65)?label:null;};
   const tiny=k=>{const p=s?.tiny?.[k];return p?.status==='blank-evidence'?' ':p?.status==='glyph'&&p.confidence>=.8?p.label:null;};
   for(const [n,v] of [['cnnA',cnn(0)],['cnnB',cnn(1)],['tinyA',tiny(0)],['tinyB',tiny(1)],['tinyEnhancedA',tiny(2)],['tinyEnhancedB',tiny(3)]]){
    slots[n][kind+(v===null?'Review':v===want?'Exact':'Mismatch')]++;
   }
  }
 }
 out.slots=slots;
 for(const i of items)for(const n of names){
  const a=out[n],r=i.handwritingShadow?.variants?.[n];a.items++;
  const result=r?.status!=='single'||r.review?'review':keyHandwritingComparison(r.rawText,answers[i.id],itemFor(i),norm);
  a[result]++;if(result==='exact'||result==='equivalentOnly')a.numericExact++;
 }
 return out;
}
