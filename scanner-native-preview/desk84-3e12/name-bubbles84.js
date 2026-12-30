// Name-only adapter for the qualified printed-symbol OMR policy.
import {readPrintedGroups,policy} from './recognition15.js'
import {grayAt} from '../v73/src/omr-image.js'
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ',symbols=('*'+alphabet)
// A printed glyph can vary in darkness without any student mark. Compare only
// held, sub-light, binary-blank candidates against independent same-letter
// background witnesses. The mark classifier and its thresholds stay frozen.
const offsets=[]
for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(Math.hypot(x,y)<=6)offsets.push([x*.11,y*.11])
const inkPatch=(g,p,dx=0,dy=0)=>offsets.map(([u,v])=>1-grayAt(g,p.x+(u+dx)*p.radius,p.y+(v+dy)*p.radius)/255)
function printResidual(g,target,peer,boundary){
 const a=inkPatch(g,target)
 let best=Infinity
 // Allow sub-radius sampling variation, not arbitrary repositioning.
 const coarse=[-.1,0,.1],fine=[-.1,-.075,-.05,-.025,0,.025,.05,.075,.1]
 const search=[...coarse.flatMap(y=>coarse.map(x=>[x,y])),...fine.flatMap(y=>fine.map(x=>[x,y])).filter(([x,y])=>!coarse.includes(x)||!coarse.includes(y))]
 for(const [dx,dy] of search){
  // Use the qualified coverage aperture's .12 foreground boundary.
  // No fitted background/intercept: broad faint graphite cannot be explained
  // by increasing the intensity of the preprinted strokes.
  const b=inkPatch(g,peer,dx,dy).map(v=>v>=.12?v:0)
  const norm=b.reduce((s,v)=>s+v*v,0)
  if(!norm||a.some(v=>!Number.isFinite(v)))continue
  const gain=a.reduce((s,v,i)=>s+v*b[i],0)/norm
  const residual=a.reduce((s,v,i)=>s+Math.abs(v-Math.min(1,gain*b[i])),0)/a.length
  best=Math.min(best,residual)
  // Stop once a witness meets the unchanged bound; refine only a failed coarse search.
  if(best<boundary)return best
 }
 return best
}
function blankPrintEvidence(g,groups,readings,i){
 const q=readings[i],noise=q.spatial.noise,boundary=2*Math.max(.012,noise??.012)
 const checks=[],result=(status,printedBlank)=>({status,noise,boundary,checks,printedBlank})
 if(q.state!=='UNCERTAIN')return result('not-uncertain')
 if(!Number.isFinite(noise))return result('noise-unavailable')
 if(q.scores.some(s=>!Number.isFinite(s)||s>.28))return result('not-binary-blank')
 if(q.qualification.some(e=>!e.failures.length||e.failures.includes('Invalid sampling geometry')))return result('qualified-mark-or-invalid-geometry')
 const held=q.qualification.filter(e=>e.groupReview)
 if(!held.length)return result('no-calibrated-held-candidates')
 for(const e of held){
  const check={symbol:e.symbol,controls:e.controls,observed:e.observed,binary:e.binary,rawGray:e.rawGray}
  checks.push(check)
  if(e.controls<2||!Number.isFinite(e.observed)||e.observed>=policy.light){
   check.status='outside-calibrated-sub-light-envelope';return result(check.status)
  }
  const target=groups[i].find(c=>c.symbol===e.symbol).p
  const peers=readings.flatMap((r,j)=>{
   if(j===i||r.state==='UNAVAILABLE')return []
   const k=r.qualification.findIndex(c=>c.symbol===e.symbol),c=r.qualification[k]
   if(!c||!c.failures.length||c.groupReview||!Number.isFinite(c.observed)||c.observed>=boundary||
    !Number.isFinite(c.binary)||c.binary>.28||c.rawGray>.25)return []
   return [{p:groups[j][k].p,raw:c.rawGray}]
  }).sort((a,b)=>a.raw-b.raw)
  check.eligibleWitnesses=peers.length
  if(peers.length<2){check.status='insufficient-clean-witnesses';return result(check.status)}
  check.residuals=peers.slice(0,2).map(p=>printResidual(g,target,p.p,boundary))
  if(!check.residuals.every(r=>r<boundary)){check.status='print-residual-above-boundary';return result(check.status)}
  check.status='qualified-print-witnesses'
 }
 return result('qualified-printed-blank',checks.map(({symbol,residuals})=>({symbol,residuals,boundary})))
}
export function nameBubbleSlots(g,rows){
 const supported=rows.map(row=>{
  if(![26,27].includes(row.length))return false
  if(row.some(p=>p.unreadable||![p.x,p.y,p.radius].every(Number.isFinite)||p.radius<2.5||
   Math.round(p.x)<p.radius||Math.round(p.y)<p.radius||Math.round(p.x)+p.radius>=g.width||Math.round(p.y)+p.radius>=g.height))return false
  if(!row.some(p=>p.projected))return true
  // A missing contour is not missing ink. Only trust projected apertures
  // from a qualified template, with distributed local observed ring support.
  const observed=row.map((p,i)=>!p.projected&&p.ringDetected?i:-1).filter(i=>i>=0)
  return row.every(p=>p.registered)&&observed.length>=.55*row.length&&
   observed[0]<row.length/3&&observed.at(-1)>=2*row.length/3
 })
 const groups=rows.flatMap((row,i)=>supported[i]?[row.map((p,j)=>({p,symbol:symbols[j+27-row.length]}))]:[])
 const readings=readPrintedGroups(g,groups)
 let j=0
 return supported.map(ok=>{
  if(!ok)return {state:'missing',reason:'Name row geometry unavailable',blankDiagnostic:{build:'84.3e.12',omrState:'UNAVAILABLE',status:'row-geometry-unavailable'}}
  const i=j++,q=readings[i],candidates=q.qualification.filter(e=>alphabet.includes(e.symbol)&&(!e.failures.length||e.groupReview)).map(e=>e.symbol)
  const evidence={scores:q.scores,candidates,qualification:q.qualification,veto:q.veto,reason:q.reason,blankDiagnostic:{build:'84.3e.12',omrState:q.state,noise:q.spatial.noise,boundary:2*Math.max(.012,q.spatial.noise??.012),status:'frozen-omr-result'}}
  if(q.state==='MARKED'&&alphabet.includes(q.value))return {...evidence,state:'clear',letter:q.value}
  if(q.state==='BLANK'||q.state==='MARKED'&&q.value==='*')return {...evidence,state:'blank'}
  const {printedBlank,...diagnostic}=blankPrintEvidence(g,groups,readings,i)
  Object.assign(evidence.blankDiagnostic,diagnostic)
  if(printedBlank)return {...evidence,state:'blank',candidates:[],reason:'Same-symbol printed background; no added mark',originalOMRState:q.state,printedBlank}
  return {...evidence,state:q.state==='UNAVAILABLE'?'missing':'ambiguous'}
 })
}

