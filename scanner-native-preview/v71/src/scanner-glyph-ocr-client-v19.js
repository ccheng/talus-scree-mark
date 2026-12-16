// One local OCR worker for the complete experiment. No expected labels,
// student responses, page metadata or key values enter model inference.
import {glyphAlphabet,glyphCropModes,glyphCrop,glyphEvidence,makePageGlyphSites,attachGlyphShadow,glyphSummary} from './scanner-glyph-ocr-shadow-v19.js';
import { normalizeAnswer } from './grading.js';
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

// Shadow only: tight centering and bounded upscaling of a verified interior
// glyph. Keep small/dot-like or edge-touching strokes out of this experiment.
export function centeredHandCrop(paper){
 const q=tinyHandCrop(paper,true);if(!q||q.blankEvidence)return null;
 const p=q.crop.pixels,points=[];
 for(let y=0;y<38;y++)for(let x=0;x<38;x++)if(p[y*38+x]<190)points.push([x,y]);
 if(points.length<12)return null;
 const xs=points.map(v=>v[0]),ys=points.map(v=>v[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=x1-x0+1,h=y1-y0+1;
 if(x0<2||y0<2||x1>35||y1>35||h<9||w<2)return null;
 const scale=Math.min(1.8,28/Math.max(w,h)),cx=(x0+x1)/2,cy=(y0+y1)/2;
 if(scale<.8)return null;
 const pixels=new Uint8Array(1444).fill(255);
 for(let y=0;y<38;y++)for(let x=0;x<38;x++){const sx=Math.round(cx+(x-18.5)/scale),sy=Math.round(cy+(y-18.5)/scale);if(sx>=0&&sx<38&&sy>=0&&sy<38)pixels[y*38+x]=p[sy*38+sx];}
 return {pixels,width:38,height:38};
}

export async function readPageTinyHandwriting(job,observation,progress,centerJob=null,{extendedResearch=true,experimentalJob=centerJob}={}){
 const entries=[],rows=[],haloEntries=[],centerEntries=[],boundaryEntries=[],boundaryRows=[],stripEntries=[],byId=new Map(),rowById=new Map(),haloById=new Map(),centerById=new Map(),boundaryById=new Map(),boundaryRowById=new Map(),stripById=new Map();
 const clean={...observation,items:observation.items.map(i=>{
  const source=i.handwritingObservation;if(!source)return i;
  const {tinyPapers,haloPapers,boundaryPapers,wholeStrips,inkInspection,...rest}=source;
  const tinySlots=Array.from({length:4},(_,j)=>Array.from({length:4},(_,k)=>{
   const q=tinyHandCrop(tinyPapers?.[j]?.[k%2],k>=2);
   if(q&&job)entries.push({id:i.id,j,k,...q});
   return null;
  }));
  byId.set(i.id,tinySlots);
  const haloTiny=Array.from({length:4},(_,j)=>[0,1].map(k=>{const q=tinyHandCrop(haloPapers?.[j]?.[k],true);if(q&&job)haloEntries.push({id:i.id,j,k,...q});return null;}));haloById.set(i.id,haloTiny);
  const centeredTiny=Array.from({length:4},(_,j)=>[0,1].map(k=>{const crop=experimentalJob&&extendedResearch?centeredHandCrop(tinyPapers?.[j]?.[k]):null;if(experimentalJob&&crop)centerEntries.push({id:i.id,j,k,crop});return null;}));centerById.set(i.id,centeredTiny);
  const spatialBlank=Array.from({length:4},(_,j)=>[0,1].map(k=>handBlankSpatial(tinyPapers?.[j]?.[k])));
  const tinyRows=[null,null];rowById.set(i.id,tinyRows);
  for(let k=0;k<2;k++){const crop=tinyHandRow(Array.from({length:4},(_,j)=>tinyPapers?.[j]?.[k]));if(job&&crop)rows.push({id:i.id,k,crop});}
  const boundaryTiny=Array.from({length:4},(_,j)=>[0,1].map(k=>{const q=tinyHandCrop(boundaryPapers?.[j]?.[k],true);if(q&&experimentalJob&&extendedResearch)boundaryEntries.push({id:i.id,j,k,...q});return null;}));boundaryById.set(i.id,boundaryTiny);
  const boundaryRow=[null,null];boundaryRowById.set(i.id,boundaryRow);
  for(let k=0;k<2;k++){const crop=tinyHandRow(Array.from({length:4},(_,j)=>boundaryPapers?.[j]?.[k]));if(crop&&experimentalJob&&extendedResearch)boundaryRows.push({id:i.id,k,crop});}
  const stripReads=Object.fromEntries(['raw','padded','attenuated'].map(mode=>[mode,[null,null]]));stripById.set(i.id,stripReads);
  const stripAcquisition=Object.fromEntries(['raw','padded','attenuated'].map(mode=>[mode,[false,false]]));
  for(const mode of ['raw','padded','attenuated'])for(let k=0;k<2;k++){const q=wholeStrips?.[k]?.[mode];if(q&&q.pixels instanceof Uint8Array&&q.pixels.length===q.width*q.height&&Number.isInteger(q.width)&&Number.isInteger(q.height)&&q.width>=8&&q.width<=192&&q.height>=8&&q.height<=96){stripAcquisition[mode][k]=true;if(centerJob)stripEntries.push({id:i.id,k,mode,crop:{pixels:new Uint8Array(q.pixels),width:q.width,height:q.height,sequence:true,preserveFrame:true},changed:q.changed??0});}}
  return {...i,handwritingObservation:{...rest,tinySlots,spatialBlank,tinyRows,haloTiny,centeredTiny,boundaryTiny,boundaryRow,stripReads,stripAcquisition}};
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
 if(haloEntries.length&&!failed)try{const reads=await job.readRaw(haloEntries.map(e=>e.crop),progress);if(reads.length!==haloEntries.length)throw Error('Halo OCR count');haloEntries.forEach((e,k)=>{haloById.get(e.id)[e.j][e.k]=tinyHandResult(reads[k],e.blankEvidence);});}catch{/* Optional corrected-crop experiment must not change baseline status. */}
 let stripFailed=false;
 if(stripEntries.length)try{const reads=await centerJob.readRaw(stripEntries.map(e=>e.crop),progress);if(reads.length!==stripEntries.length)throw Error('Whole strip OCR count');stripEntries.forEach((e,k)=>{stripById.get(e.id)[e.mode][e.k]=safeStripResult(reads[k],e.changed);});}catch{stripFailed=true;}
 let centeredFailed=false;
 if(centerEntries.length&&!failed&&(!stripFailed||experimentalJob!==centerJob))try{const reads=await experimentalJob.readRaw(centerEntries.map(e=>e.crop),progress);if(reads.length!==centerEntries.length)throw Error('Centered OCR count');centerEntries.forEach((e,k)=>{centerById.get(e.id)[e.j][e.k]=tinyHandResult(reads[k],false);});}catch{centeredFailed=true;}
 let boundaryFailed=false;
 if(experimentalJob&&!failed&&!centeredFailed&&(!stripFailed||experimentalJob!==centerJob))try{
  if(boundaryEntries.length){const reads=await experimentalJob.readRaw(boundaryEntries.map(e=>e.crop),progress);if(reads.length!==boundaryEntries.length)throw Error('Boundary glyph count');boundaryEntries.forEach((e,k)=>{boundaryById.get(e.id)[e.j][e.k]=tinyHandResult(reads[k],e.blankEvidence);});}
  if(boundaryRows.length){const reads=await experimentalJob.readRaw(boundaryRows.map(e=>e.crop),progress);if(reads.length!==boundaryRows.length)throw Error('Boundary row count');boundaryRows.forEach((e,k)=>{boundaryRowById.get(e.id)[e.k]=safeHandRowResult(reads[k]);});}
 }catch{boundaryFailed=true;}
 return {observation:clean,failed,centeredFailed,boundaryFailed,stripFailed};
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
export function safeStripResult(r,changed=0){
 const s=safeHandRowResult(r);
 return {...s,status:['empty','sequence','other'].includes(r?.status)?r.status:'unavailable',length:Number.isInteger(r?.length)&&r.length>=0&&r.length<=32?r.length:null,numericOnly:r?.numericOnly===true,changed:Number.isInteger(changed)&&changed>=0&&changed<=18432?changed:0};
}
export function safeHandRowResult(r){
 const tokens=r?.tokens;
 const valid=Array.isArray(tokens)&&tokens.length<=4&&tokens.map(t=>t?.label).join('')===r.sequence&&
  tokens.every(t=>/^[0-9.]$/.test(t.label)&&Number.isFinite(t.x)&&Number.isFinite(t.score)&&Number.isInteger(t.step)&&Array.isArray(t.scores)&&t.scores.length===11&&t.scores.every(Number.isFinite));
 return {...(valid?{tokens:tokens.map(({label,x,score,step,scores})=>({label,x,score,step,scores}))}:{}),sequence:r?.status==='sequence'&&typeof r.sequence==='string'&&/^[0-9.]{1,4}$/.test(r.sequence)?r.sequence:null,confidence:Number.isFinite(r?.score)&&r.score>=0&&r.score<=1?r.score:null};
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
export function auditKeyHandwriting(items,answers,template,normalize=normalizeAnswer){
 const names=['handwritingPoseA','handwritingPoseB','handwritingRelaxedConsensus','handRowFusionTwo','handRowFusionOne','tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB','tinyHandEnhancedConsensus','handFusionTwo','handFusionOne','handFusionSpatial','tinyHandRowA','tinyHandRowB'];
 const out=Object.fromEntries(names.map(n=>[n,{items:0,exact:0,equivalentOnly:0,numericExact:0,incorrect:0,review:0}]));
 const fallback={kind:'nr',slots:['0123456789','0123456789.','0123456789.','0123456789'].map(s=>Array.from(s))};
 const itemFor=i=>template?.items?.find(t=>t.id===i.id)??fallback;
 const norm=normalize;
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


// Frozen pre-confirmation key experiment. Strict proposal + actual
// bubble states + all four independent-of-bubbles Tiny OCR readings.
// Unknown negatives remain explicit. No existing key decision is mutated.

// v41: localize the veto source without exporting labels or answers.
export function inspectKeyHandVeto(h,word){
 const names=['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB'];
 const rows=['tinyHandRowA','tinyHandRowB'],full=['handwritingPoseA','handwritingPoseB','handwritingRelaxedConsensus'];
 const same=r=>r?.status==='single'&&r.review===false&&r.rawText===word;
 const conflict=r=>r?.review===false&&['single','blank'].includes(r.status)&&r.rawText!==word;
 const result={tinyMissing:0,tinyConflict:0,rowAgree:0,rowConflict:0,cnnFullConflict:0,cnnSlotConflict:0,cnnConsensusConflict:0,cnnConflictWithTinyConsensus:0,poseMissing:0};
 if(typeof word!=='string'||word.length!==4)return result;
 for(const n of names){const r=h?.variants?.[n];if(r?.status!=='single'||r.review!==false)result.tinyMissing++;else if(!same(r))result.tinyConflict++;}
 for(const n of rows){const r=h?.variants?.[n];result.rowAgree+=Number(same(r));result.rowConflict+=Number(conflict(r));}
 for(const n of full)result.cnnFullConflict+=Number(conflict(h?.variants?.[n]));
 const strong=p=>p?.label==='blank'&&p.confidence>=.95?' ':typeof p?.label==='string'&&/^[0-9.]$/.test(p.label)&&p.confidence>=(p.label==='.'?.9219172932330828:.85)?p.label:null;
 for(let j=0;j<4;j++){
  const slot=h?.poseSlots?.[j],labels=(slot?.poses??[]).map(strong);
  if(!slot||labels.length<2||!slot.poses[0]||!slot.poses[1])result.poseMissing++;
  if(labels.some(x=>x!==null&&x!==word[j])){
   result.cnnSlotConflict++;
   if(labels[0]!=null&&labels[0]===labels[1]&&labels[0]!==word[j])result.cnnConsensusConflict++;
   const tiny=slot?.tiny??[];
   if(tiny.length===4&&tiny.every(p=>word[j]===' '?p?.status==='blank-evidence'&&p.label==='blank':p?.status==='glyph'&&p.label===word[j]&&p.confidence>=.80))result.cnnConflictWithTinyConsensus++;
  }
 }
 return result;
}
export function qualifiedCnnArbitration(h,word){
 const v=inspectKeyHandVeto(h,word);
 return Array.isArray(h?.poseSlots)&&h.poseSlots.length===4&&v.poseMissing===0&&v.tinyMissing===0&&v.tinyConflict===0&&v.rowAgree>=1&&v.rowConflict===0&&v.cnnFullConflict===0&&v.cnnSlotConflict>0&&v.cnnSlotConflict===v.cnnConflictWithTinyConsensus;
}
export function summarizeKeyHandVeto(bubbleItems,handItems){
 const hand=new Map((handItems??[]).map(i=>[i.id,i.handwritingShadow])),out={items:0,arbitrationQualified:0};
 for(const i of bubbleItems??[]){if(i.kind!=='nr'||i.nrKeyProposal?.proposed!==true||typeof i.provisionalText!=='string')continue;
  const h=hand.get(i.id),v=inspectKeyHandVeto(h,i.provisionalText);out.items++;for(const [k,n] of Object.entries(v))out[k]=(out[k]??0)+n;
  out.arbitrationQualified+=Number(qualifiedCnnArbitration(h,i.provisionalText));
 }
 return out;
}

export function freezeKeyMultimodal(bubbleItems,handItems,template,geometry,arbitration=null,cnnPolicy='strict'){
 const hand=new Map((handItems??[]).map(i=>[i.id,i])),nr=template.items.filter(i=>i.kind==='nr');
 const gd=geometry?.nr?.diagnostics;
 const supported=geometry?.authorization==='geometry-proposal-only'&&geometry?.nr?.authorization==='geometry-proposal-only'&&gd?.complete===nr.length&&gd?.numbered===nr.length&&gd?.structureSupported===nr.length;
 const items=new Map((bubbleItems??[]).map(i=>[i.id,i]));
 return nr.map(t=>{
  const i=items.get(t.id),h=hand.get(t.id)?.handwritingShadow,trace=i?.nrKeyProposal;
  const out=(reason,rawText=null,unknown=0)=>({id:t.id,reason,rawText,unknown});
  if(!i||!supported||i.kind!=='nr'||i.geometryInferred===true||!Array.isArray(i.nrAudit?.grid)||i.nrAudit.grid.length!==4||i.nrAudit.grid.some((g,j)=>!Array.isArray(g)||g.length!==t.slots[j]?.length||new Set(g).size!==g.length||g.some(c=>!t.slots[j].includes(c))))return out('geometry');
  if(i.status==='multiple'||i.provisionalWrong||trace?.primaryMultiple)return out('primary-multiple');
  if(!i.review&&i.status==='single')return out('already-decisive');
  const word=i.provisionalText;
  if(trace?.proposed!==true||typeof word!=='string'||word.length!==4||normalizeAnswer(t,word).status!=='valid')return out('no-proposal');
  const slots=i.nrAudit?.recoveredMask?.slots;
  if(!Array.isArray(slots)||slots.length!==4)return out('missing-bubble-evidence');
  let unknown=0;
  for(let j=0;j<4;j++){
   const s=slots[j],cs=s?.choices,allowed=t.slots[j];
   if(!Array.isArray(cs)||cs.length!==allowed.length||new Set(cs.map(c=>c.symbol)).size!==cs.length||cs.some(c=>!allowed.includes(c.symbol)||!['filled','unfilled','unknown'].includes(c.state)))return out('missing-bubble-evidence');
   const filled=cs.filter(c=>c.state==='filled'),missing=cs.filter(c=>c.state==='unknown').length;
   if(s.status==='multiple'||filled.length>1)return out('primary-multiple');
   if(filled.length!==Number(word[j]!==' ')||filled.some(c=>c.symbol!==word[j]))return out('bubble-conflict');
   if(missing>Math.floor(cs.length/4))return out('unknown-excess');
   unknown+=missing;
  }
  if(!Number.isSafeInteger(trace.unknown)||unknown!==trace.unknown)return out('missing-bubble-evidence');
  const variants=h?.variants,readers=['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB'];
  if(!variants||!readers.every(n=>variants[n]?.status==='single'&&variants[n]?.review===false))return out('hand-unresolved',null,unknown);
  if(readers.some(n=>variants[n].rawText!==word))return out('hand-conflict',null,unknown);
  // Row and CNN are additional vetoes, never sources of key candidates.
  const localized=cnnPolicy==='localized-shadow'&&qualifiedCnnArbitration(h,word);
  for(const name of cnnPolicy==='consensus'?['tinyHandRowA','tinyHandRowB','handwritingRelaxedConsensus']:['tinyHandRowA','tinyHandRowB','handwritingPoseA','handwritingPoseB','handwritingRelaxedConsensus']){
   const r=variants[name];if(r&&!r.review&&['single','blank'].includes(r.status)&&r.rawText!==word)return out('hand-conflict',null,unknown);
  }
  if(!Array.isArray(h.poseSlots)||h.poseSlots.length!==4)return out('hand-unresolved',null,unknown);
  for(let j=0;j<4;j++){
   const poses=h.poseSlots[j]?.poses??[],strong=p=>p?.label==='blank'&&p.confidence>=.95?' ':typeof p?.label==='string'&&/^[0-9.]$/.test(p.label)&&p.confidence>=(p.label==='.'?.9219172932330828:.85)?p.label:null;
   const labels=poses.map(strong);
   if(localized)continue;
   if(cnnPolicy==='consensus'){if(labels[0]!=null&&labels[0]===labels[1]&&labels[0]!==word[j])return out('hand-conflict',null,unknown);}
   else if(labels.some(x=>x!==null&&x!==word[j]))return out('hand-conflict',null,unknown);
  }
  // A weaker reader's multiple-mark report is still a veto. Do not
  // promote it simply because handwriting and the proposal agree.
  if(trace.controlMultiple!==false){if(trace.controlMultiple!==true||trace.controlConflict!==false||arbitration?.get(t.id)!==true)return out('control-multiple',null,unknown);return out('rival-arbitrated',word,unknown);}
  if(trace.controlConflict!==false)return out('control-conflict',null,unknown);
  return out('corroborated',word,unknown);
 });
}
export function auditKeyMultimodal(frozen,answers,template){
 const reasons=['geometry','primary-multiple','already-decisive','no-proposal','missing-bubble-evidence','bubble-conflict','unknown-excess','hand-unresolved','hand-conflict','control-multiple','control-conflict','corroborated','rival-arbitrated'];
 const out={items:0,candidates:0,exact:0,equivalentOnly:0,numericExact:0,incorrect:0,review:0,unknown:0,fullyObserved:0,reasons:Object.fromEntries(reasons.map(n=>[n,0]))};
 for(const r of frozen){out.items++;if(reasons.includes(r.reason))out.reasons[r.reason]++;
  if(!['corroborated','rival-arbitrated'].includes(r.reason)){out.review++;continue;}
  out.candidates++;out.unknown+=r.unknown;out.fullyObserved+=Number(r.unknown===0);
  const t=template.items.find(i=>i.id===r.id),result=keyHandwritingComparison(r.rawText,answers[r.id],t,normalizeAnswer);
  out[result]++;out.numericExact+=Number(result==='exact'||result==='equivalentOnly');
 }
 return out;
}



export function keyRingPhotometry(gray,matrix,c,project,grayAt){
 if(!c||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0)return null;
 const sample=(u,v)=>{const p=project(matrix,c.x+c.radius*u,c.y+c.radius*v);return p?grayAt(gray,p.x,p.y):NaN;};
 const bg=Array.from({length:24},(_,k)=>sample(1.4*Math.cos(k*Math.PI/12),1.4*Math.sin(k*Math.PI/12))).sort((a,b)=>a-b);
 const ring=Array.from({length:24},(_,k)=>Math.min(...[.85,.95,1.05].map(r=>sample(r*Math.cos(k*Math.PI/12),r*Math.sin(k*Math.PI/12))))).sort((a,b)=>a-b);
 if(![...bg,...ring].every(Number.isFinite)||bg[14]<150)return null;
 const xy=[];for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=36)xy.push([x/8,y/8]);
 const paper=bg[14],contrast=paper-ring[6],interior=[[0,0],[.08,0],[-.08,0],[0,.08],[0,-.08]].map(([dx,dy])=>xy.map(([x,y])=>paper-sample(x+dx,y+dy)));
 return interior.every(p=>p.every(Number.isFinite))?{paper,contrast,interior}:null;
}
const keyPatternAt=(p,contrast)=>p&&Number.isFinite(contrast)&&contrast>=28?p.interior.map(a=>a.map(v=>Math.max(0,Math.min(1,v/contrast)))):null;
export function neighborKeyContrast(target,sites,reach=8){
 if(!target.photo)return null;
 const near=sites.filter(s=>s!==target&&s.id===target.id&&s.state==='unfilled'&&!s.flagged&&s.photo?.contrast>=28&&Math.abs(s.photo.paper-target.photo.paper)<=20&&Math.hypot(s.x-target.x,s.y-target.y)<=reach*target.radius).sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)).slice(0,8);
 if(near.length<4||new Set(near.map(s=>s.j)).size<2)return null;
 const a=near.map(s=>s.photo.contrast).sort((a,b)=>a-b),m=(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
 if(a.at(-1)-a[0]>.25*m)return null;
 return m;
}
export function qualifyUnknownKeyPatternsV46(sites){
 const trace={weak:0,normalizer:0,heldTested:0,heldPassed:0,heldPositive:0,heldNegative:0,inkTested:0,inkPassed:0,inkPositive:0,inkNegative:0,patterns:0};
 const normalizers=new Map(sites.map(s=>[s,neighborKeyContrast(s,sites)]));
 // Validate the contrast model against local independently observed strong
 // rings, including negative and positive marks. Calibration labels are
 // frozen recovered-mask evidence; confirmed answers are not inputs.
 for(const s of sites.filter(s=>s.photo?.contrast>=28&&['filled','unfilled'].includes(s.state))){
  const c=normalizers.get(s);if(c===null)continue;
  trace.heldTested++;const pass=Math.abs(c/s.photo.contrast-1)<=.20;trace.heldPassed+=Number(pass);if(pass)trace[s.state==='filled'?'heldPositive':'heldNegative']++;
  const peers=sites.filter(p=>p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!(p.id===s.id&&p.j===s.j));
  if(new Set(peers.map(p=>JSON.stringify([p.id,p.j]))).size<2)continue;
  const positive=s.state==='filled',pattern=keyPatternAt(s.photo,(positive?1.20:.80)*c);
  const inkPass=compareRivalInk(pattern,peers.map(p=>p.pattern)).status===(positive?'high-ink':'low-ink');
  trace.inkTested++;trace.inkPassed+=Number(inkPass);if(inkPass)trace[positive?'inkPositive':'inkNegative']++;
 }
 const normalizerQualified=trace.heldTested>=8&&trace.heldPassed===trace.heldTested&&trace.heldPositive>=2&&trace.heldNegative>=4&&trace.inkTested>=6&&trace.inkPassed===trace.inkTested&&trace.inkPositive>=2&&trace.inkNegative>=4;
 const adjusted=sites.map(s=>{
  if(s.state!=='unknown'||s.pattern||!s.photo||s.photo.contrast>=28)return s;
  trace.weak++;const c=normalizers.get(s);if(c===null)return s;trace.normalizer++;
  if(!normalizerQualified||s.flagged)return s;
  // Evaluate the darkest plausible residual: lower contrast means larger
  // normalized ink. Require existing independent glyph/control policy.
  const pattern=keyPatternAt(s.photo,.80*c);if(pattern)trace.patterns++;
  return {...s,pattern};
 });
 return {frozen:qualifyUnknownKeyPatternsV41(adjusted),trace};
}


export function qualifyUnknownKeyPatternsV47(sites){
 const trace={weak:0,normalizer:0,blocks:0,qualifiedBlocks:0,ringTested:0,ringPassed:0,inkTested:0,inkPassed:0,inkPositive:0,inkNegative:0,patterns:0};
 const ink=trace.ink={};
 const bump=k=>{ink[k]=(ink[k]??0)+1;};
 const byId=new Map();for(const s of sites){const a=byId.get(s.id)??[];a.push(s);byId.set(s.id,a);}
 const normalizers=new Map(sites.map(s=>[s,neighborKeyContrast(s,sites)])),qualified=new Set();
 for(const [id,block] of byId){
  trace.blocks++;let ringTested=0,ringPassed=0,inkTested=0,inkPassed=0,positive=0,negative=0;
  for(const s of block.filter(s=>['filled','unfilled'].includes(s.state))){
   const label=s.state==='filled'?'positive':'negative';
   if(!s.photo){bump(label+'NoPhoto');continue;}
   const c=normalizers.get(s);
   // Shadow only. Test a wider contrast neighbourhood and a median
   // across the five translated samples against known controls only.
   const alt=c??neighborKeyContrast(s,sites,16);
   if(alt!==null){
     const rivals=sites.filter(p=>p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!(p.id===s.id&&p.j===s.j));
     if(new Set(rivals.map(p=>JSON.stringify([p.id,p.j]))).size>=2){
       const positive=s.state==='filled',want=positive?'high-ink':'low-ink';
       const shifted=keyPatternAt(s.photo,(positive?1.20:.80)*alt);
       if(shifted?.length===5){
         const patterns=rivals.map(p=>p.pattern);
         if(c===null){
           const k=positive?'expandedPositive':'expandedNegative';
           bump(k);if(compareRivalInk(shifted,patterns).status===want)bump(k+'Pass');
         }
         const median=shifted[0].map((_,i)=>shifted.map(v=>v[i]).sort((a,b)=>a-b)[2]);
         const result=compareRivalInk(Array(5).fill(median),patterns);
         bump('consensusTested');if(positive)bump('consensusPositiveTested');
         if(result.status===want)bump(positive?'consensusPositivePass':'consensusNegativePass');
       }
     }
   }
   if(c===null){bump(label+'NoContrast');continue;}
   if(s.state==='unfilled'&&!s.flagged&&s.photo.contrast>=28){ringTested++;ringPassed+=Number(Math.abs(c/s.photo.contrast-1)<=.20);}
   const peers=sites.filter(p=>p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!(p.id===s.id&&p.j===s.j));
   if(new Set(peers.map(p=>JSON.stringify([p.id,p.j]))).size<2){bump(label+'FewPeers');continue;}
   const filled=s.state==='filled',pattern=keyPatternAt(s.photo,(filled?1.20:.80)*c);
   const decision=compareRivalInk(pattern,peers.map(p=>p.pattern));
   const pass=decision.status===(filled?'high-ink':'low-ink');
   if(!pass){
     bump(label+'-'+decision.status);
     if(!filled&&decision.hi>.16)bump('scoreExceeded');
     if(!filled&&decision.highCoverage>.12)bump('coverageExceeded');
     if(!filled&&compareRivalInk(keyPatternAt(s.photo,c),peers.map(p=>p.pattern)).status==='low-ink')bump('nominalWouldPass');
   }
   inkTested++;inkPassed+=Number(pass);if(pass){if(filled)positive++;else negative++;}
  }
  trace.ringTested+=ringTested;trace.ringPassed+=ringPassed;trace.inkTested+=inkTested;trace.inkPassed+=inkPassed;trace.inkPositive+=positive;trace.inkNegative+=negative;
  if(ringTested>=8&&ringPassed===ringTested&&inkTested>=6&&inkPassed===inkTested&&positive>=2&&positive===block.filter(s=>s.state==='filled').length&&negative>=4){qualified.add(id);trace.qualifiedBlocks++;}
 }
 const adjusted=sites.map(s=>{
  if(s.state!=='unknown'||s.pattern||!s.photo||s.photo.contrast>=28)return s;
  trace.weak++;const c=normalizers.get(s);if(c===null)return s;trace.normalizer++;
  if(!qualified.has(s.id)||s.flagged)return s;
  const pattern=keyPatternAt(s.photo,.80*c);if(pattern)trace.patterns++;return {...s,pattern};
 });
 return {frozen:qualifyUnknownKeyPatternsV41(adjusted),trace};
}

export function keyRivalPattern(gray,matrix,c,project,grayAt,trace=null){
 const fail=reason=>{if(trace)trace.reason=reason;return null;};
 if(!c||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<=0)return fail('invalid-geometry');
 const sample=(u,v)=>{const p=project(matrix,c.x+c.radius*u,c.y+c.radius*v);return p?grayAt(gray,p.x,p.y):NaN;};
 const bg=Array.from({length:24},(_,k)=>sample(1.4*Math.cos(k*Math.PI/12),1.4*Math.sin(k*Math.PI/12))).sort((a,b)=>a-b);
 const ring=Array.from({length:24},(_,k)=>Math.min(...[.85,.95,1.05].map(r=>sample(r*Math.cos(k*Math.PI/12),r*Math.sin(k*Math.PI/12))))).sort((a,b)=>a-b);
 if(![...bg,...ring].every(Number.isFinite))return fail('out-of-frame');
 const paper=bg[14],contrast=paper-ring[6];if(paper<150)return fail('dark-background');if(contrast<28)return fail('weak-ring');
 const xy=[];for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=36)xy.push([x/8,y/8]);
 const poses=[[0,0],[.08,0],[-.08,0],[0,.08],[0,-.08]].map(([dx,dy])=>xy.map(([x,y])=>Math.max(0,Math.min(1,(paper-sample(x+dx,y+dy))/contrast))));
 if(poses.some(p=>p.some(v=>!Number.isFinite(v))))return fail('interior-unavailable');
 if(trace)trace.reason='measured';return poses;
}
export function compareRivalInk(target,witnesses){
 if(!Array.isArray(target)||target.length!==5||target.some(p=>!Array.isArray(p)||p.length!==113||p.some(v=>!Number.isFinite(v))))return {status:'unavailable'};
 const eligible=witnesses.filter(w=>Array.isArray(w)&&w.length===5&&w.every(p=>Array.isArray(p)&&p.length===113&&p.every(Number.isFinite)));
 if(eligible.length<2)return {status:'insufficient'};
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const near=eligible.filter((w,i)=>eligible.some((v,j)=>i!==j&&mean(w[0].map((x,k)=>Math.abs(x-v[0][k])))<=.15));
 if(near.length<2)return {status:'insufficient'};
 const mask=target[0].map((_,k)=>near.every(w=>w.every(p=>p[k]<=.25)));
 if(mask.filter(Boolean).length<12)return {status:'insufficient'};
 const scores=target.map(p=>mean(p.filter((_,k)=>mask[k]))),cover=target.map(p=>mean(p.filter((_,k)=>mask[k]).map(v=>Number(v>=.35))));
 const lo=Math.min(...scores),hi=Math.max(...scores),lowCoverage=Math.min(...cover),highCoverage=Math.max(...cover);
 const status=hi<=.16&&highCoverage<=.12?'low-ink':lo>=.35&&lowCoverage>=.35?'high-ink':'uncertain';
 return {status,lo,hi,lowCoverage,highCoverage,sites:mask.filter(Boolean).length,witnesses:near.length};
}
export function inspectKeyRivals(items,geometry,gray,matrix,project,grayAt,arbitration=null){
 const out={items:0,sites:0,lowInk:0,highInk:0,uncertain:0,unavailable:0,insufficient:0,selectedLowInk:0,selectedHighInk:0,selectedUncertain:0,selectedUnavailable:0,selectedInsufficient:0};
 const controls=['onePass','joint','cross','strictMask','selectiveMask','selectiveScalar','pythonControl','margin','legacy'];
 const actual=new Map((geometry?.nr?.blocks??[]).flatMap(b=>b.items).map(i=>[i.id,i]));
 const sites=[];
 for(const i of items??[]){
  if(i.kind!=='nr')continue;
  const g=actual.get(i.id),slots=i.nrAudit?.recoveredMask?.slots;
  if(!g||!slots)continue;
  for(let j=0;j<4;j++)for(const c of g.slots[j]?.choices??[]){
   const state=slots[j]?.choices?.find(v=>v.symbol===c.symbol)?.state;
   if(!state)continue;
   const flagged=controls.some(n=>i.nrAudit?.[n]?.slots?.[j]?.choices?.some(v=>v.symbol===c.symbol&&keyControlStrong(v)));
   sites.push({id:i.id,j,symbol:c.symbol,state,flagged,pattern:keyRivalPattern(gray,matrix,c,project,grayAt),disputed:i.nrKeyProposal?.controlMultiple===true});
  }
 }
 const measured=new Map();
 const counts={'low-ink':'LowInk','high-ink':'HighInk',uncertain:'Uncertain',unavailable:'Unavailable',insufficient:'Insufficient'};
 const rivals=sites.filter(s=>s.disputed&&s.flagged&&s.state!=='filled');out.items=new Set(rivals.map(s=>s.id)).size;
 for(const s of [...rivals,...sites.filter(s=>s.disputed&&s.state==='filled')]){
  const peers=sites.filter(p=>p!==s&&p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!(p.id===s.id&&p.j===s.j)).map(p=>p.pattern);
  const r=compareRivalInk(s.pattern,peers),k=counts[r.status];measured.set(s,r.status);
  if(s.state==='filled')out['selected'+k]++;else{out.sites++;out[k[0].toLowerCase()+k.slice(1)]++;}
 }
 // Only arbitrate if every control that reported multiple actually
 // exposes its filled rivals. Unlocalized or incomplete warnings remain vetoes.
 if(arbitration)for(const i of items??[]){
  if(i.kind!=='nr'||i.nrKeyProposal?.controlMultiple!==true)continue;
  const reason=keyRivalDecision(i,sites.filter(s=>s.id===i.id).map(s=>({...s,measurement:measured.get(s)??null})));
  (out.arbitrationReasons??={})[reason]=(out.arbitrationReasons[reason]??0)+1;arbitration.set(i.id,reason==='accepted');
 }
 return out;
}
export function keyControlStrong(v){return v?.state==='filled'||Number.isFinite(v?.signal)&&v.signal>=.265||Number.isFinite(v?.score)&&v.score>=.265;}
export function qualifiedKeyRivalArbitration(i,sites){return keyRivalDecision(i,sites)==='accepted';}
export function keyRivalDecision(i,sites){
 const trace=i?.nrKeyProposal,word=i?.provisionalText;
 if(trace?.primaryMultiple!==false||trace?.controlMultiple!==true||trace?.controlConflict!==false||typeof word!=='string'||word.length!==4||i.geometryInferred===true)return 'precondition';
 const controls=['onePass','joint','cross','margin','legacy','strictMask','selectiveMask','pythonControl'];
 const lead=i.nrAudit?.recoveredMask?.slots;
 if(!Array.isArray(lead)||lead.length!==4)return 'leading-grid';
 const site=(j,symbol)=>sites.find(s=>s.j===j&&s.symbol===symbol);
 const selected=sites.filter(s=>s.state==='filled');
 if(selected.length!==[...word].filter(v=>v!==' ').length||selected.some(s=>s.symbol!==word[s.j]||s.measurement!=='high-ink'))return 'selected-ink';
 const rivals=new Set();let warnings=0;
 for(const name of controls){
  const r=i.nrAudit?.[name];if(!r)continue;
  const multiple=r.status==='multiple'||r.provisionalWrong||r.slots?.some(s=>s.status==='multiple');
  if(!multiple)continue;
  warnings++;
  if(!Array.isArray(r.slots)||r.slots.length!==4)return 'missing-control-slots';
  let localized=false;
  for(let j=0;j<4;j++){
   const s=r.slots[j];if(!Array.isArray(s?.choices))return 'missing-control-choices';
   if(s.status!=='multiple'&&s.choices.filter(keyControlStrong).length<2)continue;
   const filled=s.choices.filter(keyControlStrong);
   if(filled.length<2||!filled.some(c=>c.symbol===word[j]))return 'unlocalized-multiple';
   for(const c of filled.filter(c=>c.symbol!==word[j])){
    const v=site(j,c.symbol);if(!v)return 'rival-missing';if(v.state!=='unfilled')return 'rival-leading-state';if(v.measurement!=='low-ink')return 'rival-ink';
    rivals.add(v);localized=true;
   }
  }
  if(!localized)return 'unlocalized-multiple';
 }
 // Any extra flagged site not measured as low-ink keeps the veto.
 if(!warnings||!rivals.size)return 'no-warning';
 if(!sites.filter(s=>s.flagged&&s.state!=='filled').every(s=>s.state==='unfilled'&&s.measurement==='low-ink'))return 'extra-rival';
 return 'accepted';
}


// v40: frozen, held-out same-print negative experiment. No teacher
// answer is used to fit or qualify a site. No key reading is mutated.
export function qualifyUnknownKeyPatterns(sites){
 const sameSlot=(a,b)=>a.id===b.id&&a.j===b.j;
 const out=[];
 for(const s of sites.filter(v=>v.state==='unknown')){
  const result=reason=>out.push({id:s.id,j:s.j,symbol:s.symbol,reason});
  if(s.flagged||!s.pattern){result('unsupported');continue;}
  const peers=sites.filter(p=>p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!sameSlot(p,s));
  const distinct=new Set(peers.map(p=>JSON.stringify([p.id,p.j])));
  const positives=sites.filter(p=>p.symbol===s.symbol&&p.state==='filled'&&p.pattern&&!sameSlot(p,s));
  if(distinct.size<3||positives.length<1){result('insufficient-controls');continue;}
  if(peers.some(p=>compareRivalInk(p.pattern,peers.filter(q=>!sameSlot(q,p)).map(q=>q.pattern)).status!=='low-ink')){result('negative-control-failure');continue;}
  if(positives.some(p=>compareRivalInk(p.pattern,peers.filter(q=>!sameSlot(q,p)).map(q=>q.pattern)).status!=='high-ink')){result('positive-control-failure');continue;}
  result(compareRivalInk(s.pattern,peers.map(q=>q.pattern)).status==='low-ink'?'negative-candidate':'target-uncertain');
 }
 return out;
}

// v41: short keys need not contain a filled example of every glyph.
// Validate a common ink policy with each positive's OWN glyph mask.
// Keep the target glyph's negative controls and every evidence veto.
export function qualifyUnknownKeyPatternsV41(sites){
 const same=(a,b)=>a.id===b.id&&a.j===b.j;
 const position=s=>JSON.stringify([s.id,s.j]);
 const peers=s=>sites.filter(p=>p.symbol===s.symbol&&p.state==='unfilled'&&!p.flagged&&p.pattern&&!same(p,s));
 const positives=sites.filter(s=>s.state==='filled');
 const controls=positives.filter(s=>s.pattern&&new Set(peers(s).map(position)).size>=2);
 const positivePass=controls.length===positives.length&&controls.length>=4&&new Set(controls.map(position)).size>=4&&new Set(controls.map(s=>s.symbol)).size>=2&&controls.every(s=>compareRivalInk(s.pattern,peers(s).map(p=>p.pattern)).status==='high-ink');
 return sites.filter(s=>s.state==='unknown').map(s=>{
  const p=peers(s),count=new Set(p.map(position)).size,ownPositive=positives.filter(x=>x.symbol===s.symbol&&!same(x,s)).length;
  const detail={flagged:s.flagged===true,missingPattern:!s.pattern,unverifiedProvenance:s.provenance!=='measured'&&s.provenance!=='fitted',negativePositions:count,sameGlyphPositives:ownPositive,positiveControls:controls.length,positiveControlPass:positivePass};
  const out=reason=>({id:s.id,j:s.j,symbol:s.symbol,reason,detail});
  if(s.flagged)return out('flagged');
  if(!s.pattern)return out(detail.unverifiedProvenance?'provenance':'pattern-unavailable');
  if(count<3)return out('insufficient-negatives');
  if(!positivePass)return out('positive-controls');
  if(p.some(x=>compareRivalInk(x.pattern,p.filter(q=>!same(x,q)).map(q=>q.pattern)).status!=='low-ink'))return out('negative-control-failure');
  return out(compareRivalInk(s.pattern,p.map(q=>q.pattern)).status==='low-ink'?'negative-candidate':'target-uncertain');
 });
}
export function summarizeUnknownKeyV41(frozen,answers){
 const out=auditUnknownKeySites(frozen,answers),details={flagged:0,missingPattern:0,unverifiedProvenance:0,negativePositions:0,sameGlyphPositives:0,positiveControls:0,positiveControlPass:0};
 for(const s of frozen)for(const k of Object.keys(details))details[k]+=Number(s.detail?.[k]??0);
 return {...out,details};
}

export function freezeUnknownKeySites(items,geometry,gray,matrix,project,grayAt,policy='v40',trace=null){
 const gd=geometry?.nr?.diagnostics,nr=items.filter(i=>i.kind==='nr');
 if(geometry?.authorization!=='geometry-proposal-only'||geometry?.nr?.authorization!=='geometry-proposal-only'||gd?.complete!==nr.length||gd?.numbered!==nr.length||gd?.structureSupported!==nr.length)return [];
 const actual=new Map((geometry.nr.blocks??[]).flatMap(b=>b.items).map(i=>[i.id,i])),sites=[];
 const controls=['onePass','joint','cross','margin','legacy','strictMask','selectiveMask','pythonControl'];
 for(const i of nr){
  const g=actual.get(i.id),slots=i.nrAudit?.recoveredMask?.slots;
  if(i.geometryInferred===true||!g||!Array.isArray(slots)||slots.length!==4)continue;
  for(let j=0;j<4;j++)for(const c of g.slots[j]?.choices??[]){
   const state=slots[j]?.choices?.find(v=>v.symbol===c.symbol)?.state;
   if(!['filled','unfilled','unknown'].includes(state))continue;
   const flagged=controls.some(n=>i.nrAudit?.[n]?.slots?.[j]?.choices?.some(v=>v.symbol===c.symbol&&keyControlStrong(v)));
   const pt={reason:'provenance'},pattern=['measured','fitted'].includes(c.provenance)?keyRivalPattern(gray,matrix,c,project,grayAt,pt):null;
   if(trace&&state==='unknown')trace[pt.reason]=(trace[pt.reason]??0)+1;
   sites.push({id:i.id,j,symbol:c.symbol,state,flagged,provenance:c.provenance,pattern,...(['v46','v47'].includes(policy)?{x:c.x,y:c.y,radius:c.radius,photo:['measured','fitted'].includes(c.provenance)?keyRingPhotometry(gray,matrix,c,project,grayAt):null}:{})});
  }
 }
 if(policy==='v46'||policy==='v47'){const v=(policy==='v47'?qualifyUnknownKeyPatternsV47:qualifyUnknownKeyPatternsV46)(sites);if(trace)Object.assign(trace,v.trace);return v.frozen;}
 return policy==='v41'?qualifyUnknownKeyPatternsV41(sites):qualifyUnknownKeyPatterns(sites);
}
export function auditUnknownKeySites(frozen,answers){
 const out={sites:0,candidates:0,trueNegative:0,falseNegative:0,unverified:0,reasons:{}};
 for(const s of frozen){
  out.sites++;out.reasons[s.reason]=(out.reasons[s.reason]??0)+1;
  if(s.reason!=='negative-candidate')continue;
  out.candidates++;
  const answer=typeof answers[s.id]==='string'?answers[s.id].trim().padEnd(4,' '):null;
  if(!answer||answer.length!==4){out.unverified++;continue;}
  out[answer[s.j]===s.symbol?'falseNegative':'trueNegative']++;
 }
 return out;
}
