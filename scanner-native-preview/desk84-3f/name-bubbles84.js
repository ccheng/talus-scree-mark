import {spatialMcFeatures} from '../v73/src/scanner-mc-dominance-shadow.js'
// Name-only adapter for the qualified printed-symbol OMR policy.
import {readPrintedGroups,policy} from './recognition15.js'
import {rim} from '../v73/src/scanner-collective.js'
import {grayAt} from '../v73/src/omr-image.js'
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ',symbols=('*'+alphabet)
// A printed glyph can vary in darkness without any student mark. Compare only
// held, sub-light, binary-blank candidates against independent same-letter
// background witnesses. The mark classifier and its thresholds stay frozen.
const offsets=[]
for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(Math.hypot(x,y)<=6)offsets.push([x*.11,y*.11])
// Sample paper outside all registered bubble apertures. Never estimate the
// paper from the interior being classified, or fit an intercept to the ink.
// Bright-side estimates from several neighbors prevent darkening around one
// bubble (e.g. an extended erasure or mark) from lowering its paper baseline.
function paperEstimator(g,groups,rows){
 const points=rows.flat().filter(p=>[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0),cache=new Map(),neighborCache=new Map()
 function measure(p){
  if(cache.has(p))return cache.get(p)
  const sectors=Array.from({length:4},()=>[])
  for(let k=0;k<16;k++)for(const r of [1.25,1.45]){
   const a=2*Math.PI*(k+.5)/16,x=p.x+Math.cos(a)*p.radius*r,y=p.y+Math.sin(a)*p.radius*r
   if(points.some(q=>q!==p&&(x-q.x)**2+(y-q.y)**2<=(1.12*q.radius)**2))continue
   const v=grayAt(g,x,y)
   if(Number.isFinite(v))sectors[Math.floor(k/4)].push(v)
  }
  const quantile=a=>a.sort((x,y)=>x-y)[Math.ceil(.75*a.length)-1]
  const samples=sectors.flat(),supported=sectors.filter(a=>a.length>=3)
  const value=samples.length>=12&&supported.length>=3?Math.max(...supported.map(quantile)):null
  // Reject a dark reference using the existing printed-control .25 raw darkness ceiling.
  const result={value:value>=255*.75?value:null,samples:samples.length,sectors:supported.length}
  cache.set(p,result);return result
 }
 for(const row of groups)for(const [i,c] of row.entries())neighborCache.set(c.p,row.slice(Math.max(0,i-2),i+3).filter(q=>q!==c).map(q=>q.p))
 return p=>{
  const own=measure(p),peers=(neighborCache.get(p)||[]).map(measure).filter(q=>Number.isFinite(q.value))
  return {value:Number.isFinite(own.value)&&peers.length>=2?Math.max(own.value,...peers.map(q=>q.value)):null,samples:own.samples,sectors:own.sectors,neighbors:peers.length}
 }
}
const inkPatch=(g,p,paper,dx=0,dy=0)=>offsets.map(([u,v])=>Math.max(0,(paper-grayAt(g,p.x+(u+dx)*p.radius,p.y+(v+dy)*p.radius))/255))
// Compare added darkness only. Nearby samples of the same printed stroke
// tolerate small differences in the rasterization of a thin label.
function printResidual(g,target,peer,targetPaper,peerPaper){
 const a=inkPatch(g,target,targetPaper),b=inkPatch(g,peer,peerPaper)
 const nearby=[b]
 for(const x of [-.1,0,.1])for(const y of [-.1,0,.1])if(x||y)nearby.push(inkPatch(g,peer,peerPaper,x,y))
 const envelope=b.map((v,i)=>Math.max(...nearby.map(p=>p[i])))
 const gain=Math.max(1,a.reduce((s,v,i)=>s+v*b[i],0)/(b.reduce((s,v)=>s+v*v,0)||1))
 const clear=a.filter((v,i)=>envelope[i]===0)
 const excess=a.reduce((s,v,i)=>s+Math.max(0,v-gain*envelope[i]),0)/a.length
 const uncovered=clear.length?clear.reduce((s,v)=>s+v,0)/clear.length:null
 return {residual:Math.max(uncovered??0,excess),uncovered,count:clear.length,excess}
}
// Sample native pixels. Interpolation can fill gaps between thin strokes.
// Check for a dark field or a solid patch inside the grey aperture.
function continuousInk(g,p,paper,boundary,recurs){
 const r=p.radius,extent=Math.floor(.68*r),cx=Math.round(p.x),cy=Math.round(p.y)
 const ink=(x,y)=>(paper-g.values[(cy+y)*g.width+cx+x])/255
 let white=false
 for(let y=-extent;y<=extent;y++)for(let x=-extent;x<=extent;x++){
  if(Math.hypot(x,y)<=.5*r&&ink(x,y)<boundary)white=true
  for(const [size,limit] of [[Math.ceil(.2*r),.28],[Math.ceil(.4*r),policy.light]]){
   const far=t=>Math.max(Math.abs(t),Math.abs(t+size-1))
   if(Math.hypot(far(x),far(y))>.68*r)continue
   let solid=true
   for(let j=y;j<y+size&&solid;j++)for(let i=x;i<x+size;i++)if(ink(i,j)<limit){solid=false;break}
   if(solid){
    const matches=recurs(x,y,size,limit,ink)
    if(matches===null||matches<2)return {kind:limit===policy.light?'light-patch':'dark-patch',size,matches}
   }
  }
 }
 return white?null:{kind:"dark-field"}
}
function blankPrintEvidence(g,groups,readings,i,paper){
 const q=readings[i],noise=q.spatial.noise,boundary=2*Math.max(.012,noise??.012)
 const confirmed=new Map()
 const checks=[],result=(status,printedBlank)=>({status,noise,boundary,checks,printedBlank})
 if(q.state!=='UNCERTAIN')return result('not-uncertain')
 if(!Number.isFinite(noise))return result('noise-unavailable')
 if(q.scores.some(s=>!Number.isFinite(s)||s>.28))return result('not-binary-blank')
 if(q.qualification.some(e=>!e.failures.length||e.failures.includes('Invalid sampling geometry')))return result('qualified-mark-or-invalid-geometry')
 const held=q.qualification.filter(e=>e.groupReview)
 if(!held.length)return result('no-calibrated-held-candidates')
  const controls=e=>readings.flatMap((r,j)=>{
   if(j===i||r.state==='UNAVAILABLE')return []
   const k=r.qualification.findIndex(c=>c.symbol===e.symbol),c=r.qualification[k]
   if(!c||!c.failures.length||c.groupReview||!Number.isFinite(c.observed)||c.observed>=boundary||
    !Number.isFinite(c.binary)||c.binary>.28||c.rawGray>.25)return []
   return [{p:groups[j][k].p,raw:c.rawGray}]
  })
 for(const e of held){
  const check={symbol:e.symbol,controls:e.controls,observed:e.observed,binary:e.binary,rawGray:e.rawGray}
  checks.push(check)
  if(e.controls<2||!Number.isFinite(e.observed)||e.observed>=policy.light){
   check.status='outside-calibrated-sub-light-envelope';return result(check.status)
  }
  const target=groups[i].find(c=>c.symbol===e.symbol).p
  const peers=controls(e)
  // Prefer close print densities among controls already cleared by OMR.
  peers.sort((a,b)=>Math.abs(a.raw-e.rawGray)-Math.abs(b.raw-e.rawGray))
  check.eligibleWitnesses=peers.length
  if(peers.length<2){check.status='insufficient-clean-witnesses';return result(check.status)}
  const targetPaper=paper(target)
  check.targetPaper=targetPaper
  const usable=peers.map(({p})=>({p,bg:paper(p)})).filter(w=>Number.isFinite(w.bg.value))
  if(!Number.isFinite(targetPaper.value)||usable.length<2){check.status='paper-background-unavailable';return result(check.status)}
  // Each independent reference gets one vote. Keep sparse-background outliers
  // visible in diagnostics without giving an individual reference veto power.
  const votes=usable.map(({p,bg})=>({...printResidual(g,target,p,targetPaper.value,bg.value),bg}))
  check.votes=votes
  const agreeing=votes.filter(v=>Number.isFinite(v.residual)&&v.residual<boundary)
  const selected=(agreeing.length>=2?agreeing:votes).slice(0,2)
  check.peerPapers=selected.map(v=>v.bg)
  check.residuals=selected.map(v=>v.residual)
  if(agreeing.length<2){check.status='print-residual-above-boundary';return result(check.status)}
  // Compare native samples where a majority of controls show paper. The
  // median resists isolated stroke displacement and detects distributed haze.
  const deltas=[],r=target.radius
  for(let y=-Math.floor(.68*r);y<=.68*r;y++)for(let x=-Math.floor(.68*r);x<=.68*r;x++){
   if(Math.hypot(x,y)>.68*r)continue
   const levels=usable.map(({p,bg})=>(bg.value-grayAt(g,Math.round(p.x)+x*p.radius/r,Math.round(p.y)+y*p.radius/r))/255).sort((a,b)=>a-b)
   const base=levels[Math.floor(levels.length/2)]
   if(base<boundary)deltas.push((targetPaper.value-grayAt(g,Math.round(target.x)+x,Math.round(target.y)+y))/255-base)
  }
  deltas.sort((a,b)=>a-b)
  if(deltas.length>=offsets.length/4&&deltas[Math.floor(deltas.length/2)]>=boundary){check.status='distributed-ink';return result(check.status)}
  confirmed.set(e,usable.filter((w,n)=>votes[n].residual<boundary))
  check.status='qualified-print-witnesses'
 }
 // A weak mark can fall below groupReview while another letter holds the row.
 for(const [k,{p}] of groups[i].entries()){
  const value=paper(p).value
  if(!Number.isFinite(value))return result('paper-background-unavailable')
  // For held sites, the same two peers must explain both the whole glyph
  // and the patch. Dark patches require full coverage and per-pixel agreement.
  const e=q.qualification[k]
  const recurs=(x,y,size,limit,ink)=>{
   if(!Number.isFinite(e.observed)||e.observed>=policy.light)return 0
   const dark=limit!==policy.light
   if(dark&&!confirmed.has(e))return null
   const peers=confirmed.get(e)??(e.groupReview||e.observed>=boundary?[]:controls(e))
   const matches=peers.filter(({p:ref})=>{
    const bg=paper(ref).value
    if(!Number.isFinite(bg))return false
    let covered=0,delta=0
    for(let v=y;v<y+size;v++)for(let u=x;u<x+size;u++){
     const sample=(bg-grayAt(g,Math.round(ref.x)+u*ref.radius/p.radius,Math.round(ref.y)+v*ref.radius/p.radius))/255
     // A local pencil stroke must not be cancelled by lighter pixels elsewhere.
     if(dark&&(!(sample>=limit)||!(Math.abs(ink(u,v)-sample)<boundary)))return false
     if(sample>=limit)covered++
     delta+=ink(u,v)-sample
    }
    return covered>size*size/2&&Math.abs(delta)<boundary*size*size
   })
   return matches.length
  }
  const veto=continuousInk(g,p,value,boundary,recurs)
  if(veto){return {...result('continuous-ink'),veto:{...veto,held:!!e.groupReview,observed:e.observed}}}
 }
 return result('qualified-printed-blank',checks.map(({symbol,residuals})=>({symbol,residuals,boundary})))
}
// Observational only. Use the frozen bank eligibility and both original
// apertures. Compare the two lightest references with the middle pair.
function profileRows(g,groups,readings){
 const bank=new Map()
 const rows=groups.map((row,i)=>row.map(({p,symbol},k)=>{
  const e=readings[i].qualification[k]
  const local=spatialMcFeatures(g,{quality:{usable:true,background:255,contrast:255},evidence:{source:p,sourceRadius:p.radius}})?.mean
  const c={i,e,local,symbol}
  if(Number.isFinite(local)&&local<=.25&&Number.isFinite(e.rawGray)&&e.rawGray<=.25&&Number.isFinite(e.binary)&&e.binary<=.28&&(!p.projected||p.registered)){
   if(!bank.has(symbol))bank.set(symbol,[])
   bank.get(symbol).push(c)
  }
  return c
 }))
 const median=a=>a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null
 return rows.map((row,i)=>{
  const boundary=2*Math.max(.012,readings[i].spatial.noise??.012)
  const values=[]
  for(const {e,local,symbol} of row){
   const peers=(bank.get(symbol)||[]).filter(c=>c.i!==i).sort((a,b)=>a.e.rawGray-b.e.rawGray)
   if(peers.length<2||peers.length!==e.controls||!Number.isFinite(e.observed)||!Number.isFinite(local))continue
   const baseline=median(peers.map(c=>c.e.rawGray))
   const alt=Math.max(e.rawGray-baseline,local-median(peers.map(c=>c.local)))
   values.push({current:e.observed,alt,lift:baseline-(peers[0].e.rawGray+peers[1].e.rawGray)/2})
  }
  const middle=k=>median(values.map(v=>v[k]).sort((a,b)=>a-b))
  return {compared:values.length,currentMedian:middle('current'),alternateMedian:middle('alt'),referenceLift:middle('lift'),
   above:values.filter(v=>v.current>=boundary).length,alternateAbove:values.filter(v=>v.alt>=boundary).length}
 })
}
export function nameBubbleSlots(g,rows){
 const geometry=rows.map(row=>{
  if(![26,27].includes(row.length))return {status:"unsupported-row-length",sites:row.length}
  const invalid=row.filter(p=>p.unreadable||![p.x,p.y,p.radius].every(Number.isFinite)||p.radius<2.5||
   Math.round(p.x)<p.radius||Math.round(p.y)<p.radius||Math.round(p.x)+p.radius>=g.width||Math.round(p.y)+p.radius>=g.height).length
  if(invalid)return {status:"invalid-row-apertures",sites:row.length,invalid}
  if(!row.some(p=>p.projected))return {status:"supported",sites:row.length}
  // A missing contour is not missing ink. Only trust projected apertures
  // from a qualified template, with distributed local observed ring support.
  const observed=row.map((p,i)=>!p.projected&&p.ringDetected?i:-1).filter(i=>i>=0)
  const distributed=observed[0]<row.length/3&&observed.at(-1)>=2*row.length/3
  const registered=row.every(p=>p.registered)
  // Reuse discovery's 24/32 rim test at the registered template centre.
  // When contour support fails require independent evidence at every projection.
  if(registered&&observed.length>=2&&(!distributed||observed.length<.55*row.length)&&
     row.every(p=>p.projected?p.expected&&p.expected.x===p.x&&p.expected.y===p.y&&
      p.expected.radius===p.radius&&p.rim>=24&&rim(g,p)>=24:p.ringDetected))
   return {status:"supported",sites:row.length}
  return {status:!registered?"unregistered-projection":observed.length<.55*row.length?"insufficient-ring-support":!distributed?"undistributed-ring-support":"supported",sites:row.length,observed:observed.length,projected:row.filter(p=>p.projected).length,distributed}
 })
 const supported=geometry.map(q=>q.status==="supported")
 const groups=rows.flatMap((row,i)=>supported[i]?[row.map((p,j)=>({p,symbol:symbols[j+27-row.length]}))]:[])
 const readings=readPrintedGroups(g,groups),paper=paperEstimator(g,groups,rows)
 const profiles=profileRows(g,groups,readings)
 let j=0
 return supported.map((ok,rowIndex)=>{
  if(!ok)return {state:'missing',reason:'Name row geometry unavailable',blankDiagnostic:{build:'84.3e.19',omrState:'UNAVAILABLE',status:'row-geometry-unavailable',geometry:geometry[rowIndex]}}
  const i=j++,q=readings[i],candidates=q.qualification.filter(e=>alphabet.includes(e.symbol)&&(!e.failures.length||e.groupReview)).map(e=>e.symbol)
  const evidence={scores:q.scores,candidates,qualification:q.qualification,veto:q.veto,reason:q.reason,blankDiagnostic:{build:'84.3e.19',omrState:q.state,profile:profiles[i],noise:q.spatial.noise,boundary:2*Math.max(.012,q.spatial.noise??.012),status:'frozen-omr-result'}}
  if(q.state==='MARKED'&&alphabet.includes(q.value))return {...evidence,state:'clear',letter:q.value}
  if(q.state==='BLANK'||q.state==='MARKED'&&q.value==='*')return {...evidence,state:'blank'}
  const {printedBlank,...diagnostic}=blankPrintEvidence(g,groups,readings,i,paper)
  Object.assign(evidence.blankDiagnostic,diagnostic)
  if(printedBlank)return {...evidence,state:'blank',candidates:[],reason:'Same-symbol printed background; no added mark',originalOMRState:q.state,printedBlank}
  return {...evidence,state:q.state==='UNAVAILABLE'?'missing':'ambiguous'}
 })
}

// Single-row, allowlisted diagnostic. No letters, name strings, images, source
// identifiers, absolute geometry, candidate order, OCR outputs or timestamps.
const diagnosticStatuses=new Set(['distributed-ink','continuous-ink','row-geometry-unavailable','frozen-omr-result','not-uncertain','noise-unavailable','not-binary-blank','qualified-mark-or-invalid-geometry','no-calibrated-held-candidates','outside-calibrated-sub-light-envelope','insufficient-clean-witnesses','print-residual-above-boundary','qualified-print-witnesses','qualified-printed-blank','paper-background-unavailable'])
const number=v=>Number.isFinite(v)?v:null
const geometryStatuses=new Set(['unsupported-row-length','invalid-row-apertures','unregistered-projection','insufficient-ring-support','undistributed-ring-support','supported'])
const paperReport=p=>p?{gray:number(p.value),samples:number(p.samples),sectors:number(p.sectors),neighbors:number(p.neighbors)}:null
const safeStatus=v=>diagnosticStatuses.has(v)?v:'unavailable'
export function blankRowReport(slot){
 const d=slot?.blankDiagnostic
 if(d?.build!=='84.3e.19'||!['ambiguous','missing','blank'].includes(slot.state))return null
 const q=slot.qualification||[]
 const numeric=e=>({controls:number(e.controls),observed:number(e.observed),binary:number(e.binary),rawGray:number(e.rawGray)})
 const ordered=a=>a.sort((x,y)=>(y.observed??-1)-(x.observed??-1)||JSON.stringify(x).localeCompare(JSON.stringify(y)))
 const max=k=>number(Math.max(...q.map(e=>e[k]).filter(Number.isFinite)))
 return {schema:1,build:d.build,finalState:slot.state,omrState:['MARKED','BLANK','UNCERTAIN','MULTIPLE','UNAVAILABLE'].includes(d.omrState)?d.omrState:'UNAVAILABLE',
  inkVeto:d.veto?{kind:['dark-field','dark-patch','light-patch'].includes(d.veto.kind)?d.veto.kind:'unavailable',
   size:number(d.veto.size),matchingPatches:number(d.veto.matches),held:d.veto.held===true,observed:number(d.veto.observed)}:null,
  profile:d.profile?{compared:number(d.profile.compared),currentMedian:number(d.profile.currentMedian),alternateMedian:number(d.profile.alternateMedian),referenceLift:number(d.profile.referenceLift),above:number(d.profile.above),alternateAbove:number(d.profile.alternateAbove)}:null,
  status:safeStatus(d.status),noise:number(d.noise),blankBoundary:number(d.boundary),sites:q.length,qualifiedMarks:q.filter(e=>!e.failures?.length).length,
  geometry:d.geometry?{status:geometryStatuses.has(d.geometry.status)?d.geometry.status:'unavailable',sites:number(d.geometry.sites),invalid:number(d.geometry.invalid),observed:number(d.geometry.observed),projected:number(d.geometry.projected),distributed:typeof d.geometry.distributed==='boolean'?d.geometry.distributed:null}:null,
  maxBinary:max('binary'),maxRawGray:max('rawGray'),maxObserved:max('observed'),invalidSites:q.filter(e=>e.failures?.includes('Invalid sampling geometry')).length,
  heldCandidates:ordered(q.filter(e=>e.groupReview).map(numeric)),
  printChecks:ordered((d.checks||[]).map(e=>({...numeric(e),status:safeStatus(e.status),eligibleWitnesses:number(e.eligibleWitnesses),
   comparisons:(e.votes||[]).map(v=>({uncoveredSamples:number(v.count),uncoveredMean:number(v.uncovered),excess:number(v.excess),residual:number(v.residual)})).sort((a,b)=>a.residual-b.residual),
   targetPaper:paperReport(e.targetPaper),peerPapers:(e.peerPapers||[]).map(paperReport),residuals:(e.residuals||[]).map(number)})))}
}
