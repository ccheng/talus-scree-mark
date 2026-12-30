// Provenance and read-only geometry evidence. No registration or scoring decisions.
import {applyAffine} from '../v73/src/scanner-grid-fit.js'
import {poseEvidence} from './pose-evidence85.js'
export const build='84.3e.15'
export const provenance=Object.freeze({build,omrPolicy:'83.18a.2',registration:'83.19f+reference-aware-veto'})
export const diagnosticFilename=kind=>kind+'-layouts-v'+build.replaceAll('.','-')+'.json'
const count=n=>Number.isSafeInteger(n)&&n>=0?n:undefined
const allowed=(v,values)=>values.includes(v)?v:undefined
const kinds=['mc','nr','wr','name']
const sources=['approved observations','verified blank','paired student layout','recurring observations','confirmed key']
const stops=['student registration failed','cropped answer area','insufficient answer block support','unexpected row','unexpected score strip','unexpected option column']
const methods=['template','template offset','template rotation','short','regional','aligned']
const outcomes=['passed','failed','not attempted']
const point=p=>({x:p.x,y:p.y,radius:p.radius})

// Same proximity predicate as locate()'s failed-registration support measurement.
// For a qualified pose apply it in fitted coordinates; this is nearby evidence,
// NOT the solver's one-to-one correspondences nor a new acceptance criterion.
export function inspectTrace(trace,blocks=[]){
 const g=trace?.geometry
 if(!g)return null
 const rowLabels=blocks.flatMap((b,i)=>b.kind==='name'?[]:b.rows.map((_,j)=>({block:i+1,kind:b.kind,row:j+1})))
 const pose=g.pose
 const project=p=>pose?{...point(p),...applyAffine(pose.matrix,{x:p.x+pose.seed[0],y:p.y+pose.seed[1]})}:point(p)
 const reference=g.reference.flat().map(project)
 const anchors=[],rows=[]
 for(const [i,row] of g.rows.entries()){
  let nearby=0
  for(const p of row){
   const q=project(p)
   const supported=g.landmarks.some(t=>Math.hypot(q.x-t.x,q.y-t.y)<=1.32*q.radius&&Math.abs(t.radius-q.radius)<=.42*q.radius)
   if(supported)nearby++
   anchors.push({...q,supported})
  }
  rows.push({...(rowLabels[i]||{}),index:i+1,reference:g.reference[i].length,selected:row.length,nearby,unsupported:row.length-nearby,weak:nearby<.55*row.length})
 }
 const a=g.attempts
 let detail
 try{detail=poseEvidence(g,rowLabels)}catch{detail={details:{verified:false},predictions:[]}}
 return {reference,anchors,landmarks:g.landmarks.map(point),rows,...detail,
  supportFrame:pose?'fitted':'untransformed',
  attempts:{direct:a.direct?'passed':'failed',offset:a.offsetAttempted?(a.offset?'passed':'failed'):'not attempted',rotation:a.rotationAttempted?(a.rotation?'passed':'failed'):'not attempted'}}
}

