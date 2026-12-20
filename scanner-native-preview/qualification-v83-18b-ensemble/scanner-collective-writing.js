import {rank73} from '../v73/src/scanner-supervised-v73.js';
import {character69} from '../v73/src/scanner-character-v69.js';
import {ensemble} from '../v73/src/scanner-ensemble-v68.js';
import {frameBank} from '../v73/src/scanner-frame-v67.js';
import {acquireSequences,compareSequences} from '../v73/src/scanner-sequences-v66.js';
import {compareWriting} from '../v73/src/scanner-handwriting-v64.js';
import {tracedWritingBoxes} from './frame-trace.js';
import {observe,recordReads,recordNamedReads,ensembleEvidence} from './diagnostic.js';
import {grayAt} from '../v73/src/omr-image.js';
import {readCnn} from './cnn-runtime.js';
import {startGlyphResearch} from './glyph-runtime.js';
import {readPageTinyHandwriting} from '../v73/src/scanner-glyph-ocr-client-v19.js';
import {attachHandwritingShadow} from '../v73/src/scanner-nr-reference-audit.js';

// Convert registered raster positions to PDF points for the existing frame detector.
export function writingCrops(gray,page,layout,audit,override){
 const sx=gray.width/page.width,sy=gray.height/page.height;
 const items=layout.nr.map((cells,n)=>({id:'NR'+(n+1),kind:'nr',slots:[0,1,2,3].map(j=>{
  const indices=Array.from({length:10},(_,k)=>2+4*k+j);
  if(j===1||j===2)indices.push(j-1);
  return {id:'NR'+(n+1)+'-'+j,choices:indices.map((idx,k)=>{
   const p=cells[idx];
   return {symbol:k===10?'.':String(k),x:p.x/sx,y:p.y/sy,radius:p.radius/Math.min(sx,sy)};
  })};
 })}));
 const components=[{kind:'nr',items},{kind:'mc',items:layout.mc.map(row=>({choices:row.map(p=>({
  x:p.x/sx,y:p.y/sy,radius:p.radius/Math.min(sx,sy)
 }))}))}];
 const traces={};
 const boxes=override??tracedWritingBoxes(gray,{page,components},{status:'registered',pageToSource:[sx,0,0,0,sy,0,0,0,1]},
  {allowInk:true,extendedFrame:true,robustFrame:true,stableInterior:true},traces);
 if(audit)for(const {id,slots} of items){
  const regions=[];
  const originals=slots.map(s=>{
   const b=boxes?.[s.id];if(!b)return null;
   const x=Math.floor(b.x*sx),y=Math.floor(b.y*sy);
   const width=Math.ceil((b.x+b.width)*sx)-x,height=Math.ceil((b.y+b.height)*sy)-y;
   if(x<0||y<0||x+width>gray.width||y+height>gray.height||width<1||height<1||width*height>65536)return null;
   regions.push({x,y,width,height});
   const pixels=new Uint8Array(width*height);
   for(let j=0;j<height;j++){
    const start=(y+j)*gray.width+x;
    pixels.set(gray.values.subarray(start,start+width),j*width);
   }
   return {pixels,width,height};
  });
  const block={id,originals,regions};audit.push(block);
  observe(block,'frame',{detector:override?{status:'override'}:traces[id]??{status:'unavailable'},regions,slots:slots.map(s=>boxes?.[s.id]??null),raster:{width:gray.width,height:gray.height},page:{width:page.width,height:page.height}});
 }
 return items.map(({id,slots})=>({id,kind:'nr',handwritingObservation:{tinyPapers:slots.map(s=>[.08,.14].map(inset=>{
  const b=boxes?.[s.id];if(!b)return null;
  const paper=new Uint8Array(1444);
  for(let k=0;k<1444;k++){
   const x=b.x+b.width*(inset+(1-2*inset)*(k%38+.5)/38);
   const y=b.y+b.height*(inset+(1-2*inset)*(Math.floor(k/38)+.5)/38);
   const v=grayAt(gray,sx*x,sy*y);if(!Number.isFinite(v))return null;
   paper[k]=Math.round(v);
  }
  return paper;
 }))}}));
}
// Only complete transcriptions can qualify. Two poses check stability within
// a model. Neither reader sees the bubble answer or key.
export function independentHand(variants){
 const word=k=>variants?.[k]?.status==='single'?variants[k].rawText:null;
 const a=word('handwritingPoseA'),b=word('handwritingPoseB'),tiny=word('tinyHandEnhancedConsensus');
 const readings=[a,b,tiny,word('tinyHandRawA'),word('tinyHandRawB')].filter(Boolean);
 const conflict=new Set(readings).size>1;
 const value=!conflict&&a&&a===b&&a===tiny?a:null;
 return {value,cnn:a&&a===b?a:null,tiny,status:value?'verified':conflict?'conflict':'uncertain'};
}
function readerCore(signal){
 let worker;
 return {close(){worker?.close();},async read(gray,page,layout,template,counts,audit=[],override){
  if(!layout.nr.length)return [];
  const items=writingCrops(gray,page,layout,audit,override);
  const hasBox=i=>i.handwritingObservation.tinyPapers.flat().every(Boolean);
  const active=items.filter(hasBox);
  items.forEach((i,j)=>{
   if(hasBox(i))audit[j].papers=i.handwritingObservation.tinyPapers.map(pair=>pair.map(p=>p.slice()));
   observe(audit[j],'sampling',{complete:hasBox(i),slots:i.handwritingObservation.tinyPapers.map(p=>p.map(Boolean))});
  });
  counts.writingBoxes+=active.length;
  if(!active.length)return items.map(()=>({status:'no frame'}));
  const crops=active.flatMap(i=>i.handwritingObservation.tinyPapers.flat());
  let poses;try{({poses}=await readCnn(page,crops,signal));}catch(e){for(const b of audit)if(b.papers)b.failure='cnn-runtime';throw e;}
  if(poses?.length!==crops.length){for(const b of audit)if(b.papers)b.failure='cnn-result';throw Error('Missing handwriting poses');}
  let k=0;for(const b of audit)b.cnnEvaluations=0;for(const [i,item] of items.entries())if(hasBox(item))audit[i].cnnEvaluations=poses.slice(active.indexOf(item)*8,active.indexOf(item)*8+8).filter(Boolean).length;
  for(const i of active)i.handwritingObservation.poses=i.handwritingObservation.tinyPapers.map(pair=>pair.map(()=>poses[k++]));
  const activeBlocks=items.map((i,j)=>hasBox(i)?audit[j]:null).filter(Boolean);
  recordReads(activeBlocks,'cnnPoses',poses,8);
  worker??=startGlyphResearch(signal);
  let call=0;const recordingWorker={readRaw:async(crops,progress)=>{const reads=await worker.readRaw(crops,progress);const n=call++;if(n===0)recordReads(activeBlocks,'tinyGlyphViews',reads,16);else if(n===1)recordReads(activeBlocks,'tinyStitchedRows',reads,2);return reads;}};
  const h=await readPageTinyHandwriting(recordingWorker,{items:active},()=>{},null,{extendedResearch:false});
  signal.throwIfAborted();
  if(h.failed){for(const b of audit)if(b.papers)b.failure='tiny-runtime';worker.close();worker=null;throw Error('Handwriting OCR unavailable');}
  let evidence;try{evidence=attachHandwritingShadow(h.observation,template).observation.items;}catch(e){for(const b of audit)if(b.papers)b.failure='evidence-assembly';throw e;}
  const byId=new Map(evidence.map(i=>{
   const {variants,poseSlots}=i.handwritingShadow;
   const result=independentHand(variants);
   result.slots=poseSlots.map(({poses,tiny})=>({
    cnn:poses.slice(0,2).map(p=>p&&[p.label,p.confidence]),
    tiny:tiny.map(t=>t&&[t.label,t.confidence,t.status])
   }));
   if(!result.value&&result.status!=='conflict'){
    const value=stableHand(result.slots);
    if(value)Object.assign(result,{value,calibrated:true,status:'verified'});
   }
   const rows=i.handwritingObservation.tinyRows??[];
   const full=wholeHand(result.slots,rows);
   result.candidates=full.candidates;result.rows=rows;
   if(full.candidates.length)counts.handCandidates++;
   if(!result.value&&result.status!=='conflict'){
    if(full.conflict)result.status='conflict';
    else if(full.value){
     Object.assign(result,{value:full.value,calibrated:true,status:'verified'});
     counts.wholeHand++;
    }
   }
   return [i.id,result];
  }));
  // Preserve the operational reading even if the additional experiment fails.
  try{
   await compareWriting(audit,byId,async crops=>(await readCnn(page,crops,signal)).poses,
    async crops=>{const reads=await worker.readRaw(crops);const ready=audit.filter(b=>b.papers&&b.normal?.every(Boolean));recordReads(ready,crops[0]?.sequence?'tinyNormalizedRow':'tinyNormalizedGlyphs',reads,crops[0]?.sequence?1:4);return reads;},counts);
  }catch{
   for(const b of audit)if(b.papers)observe(b,'normalFailure',true);
   signal.throwIfAborted();counts.normalFailures++;
   worker.close();worker=null;
  }
  try{
   if(!worker)throw Error('OCR unavailable');
   for(const b of audit)if(b.papers)b.inputs=acquireSequences(gray,b.regions,b.originals);
   const jobs=audit.filter(b=>b.papers&&byId.has(b.id)).flatMap(block=>Object.entries(block.inputs??{}).filter(([,crop])=>crop).map(([key])=>({block,key})));
   await compareSequences(audit,byId,async crops=>{const reads=await worker.readRaw(crops);recordNamedReads(jobs,reads);return reads;},counts);
  }catch{
   for(const b of audit)if(b.papers)observe(b,'sequenceFailure',true);
   signal.throwIfAborted();counts.sequenceFailures++;
   worker?.close();worker=null;
  }
  return items.map(i=>byId.get(i.id)??{status:'no frame'});
 }};
}

