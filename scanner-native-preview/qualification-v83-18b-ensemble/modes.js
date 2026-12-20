import {provenance} from './manifest.js'
import {build} from './offline-manifest.js'
import {diagnosticRow} from './diagnostic.js'
const canonical=(kind,v)=>typeof v==='string'&&kind==='MC'?(v.trim()?[...v.trim()].sort().join(''):' '):v
const decision=(d,kind)=>d&&!d.reason&&typeof d.value==='string'?{status:'automatic',value:canonical(kind,d.value),method:d.method,sources:d.sources}:{status:'review',reason:d?.reason||'No resolved response'}
function cropBoxes(a){
 return (a?.originals||[]).map(b=>{
  if(!b)return null
  const c=document.createElement('canvas');c.width=b.width;c.height=b.height
  const g=c.getContext('2d'),d=g.createImageData(b.width,b.height)
  for(let i=0;i<b.pixels.length;i++){d.data.set([b.pixels[i],b.pixels[i],b.pixels[i],255],4*i)}
  try{g.putImageData(d,0,0);return c.toDataURL()}finally{c.width=c.height=1}
 })
}
export function modeRow({q,item,reading,candidate,prior,omr,handwriting,acquisition,image,result,capture}){
 const kind=q.id.slice(0,2),v=typeof item.effective==='string'?item.effective:typeof item.raw==='string'?item.raw:reading?.value,actual=!item.pending&&Number.isFinite(item.points)&&typeof v==='string'?{status:'automatic',value:canonical(kind,v)}:{status:'review',reason:item.trace?.reason||item.reason}
 const modes=kind==='NR'?{omr:decision(omr,kind),hand:decision(handwriting,kind),before:decision(prior,kind),combined:decision(candidate,kind)}:{omr:actual,before:actual,combined:actual}
 if(kind==='NR'&&(actual.status!==modes.combined.status||actual.status==='automatic'&&actual.value!==modes.combined.value))throw Error('Candidate selection differs from grading boundary')
 let visual
 if(kind==='NR')try{visual={...capture(image,result,item),boxes:cropBoxes(acquisition)}}catch{}
 return {id:q.id,kind,modes,ensembleDiagnostic:kind==='NR'?diagnosticRow(acquisition):undefined,handwritingEvidence:kind==='NR'&&reading?.hand?{status:reading.hand.status,aligned:reading.hand.aligned,value:reading.hand.value,slots:reading.hand.slots}:undefined,acquisition:kind==='NR'?{status:reading?.hand?.status||'unavailable',aligned:reading?.hand?.aligned===true,boxes:acquisition?.originals?.filter(Boolean).length||0,failure:acquisition?.failure,poses:acquisition?.cnnEvaluations??(reading?.hand?.slots?.flatMap(s=>s?.cnn||[]).filter(Boolean).length||0),tiny:reading?.hand?.slots?.flatMap(s=>s?.tiny||[]).filter(Boolean).length||0}:null,visual}
}
export function rowsOf(run){
 const rows=[]
 for(const p of run.pages){
  const indexed=new Map((p.modeItems||[]).map(r=>[r.id,r]))
  if(p.status==='automatic'&&indexed.size!==p.ids.length)throw Error('Incomplete evaluated page')
  for(const id of p.ids){
   const kind=id.slice(0,2),r=indexed.get(id)||{id,kind,acquisition:null}
   const held={status:'held',reason:p.reason||p.stage}
   const modes=p.status==='automatic'?r.modes:{omr:held,before:held,combined:held,...(kind==='NR'?{hand:held}:{})}
   rows.push({...r,modes,...(kind==='NR'&&!r.ensembleDiagnostic?{ensembleDiagnostic:{status:'unavailable',reason:'no acquisition record'}}:{}),key:JSON.stringify([p.k,p.i,p.p,id]),version:p.k+1,paper:p.i+1,page:p.p+1})
  }
 }
 return rows
}
const count=()=>({total:0,automatic:0,review:0,held:0,verifiedAutomatic:0,correct:0,incorrect:0,ambiguousAutomatic:0})
export function summarize(rows,refs=new Map()){
 const change=()=>({newlyAccepted:0,newlyWithheld:0,changedReading:0,verifiedNewlyAccepted:0,correctNewlyAccepted:0,ambiguousNewlyAccepted:0})
 const out={schema:'scree-v83-18b-counts-1',...provenance,diagnosticBuild:build,ensembleDiagnostics:{recorded:0,incomplete:0,unavailable:0,v68:0,v69:0,v72:0,v73:0},all:{omr:count(),before:count(),combined:count()},nr:{omr:count(),hand:count(),before:count(),combined:count()},
 acquisition:{total:0,completeFrames:0,aligned:0,withCnn:0,withTiny:0,verified:0,uncertain:0,conflict:0,noFrame:0,unavailable:0,failures:{}},changes:change(),changesFromPrior:change()}
 function add(c,d,ref){c.total++;c[d.status]++;if(d.status==='automatic'&&ref!==undefined){if(ref===null)c.ambiguousAutomatic++;else {c.verifiedAutomatic++;c[d.value===ref?'correct':'incorrect']++}}}
 for(const r of rows){
  if(!['MC','NR'].includes(r.kind))continue
  const ref=refs.get(r.key)||{},m=r.modes
  for(const k of ['omr','before','combined'])add(out.all[k],m[k],ref[k==='omr'?'omr':'combined'])
  if(r.kind==='NR'){
   for(const k of ['omr','hand','before','combined'])add(out.nr[k],m[k],ref[k==='hand'?'hand':k==='omr'?'omr':'combined'])
   const d=r.ensembleDiagnostic,o=out.ensembleDiagnostics; o[d?.status==='recorded'?'recorded':d?.status==='capture-incomplete'?'incomplete':'unavailable']++;for(const [k,v] of [['v68',d?.ensembleOutputs?.stack],['v69',d?.ensembleOutputs?.character],['v72',d?.ensembleOutputs?.v72],['v73',d?.ensembleOutputs?.v73]])if(v&&!v.unavailable&&v.reason!=='comparison failed')o[k]++;
   const a=r.acquisition||{},x=out.acquisition;x.total++;x.completeFrames+=Number(a.boxes===4);x.aligned+=Number(a.aligned===true);x.withCnn+=Number(a.poses>0);x.withTiny+=Number(a.tiny>0)
   if(['cnn-runtime','cnn-result','tiny-runtime','evidence-assembly'].includes(a.failure))x.failures[a.failure]=(x.failures[a.failure]||0)+1
   x[({verified:'verified',uncertain:'uncertain',conflict:'conflict','no frame':'noFrame'})[a.status]||'unavailable']++
  }
  for(const [baseline,c] of [[m.omr,out.changes],[m.before,out.changesFromPrior]]){
  if(m.combined.status==='automatic'&&baseline.status!=='automatic'){
   c.newlyAccepted++
   if(ref.combined===null)c.ambiguousNewlyAccepted++
   else if(ref.combined!==undefined){c.verifiedNewlyAccepted++;c.correctNewlyAccepted+=Number(m.combined.value===ref.combined)}
  }
  if(m.combined.status!=='automatic'&&baseline.status==='automatic')c.newlyWithheld++
  if(m.combined.status==='automatic'&&baseline.status==='automatic'&&m.combined.value!==baseline.value)c.changedReading++
  }
 }
 return out
}