// Export only allowlisted categorical values and nonnegative integer counts.
// In particular geometry, coordinates, transform, landmark arrays and free
// text never leave the device through this report.
const gates=['no landmarks','no sites','initial row support','initial overall support','affine fit insufficient-evidence','affine fit insufficient-rows','affine fit fit-failed','affine fit held-out-contradiction','held residual','affine inlier support','affine bounds','extra response lane','passed','not attempted','no offset consensus','ambiguous offset','offset affine rejected','post-fit row support','rotation evidence bounds','rotation extent','rotation offset rejected','displacement bound','rotation too small','no qualified rotation','ambiguous rotation']
const hypothesisStatuses=['unavailable','insufficient independent blocks','hypothesis fit failed','hypothesis outside bounds','held rows supported','held rows contradicted']
function stageSummary(t,depth=0){
 if(!t||depth>3)return undefined
 const out={gate:allowed(t.gate,gates)}
 for(const k of ['row','support','selected','pairs','inliers','cluster','modes','surplusRows','referenceExplainedRows'])out[k]=count(t[k])
 out.fitStatus=allowed(t.fitStatus,['fit','insufficient-evidence','insufficient-rows','fit-failed','held-out-contradiction'])
 if(t.inner)out.inner=stageSummary(t.inner,depth+1)
 if(t.offset)out.offset=stageSummary(t.offset,depth+1)
 if(Array.isArray(t.probes))out.probes=t.probes.slice(0,10).map((p,i)=>({probe:i+1,...stageSummary(p,depth+1)}))
 if(Array.isArray(t.postRows))out.postRows=t.postRows.slice(0,256).map((r,i)=>({index:i+1,selected:count(r.selected),support:count(r.support)}))
 return out
}
const residual=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=10000?Math.round(n*1000)/1000:undefined
function laneSummary(l){
 if(!l)return undefined
 return {orientation:allowed(l.orientation,['horizontal rows, vertically separated']),frame:allowed(l.frame,['student raster / fitter input']),candidateRows:count(l.candidateRows),
  rows:Array.isArray(l.rows)?l.rows.slice(0,2).map(r=>({circles:count(r.circles??r.points?.length),name:count(r.name),response:count(r.response),outside:count(r.outside),blocks:Array.isArray(r.blocks)?r.blocks.slice(0,5).map(count).filter(n=>n!==undefined):undefined})):undefined}
}
function predictionSummary(list){
 if(!Array.isArray(list))return undefined
 return list.slice(0,13).map(p=>({id:typeof p.id==='string'&&/^(direct|offset|hypothesis|rotation(?:[1-9]|10))$/.test(p.id)?p.id:undefined,
  gate:allowed(p.gate,[...gates,...hypothesisStatuses]),rms:residual(p.rms),...(p.lane?{lane:laneSummary(p.lane)}:{}),rows:Array.isArray(p.rows)?p.rows.slice(0,256).map(r=>({index:count(r.index),selected:count(r.selected),support:count(r.support)})):undefined}))
}
function detailSummary(d){
 if(!d)return undefined
 if(d.verified!==true)return {verified:false}
 return {verified:true,direct:stageSummary(d.direct),offset:stageSummary(d.offset),rotation:stageSummary(d.rotation)}
}
function hypothesisSummary(h){
 if(!h)return undefined
 const o={status:allowed(h.status,hypothesisStatuses)}
 for(const k of ['trainBlocks','heldBlocks','trainingPairs','heldSelected','heldSupported'])o[k]=count(h[k])
 if(Array.isArray(h.rows))o.rows=h.rows.slice(0,256).map(r=>({index:count(r.index),block:count(r.block),held:r.held===true,selected:count(r.selected),support:count(r.support)}))
 return o
}
export function recoverySummary(trace,evidence){
 if(!trace)return undefined
 const result={source:allowed(trace.source,sources),method:allowed(trace.method,methods),stop:allowed(trace.stop,stops)}
 for(const k of ['referenceSites','fitSites','validationSites','landmarks','compatible','nearbySites','weakRows','anchors','projected'])result[k]=count(trace[k])
 if(evidence){
  result.supportFrame=allowed(evidence.supportFrame,['fitted','untransformed'])
  result.attempts=Object.fromEntries(['direct','offset','rotation'].map(k=>[k,allowed(evidence.attempts[k],outcomes)]))
  if(evidence.details??evidence.attemptDetails)result.attemptDetails=detailSummary(evidence.details??evidence.attemptDetails)
  if(evidence.hypothesis)result.hypothesis=hypothesisSummary(evidence.hypothesis)
  if(evidence.predictions?.length)result.predictions=predictionSummary(evidence.predictions)
  result.rows=evidence.rows.map(r=>({index:count(r.index),block:count(r.block),kind:allowed(r.kind,kinds),row:count(r.row),
   reference:count(r.reference),selected:count(r.selected),nearby:count(r.nearby),unsupported:count(r.unsupported),weak:r.weak===true}))
 }
 return result
}
const statuses=['Incomplete numerical panel','Different region count','Region moved or missing','Different bubble print','Different option count','Short layout mismatch','Insufficient registration support','Layout mismatch','No answer regions','Unsupported projected position','Unverified bubble print','Check the printed version','Excluded during page verification','Page needs individual verification','No marked questions selected','Select a reader','Attach and confirm a key','Unclassified hold','No regional profile','Layout registered during replay','Page could not be analysed']
const blockCounts=o=>o&&Object.fromEntries(kinds.map(k=>[k,count(o[k])]))
export function heldEntry(entry){
 const r={}
 for(const k of ['paper','position','sourceFile','sourcePage','keyFile','keyPage','width','height','candidates','textRejected','recoveredSites','responseReview','nestedRemoved'])r[k]=count(entry[k])
 for(const k of ['status','savedReason','discoveryFailure'])r[k]=allowed(entry[k],statuses)
 r.expected=blockCounts(entry.expected);r.detected=blockCounts(entry.detected)
 r.method=allowed(entry.method,methods)
 for(const k of ['inspectionRequired','identityReview'])if(typeof entry[k]==='boolean')r[k]=entry[k]
 r.geometryCheck=allowed(entry.geometryCheck,['Registered','Check recovered geometry','Check short layout'])
 if(entry.region)r.region=Object.fromEntries(['index','expectedRows','observedRows'].map(k=>[k,count(entry.region[k])]))
 if(entry.panel)r.panel=Object.fromEntries(['firstUnlinkedDigit','rowsLinked'].map(k=>[k,count(entry.panel[k])]))
 const rec=entry.recovery
 if(rec)r.recovery=recoverySummary(rec,rec.rows?{supportFrame:rec.supportFrame,attempts:rec.attempts,rows:rec.rows,attemptDetails:rec.attemptDetails,hypothesis:rec.hypothesis,predictions:rec.predictions}:null)
 return r
}
export function heldReport(pages){return {...provenance,check:'Read-only layout replay, without grading or handwriting',pages:pages.map(heldEntry)}}