// Test one complete CNN transcription at a time. Other crops are stability
// checks, not votes. No bubble answers or key enter this function.
export function stableHand(slots){
 if(slots?.length!==4)return null;
 for(const k of [0,1]){
  let word='',ok=true;
  for(const {cnn,tiny} of slots){
   const [label,score]=cnn[k]??[],[other,second]=cnn[1-k]??[];
   if(!Number.isFinite(score)||!Number.isFinite(second)||label!==other){ok=false;break;}
   if(label==='blank'){
    if(score<.95||second<.80||!tiny.some(t=>t?.[2]==='blank-evidence')||
      tiny.some(t=>t?.[2]==='glyph'&&t[1]>=.65)){ok=false;break;}
    word+=' ';continue;
   }
   if(!/^[0-9.]$/.test(label)||score<.80||second<.50||
     tiny.some(t=>t?.[2]==='blank-evidence'||t?.[2]==='glyph'&&t[1]>=.75&&t[0]!==label)){
    ok=false;break;
   }
   const support=Math.max(0,...tiny.map(t=>t?.[0]===label&&t[2]==='glyph'?t[1]:0));
   if(label==='.'?(score<.93||second<.90||support<.92):
     !(support>=.95||support>=.80&&score>=.9||support>=.65&&score>=.95&&second>=.90)){ok=false;break;}
   word+=label;
  }
  if(ok&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(word))return word;
 }
 return null;
}

