from pathlib import Path
import shutil,json,hashlib,sys
base=Path(sys.argv[1]);out=Path(sys.argv[2])
assert not out.exists()
shutil.copytree(base,out)
def patch(file,pairs):
 p=out/file;s=p.read_text()
 for a,b in pairs:
  assert s.count(a)==1,(file,a,s.count(a));s=s.replace(a,b)
 p.write_text(s)
# Existing detector and validation, identical decisions; trace rejection reason from same invocation.
(out/'frame-trace.js').write_text("""import {proposeHandwritingBoxes} from '../v73/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../v73/src/completed-handwriting.js';
export function tracedWritingBoxes(gray,profile,registration,options,trace){
 const found=proposeHandwritingBoxes(gray,profile,registration,options),result={};
 for(const item of found.items){
  trace[item.id]={status:item.status,reason:item.reason,proposed:item.boxes};
  if(item.status!=='proposed')continue;
  const group=Object.fromEntries(item.boxes.map(({id,x,y,width,height})=>[id,{x:x+.35,y:y+.35,width:width-.7,height:height-.7}]));
  try{validatedWritingBoxes({...result,...group},profile.page,profile.components);Object.assign(result,group);trace[item.id].validation='accepted';}
  catch{trace[item.id].validation='rejected';}
 }
 return Object.keys(result).length?result:undefined;
}
""")
(out/'diagnostic.js').write_text("""// Private export only. Never consulted by recognition or grading.
import {align} from '../v73/src/scanner-slots-v69.js';
export const snapshot=value=>structuredClone(value);
export function observe(block,key,value){
 try{if(block)(block.diagnostic??={})[key]=snapshot(value);}catch{if(block)block.diagnosticCaptureFailed=true;}
}
export function recordReads(blocks,key,reads,per){
 if(reads?.length!==blocks.length*per){blocks.forEach(b=>{b.diagnosticCaptureFailed=true;});return;}
 blocks.forEach((b,i)=>observe(b,key,reads.slice(i*per,(i+1)*per)));
}
export function recordNamedReads(jobs,reads){
 if(reads?.length!==jobs.length){jobs.forEach(({block})=>{block.diagnosticCaptureFailed=true;});return;}
 jobs.forEach(({block,key},i)=>{try{const d=block.diagnostic??={};(d.tinySequenceViews??={})[key]=snapshot(reads[i]);}catch{block.diagnosticCaptureFailed=true;}});
}
export function ensembleEvidence(block,input){
 observe(block,'ensembleInput',input);
 try{observe(block,'alignedEmissions',Object.fromEntries(Object.entries(input.reads??{}).map(([k,v])=>[k,align(v)])));}catch{block.diagnosticCaptureFailed=true;}
}
export function diagnosticRow(block){
 if(!block)return {status:'unavailable',reason:'no acquisition record'};
 try{return {status:block.diagnosticCaptureFailed?'capture-incomplete':'recorded',...snapshot(block.diagnostic??{}),
  failure:block.failure??null};}catch{return {status:'capture-incomplete',reason:'snapshot failed'};}
}
""")
patch('scanner-collective-writing.js',[
 ("import {proposedWritingBoxes} from '../v73/src/completed-handwriting.js';","import {tracedWritingBoxes} from './frame-trace.js';\nimport {observe,recordReads,recordNamedReads,ensembleEvidence} from './diagnostic.js';"),
 ("const boxes=override??proposedWritingBoxes(gray,","const traces={};\n const boxes=override??tracedWritingBoxes(gray,"),
 ("{allowInk:true,extendedFrame:true,robustFrame:true,stableInterior:true});","{allowInk:true,extendedFrame:true,robustFrame:true,stableInterior:true},traces);"),
 ("audit.push({id,originals,regions});","const block={id,originals,regions};audit.push(block);\n  observe(block,'frame',{detector:override?{status:'override'}:traces[id]??{status:'unavailable'},regions,slots:slots.map(s=>boxes?.[s.id]??null),raster:{width:gray.width,height:gray.height},page:{width:page.width,height:page.height}});"),
 ("if(hasBox(i))audit[j].papers=i.handwritingObservation.tinyPapers.map(pair=>pair.map(p=>p.slice()));","if(hasBox(i))audit[j].papers=i.handwritingObservation.tinyPapers.map(pair=>pair.map(p=>p.slice()));\n   observe(audit[j],'sampling',{complete:hasBox(i),slots:i.handwritingObservation.tinyPapers.map(p=>p.map(Boolean))});"),
 ("for(const i of active)i.handwritingObservation.poses=i.handwritingObservation.tinyPapers.map(pair=>pair.map(()=>poses[k++]));","for(const i of active)i.handwritingObservation.poses=i.handwritingObservation.tinyPapers.map(pair=>pair.map(()=>poses[k++]));\n  const activeBlocks=items.map((i,j)=>hasBox(i)?audit[j]:null).filter(Boolean);\n  recordReads(activeBlocks,'cnnPoses',poses,8);"),
 ("const h=await readPageTinyHandwriting(worker,{items:active},()=>{},null,{extendedResearch:false});","let call=0;const recordingWorker={readRaw:async(crops,progress)=>{const reads=await worker.readRaw(crops,progress);const n=call++;if(n===0)recordReads(activeBlocks,'tinyGlyphViews',reads,16);else if(n===1)recordReads(activeBlocks,'tinyStitchedRows',reads,2);return reads;}};\n  const h=await readPageTinyHandwriting(recordingWorker,{items:active},()=>{},null,{extendedResearch:false});"),
 ("crops=>worker.readRaw(crops),counts);\n  }catch{\n   signal.throwIfAborted();counts.normalFailures++;","async crops=>{const reads=await worker.readRaw(crops);const ready=audit.filter(b=>b.papers&&b.normal?.every(Boolean));recordReads(ready,crops[0]?.sequence?'tinyNormalizedRow':'tinyNormalizedGlyphs',reads,crops[0]?.sequence?1:4);return reads;},counts);\n  }catch{\n   for(const b of audit)if(b.papers)observe(b,'normalFailure',true);\n   signal.throwIfAborted();counts.normalFailures++;"),
 ("await compareSequences(audit,byId,crops=>worker.readRaw(crops),counts);","const jobs=audit.filter(b=>b.papers&&byId.has(b.id)).flatMap(block=>Object.entries(block.inputs??{}).filter(([,crop])=>crop).map(([key])=>({block,key})));\n   await compareSequences(audit,byId,async crops=>{const reads=await worker.readRaw(crops);recordNamedReads(jobs,reads);return reads;},counts);"),
 ("signal.throwIfAborted();counts.sequenceFailures++;","for(const b of audit)if(b.papers)observe(b,'sequenceFailure',true);\n   signal.throwIfAborted();counts.sequenceFailures++;"),
 ("let source=frame.reason,raw=h.slots;","let source=frame.reason,raw=h.slots;\n    observe(b,'frameRecovery',frame);"),
 ("audit[i]=extra[i];raw=alternate[i].slots;h.sequences=alternate[i].sequences;","audit[i]=extra[i];observe(audit[i],'primaryFrameEvidence',b.diagnostic);raw=alternate[i].slots;h.sequences=alternate[i].sequences;"),
 ("audit[i].sequences=s;","audit[i].sequences=s;\n    observe(audit[i],'selectedFrame',source);\n    ensembleEvidence(audit[i],{slots:audit[i].comparison?.slots,raw,reads:s.reads,evidence:s.evidence});"),
 ("if(s.shadow.word){\n     counts.shadowWords++;","observe(audit[i],'ensembleOutputs',{stack:s.stack,character:s.character,v72:s.v72,v73:s.v73,shadow:s.shadow,decision:s.decision,states:s.states});\n    if(s.shadow.word){\n     counts.shadowWords++;"),
 ("if(audit[i])audit[i].sequences=h.sequences;","if(audit[i]){audit[i].sequences=h.sequences;observe(audit[i],'shadowFailure',true);}"),
])
# Add numeric-only Tiny emission scores at every timestep (including CTC blank).
patch('tiny-engine.js',[
 ("const tokens=[];\n const [N,T,C]","const tokens=[],numericFrames=[];\n const [N,T,C]"),
 ("if(best!==0&&best!==last){const label=dict[best-1]??' ';","if(T<=256){const scores=Array.from('0123456789.',c=>t.data[off+dict.indexOf(c)+1]);numericFrames.push({step:j,x:(j+.5)*scale/T,ctcBlank:t.data[off],scores,top:best===0?'ctc-blank':/^[0-9.]$/.test(dict[best-1]??'')?dict[best-1]:'other',topScore:t.data[off+best]});}\n  if(best!==0&&best!==last){const label=dict[best-1]??' ';"),
 ("return {string:s,score:count?sum/count:0,tokens};","return {string:s,score:count?sum/count:0,tokens,numericFrames:T<=256?numericFrames:null};"),
 ("const t=String(r.string??'').trim(),score=Number.isFinite(r.score)&&r.score>=0&&r.score<=1?r.score:null;","const t=String(r.string??'').trim(),score=Number.isFinite(r.score)&&r.score>=0&&r.score<=1?r.score:null;\n  const [left,,rightEdge]=bounds[i],numericFrames=r.numericFrames?.map(v=>({...v,x:(left+(rightEdge-left)*v.x)/crops[i].width}))??null;"),
 ("return {tokens,sequence:","return {numericFrames,tokens,sequence:"),
 ("return {glyph:/^[A-Za-z0-9.]$/.test(t)?t:null,status:!t?'empty':/^[A-Za-z0-9.]$/.test(t)?'glyph':'other',score};","return {numericFrames,glyph:/^[A-Za-z0-9.]$/.test(t)?t:null,status:!t?'empty':/^[A-Za-z0-9.]$/.test(t)?'glyph':'other',score};"),
])
patch('modes.js',[
 ("import {provenance} from './manifest.js'","import {provenance} from './manifest.js'\nimport {build} from './offline-manifest.js'\nimport {diagnosticRow} from './diagnostic.js'"),
 ("return {id:q.id,kind,modes,handwritingEvidence:","return {id:q.id,kind,modes,ensembleDiagnostic:kind==='NR'?diagnosticRow(acquisition):undefined,handwritingEvidence:"),
 ("...provenance,all:","...provenance,diagnosticBuild:build,ensembleDiagnostics:{recorded:0,incomplete:0,unavailable:0,v68:0,v69:0,v72:0,v73:0},all:"),
 ("const a=r.acquisition||{},x=out.acquisition;x.total++;","const d=r.ensembleDiagnostic,o=out.ensembleDiagnostics; o[d?.status==='recorded'?'recorded':d?.status==='capture-incomplete'?'incomplete':'unavailable']++;for(const [k,v] of [['v68',d?.ensembleOutputs?.stack],['v69',d?.ensembleOutputs?.character],['v72',d?.ensembleOutputs?.v72],['v73',d?.ensembleOutputs?.v73]])if(v&&!v.unavailable&&v.reason!=='comparison failed')o[k]++;\n   const a=r.acquisition||{},x=out.acquisition;x.total++;"),
 ("rows.push({...r,modes,key:","rows.push({...r,modes,...(kind==='NR'&&!r.ensembleDiagnostic?{ensembleDiagnostic:{status:'unavailable',reason:'no acquisition record'}}:{}),key:"),
])
patch('ui.js',[
 ("Save private NR audit","Save private NR ensemble audit"),

 ("schema:'scree-v83-18b-private-1'","schema:'scree-v83-18b-ensemble-private-1'"),
 ("'private-handwriting-audit.json'","'private-handwriting-ensemble-audit.json'"),
])
patch('index.html',[("V83.18b · Handwriting qualification","V83.18b.3a · Ensemble diagnostic"),("V83.18b handwriting qualification","V83.18b.3a handwriting ensemble diagnostic"),("No saved marks or assessment inputs are changed.","No saved marks or assessment inputs are changed. The private audit includes model evidence; save it only for secure local evaluation.")])
p=out/'manifest.js';d=json.loads(p.read_text().split('=',1)[1]);d.update(diagnosticVersion='V83.18b.3a',previewBase='6e7d48327eeaad2316a41ee40e1494dced2b7992');p.write_text('export const provenance='+json.dumps(d,separators=(',',':'))+'\n')
assets={'../v73/precache.generated.js':hashlib.sha256((out.parent/'v73/precache.generated.js').read_bytes()).hexdigest()}
for f in sorted(out.rglob('*')):
 if f.is_file() and f.suffix in ('.js','.html') and f.name not in ('sw.js','offline-manifest.js'):
  assets[str(f.relative_to(out))]=hashlib.sha256(f.read_bytes()).hexdigest()
a=json.dumps(assets,separators=(',',':'))
(out/'offline-manifest.js').write_text('export const assets='+a+';\nexport const build='+json.dumps(hashlib.sha256(a.encode()).hexdigest()[:24])+';\n')