// Single-row, allowlisted diagnostic. No letters, name strings, images, source
// identifiers, absolute geometry, candidate order, OCR outputs or timestamps.
const diagnosticStatuses=new Set(['row-geometry-unavailable','frozen-omr-result','not-uncertain','noise-unavailable','not-binary-blank','qualified-mark-or-invalid-geometry','no-calibrated-held-candidates','outside-calibrated-sub-light-envelope','insufficient-clean-witnesses','print-residual-above-boundary','qualified-print-witnesses','qualified-printed-blank'])
const number=v=>Number.isFinite(v)?v:null
const safeStatus=v=>diagnosticStatuses.has(v)?v:'unavailable'
export function blankRowReport(slot){
 const d=slot?.blankDiagnostic
 if(d?.build!=='84.3e.12'||!['ambiguous','missing','blank'].includes(slot.state))return null
 const q=slot.qualification||[]
 const numeric=e=>({controls:number(e.controls),observed:number(e.observed),binary:number(e.binary),rawGray:number(e.rawGray)})
 const ordered=a=>a.sort((x,y)=>(y.observed??-1)-(x.observed??-1)||JSON.stringify(x).localeCompare(JSON.stringify(y)))
 const max=k=>number(Math.max(...q.map(e=>e[k]).filter(Number.isFinite)))
 return {schema:1,build:d.build,finalState:slot.state,omrState:['MARKED','BLANK','UNCERTAIN','MULTIPLE','UNAVAILABLE'].includes(d.omrState)?d.omrState:'UNAVAILABLE',
  status:safeStatus(d.status),noise:number(d.noise),blankBoundary:number(d.boundary),sites:q.length,qualifiedMarks:q.filter(e=>!e.failures?.length).length,
  maxBinary:max('binary'),maxRawGray:max('rawGray'),maxObserved:max('observed'),invalidSites:q.filter(e=>e.failures?.includes('Invalid sampling geometry')).length,
  heldCandidates:ordered(q.filter(e=>e.groupReview).map(numeric)),
  printChecks:ordered((d.checks||[]).map(e=>({...numeric(e),status:safeStatus(e.status),eligibleWitnesses:number(e.eligibleWitnesses),residuals:(e.residuals||[]).map(number)})))}
}