// Read one entire pose at a time. Retain weak transcriptions for inspection,
// but require a second model to support every glyph before authorizing one.
export function wholeHand(slots,rows=[]){
 const candidates=[];
 if(slots?.length!==4)return {candidates};
 for(let k=0;k<6;k++){
  let word='',ok=true,unsupported=0;
  for(const {cnn,tiny} of slots){
   const [ch,confidence,status]=(k<2?cnn[k]:tiny[k-2])??[];
   const blank=ch==='blank';
   if(!blank&&!/^[0-9.]$/.test(ch)||!Number.isFinite(confidence)||
      k>=2&&status!==(blank?'blank-evidence':'glyph'))break;
   word+=blank?' ':ch;
   if(blank){
    if(!tiny.some(t=>t?.[2]==='blank-evidence')||tiny.some(t=>t?.[2]==='glyph')||
       !cnn.every(c=>c?.[0]==='blank'&&c[1]>=.80)||!cnn.some(c=>c[1]>=.95))ok=false;
    continue;
   }
   const rival=t=>t&&t[0]!==ch&&t[0]!=='other'&&t[1]>=.70;
   if(cnn.some(rival)||tiny.some(t=>t?.[2]==='blank-evidence'||t?.[2]==='glyph'&&rival(t)))ok=false;
   const strong=ch==='.' ? .97 : .92;
   if(confidence<strong||!cnn.some(c=>c?.[0]===ch&&c[1]>=strong))ok=false;
   if(!tiny.some(t=>t?.[2]==='glyph'&&t[0]===ch&&t[1]>=strong)){
    // A stitched TinyOCR sequence can corroborate one isolated abstention.
    // Never borrow a digit from the sequence or infer a blank from length.
    if(k>=2||ch==='.'||!cnn.every(c=>c?.[0]===ch&&c[1]>=.95)||
       tiny.some(t=>t?.[2]==='glyph'&&t[0]!==ch))ok=false;
    unsupported++;
   }
  }
  if(unsupported&&(unsupported>1||!rows.some(r=>r?.sequence===word.trimEnd()&&r.confidence>=.95)))ok=false;
  if(word.length===4&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(word))
   candidates.push({pose:k,word,ok});
 }
 const value=candidates.find(c=>c.ok)?.word;
 const conflict=value&&(candidates.some(c=>c.word!==value)||
  rows.some(r=>r?.sequence&&r.confidence>=.9&&r.sequence!==value.trimEnd()));
 return {candidates,value:conflict?undefined:value,conflict:!!conflict};
}

// Recovery reads use a separate worker and can only supply diagnostic fields.
export function writingReader(signal){
 const primary=readerCore(signal),retry=readerCore(signal),locate=frameBank();
 return {close(){primary.close();retry.close();},async read(gray,page,layout,template,counts,audit=[]){
  const hands=await primary.read(gray,page,layout,template,counts,audit);
  for(const [i,h] of hands.entries()){
   try{
    const b=audit[i],frame=locate(gray,layout.nr[i],b);
    let source=frame.reason,raw=h.slots;
    observe(b,'frameRecovery',frame);
    if(frame.boxes){
     const overrides={},sx=gray.width/page.width,sy=gray.height/page.height;
     frame.boxes.forEach(({x,y,width,height},j)=>{
      overrides[b.id+'-'+j]={x:(x+.05)/sx,y:(y+.05)/sy,width:(width-.1)/sx,height:(height-.1)/sy};
     });
     const extra=[];
     const alternate=await retry.read(gray,page,layout,template,{},extra,overrides);
     if(alternate[i]?.sequences?.shadow){
      audit[i]=extra[i];observe(audit[i],'primaryFrameEvidence',b.diagnostic);raw=alternate[i].slots;h.sequences=alternate[i].sequences;
      counts.frameRecovered++;
     }else source='recovery OCR unavailable';
    }
    const s=h.sequences??={};
    s.frame=source;
    s.shadow??={word:null,reason:source==='direct'?'comparison unavailable':source};
    audit[i].sequences=s;
    observe(audit[i],'selectedFrame',source);
    ensembleEvidence(audit[i],{slots:audit[i].comparison?.slots,raw,reads:s.reads,evidence:s.evidence});
    try{
     const start=performance.now();
     s.stack=ensemble({slots:audit[i].comparison?.slots,raw,reads:s.reads,evidence:s.evidence});
     counts.stackMs+=performance.now()-start;
     if(s.stack.top)counts.stackCandidates++;
     if(s.stack.word){
      counts.stackWords++;
      if(!s.shadow.word)counts.stackAdded++;
      else if(s.stack.word!==s.shadow.word)counts.stackConflicts++;
     }
    }catch{counts.stackErrors++;s.stack={word:null,reason:'comparison failed'};}
    try{
     const start=performance.now();
     const result=character69({slots:audit[i].comparison?.slots,raw,reads:s.reads,evidence:s.evidence});
     s.character=result;
     counts.characterMs+=performance.now()-start;
     if(result.top)counts.characterRows++;
     if(result.word){
      counts.characterWords++;
      if(!s.stack?.word)counts.characterAdded++;
      else if(s.stack.word!==result.word)counts.characterConflicts++;
     }
    }catch{counts.characterErrors++;s.character={word:null,reason:'comparison failed'};}
    try{
     const start=performance.now();
     const {compare72}=await import('../v73/src/scanner-hybrid-v72.js');
     const v=await compare72({slots:audit[i].comparison?.slots,raw,reads:s.reads,evidence:s.evidence},s.character,audit[i].normal?.map(n=>n?.paper));
     s.v72=v;
     counts.hybridRows++;counts.hybridMs+=performance.now()-start;
     if(v.word)counts.specialistWords++;
     if(v.padded.word)counts.hybridWords++;
     if(v.strict.word)counts.strictWords++;
     if(v.padded.word!==v.strict.word)counts.hybridDifferences++;
    }catch{
     signal.throwIfAborted();counts.hybridFailures++;s.v72={unavailable:true};
    }
    try{
     const {compare73}=await import('../v73/src/scanner-sequence-v73.js');
     if(!audit[i].comparison?.slots||s.evidence?.length!==4)throw Error('Missing slots');
     s.v73=rank73(compare73({slots:audit[i].comparison.slots,raw,reads:s.reads,evidence:s.evidence}));
     if(source==='recovered')s.v73.recoveredInput={slots:audit[i].comparison.slots,raw};
     counts.sequence73++;
     if(s.v73.strips.some(t=>t.word!==s.v73.combined))counts.conflicts73++;
    }catch{counts.failures73++;s.v73={unavailable:true,reason:'missing or invalid input'};}
    observe(audit[i],'ensembleOutputs',{stack:s.stack,character:s.character,v72:s.v72,v73:s.v73,shadow:s.shadow,decision:s.decision,states:s.states});
    if(s.shadow.word){
     counts.shadowWords++;
     if(!h.value)counts.additionalWords++;
    }
    if(s.evidence)for(const e of s.evidence){
     if(e.state==='blank')counts.physicalBlanks++;
     if(e.state==='unknown')counts.ambiguousSlots++;
     if(e.reason==='dot')counts.dotSlots++;
    }
   }catch{
    signal.throwIfAborted();counts.shadowFailures++;
    h.sequences??={};h.sequences.shadow={word:null,reason:'comparison error'};
    if(audit[i]){audit[i].sequences=h.sequences;observe(audit[i],'shadowFailure',true);}
   }
  }
  return hands;
 }};
}
