// One region contract for the key, recurring student geometry and later papers.
// Dispatch to frozen baselines only for explicitly selected older workflows.
import {outerSites,scoreTail,runs,verifiedSites,discover,align,registerStudent,style,regionalBatch,extra} from '../qualification-v83-18b-ensemble/candidate/regions78.js?v=80'
import {recurring,register,numberedLayout,rim} from '../v73/src/scanner-collective.js'
import {applyAffine} from '../v73/src/scanner-grid-fit.js'
import {recover} from '../v73/src/scanner-probes-v71.js'
import {recoverRotated} from './rotation-experiment.js'
import {contextualPage,classifySites,reconcile} from '../qualification-v83-18b-ensemble/scanner-context-v62.js'
import {toGrayImage} from '../v73/src/omr-image.js'

function geometry(blocks){
 // Excluded MC rows are still physical registration anchors.
 return {mc:blocks.filter(b=>b.kind==='mc').flatMap(b=>b.rows),
  nr:blocks.filter(b=>b.kind==='nr').map(b=>b.rows.flat())}
}
function replaceSites(blocks,l){
 let m=0,n=0
 const out=blocks.map(b=>{
  if(b.kind==='mc')return {...b,rows:b.rows.map(()=>l.mc[m++])}
  if(b.kind!=='nr')return b
  const sites=l.nr[n++]
  return {...b,rows:[sites.slice(0,2),...Array.from({length:10},(_,i)=>sites.slice(i*4+2,i*4+6))]}
 })
 if(m!==l.mc.length||n!==l.nr.length)throw Error('Region count changed')
 return out
}
const same=(a,b)=>a.length===b.length&&a.every((row,i)=>row.length===b[i].length&&
 row.every((p,j)=>Math.hypot(p.x-b[i][j].x,p.y-b[i][j].y)<p.radius*.65))

export {verifiedSites}
export async function contextSites(g,signal){
 const counts={textRejected:0,ocrChecked:0,ocrRejected:0,ocrUnavailable:0}
 const input=await contextualPage(g,signal,counts)
 signal.throwIfAborted()
 g.context={...counts,textRejected:input.text.length}
 return input
}
export const textHints=input=>input.text.filter(t=>t.ocr).map(({x,y,radius})=>({x,y,radius,ocr:true}))
export async function prepare(g,count,render,progress,signal,acceptSample){
 const model={revision:80,samples:0,keySize:g.width+'x'+g.height}

 const samples=[],limit=count<3?Math.min(1,count):Math.min(17,count)
 for(let i=0;i<limit;i++){
  signal.throwIfAborted()
  progress('Checking recurring geometry · '+(i+1)+' / '+limit)
  const image=await render(limit===1?1:1+Math.round(i*(count-1)/(limit-1)))
  const dims=image.width+'x'+image.height
  model.dims??=dims
  if(dims!==model.dims)continue
  const gray=toGrayImage(image)
  if(acceptSample&&!await acceptSample(gray))continue
  if(!samples.length){
   const first=await contextSites(gray,signal)
   model.hints=textHints(first)
   samples.push(first.usable)
  }else samples.push(classifySites(gray,model.hints).usable)
 }
 model.samples=samples.length
 const pool=recurring(samples)
 const input=await contextSites(g,signal)
 const additions=model.dims===g.width+'x'+g.height?verifiedSites(g,input.usable,pool,input.raw):[]
 const blocks=model.blocks=discover(g,[...input.usable,...additions])
 model.restoredKey=blocks.flatMap(b=>b.rows.flat()).filter(p=>p.projected).length
 if(!pool.length)return model
 model.pool=pool
 const key=geometry(blocks)
 // A pooled position never supplies ink. Only use it if the row map is exact.
 const student=numberedLayout(pool,{})
 if(!student||!key.mc.length)return model
 const match=reconcile(key,student,input.usable,pool,g,samples,input.text)
 if(!match.fit||!same(key.mc,match.key.mc)||!same(key.nr,match.key.nr))return model
 model.student=match.student
 return model
}

// Choose the reference before examining the student's response pattern.
// Use the ordered coordinates already recorded by profile81.observation.
// No saved observations, answer values or proposed sites are mutated.
function reference(g,model,trace){
 const dims=g.width+'x'+g.height,blocks=model.blocks
 const rows=blocks.flatMap(b=>b.rows),count=rows.flat().length
 const answerRows=blocks.filter(b=>b.kind!=='name').flatMap(b=>b.rows)
 if(answerRows.length<3||answerRows.length>128||answerRows.flat().length<9)return
 const reshape=sites=>{
  let i=0
  return blocks.map(b=>({...b,rows:b.rows.map(row=>row.map(()=>sites[i++]))}))
 }
 if(model.dims===dims){
  const samples=new Map()
  for(const e of model.evidence||[])if(e.id&&e.size===dims&&e.points?.length===count)samples.set(e.id,e.points)
  if(samples.size>=3){
   const pages=[...samples.values()]
   // The approved samples are in key order, including excluded rows.
   const median=v=>v.sort((a,b)=>a-b)[v.length>>1]
   const sites=pages[0].map((_,i)=>Object.fromEntries(['x','y','radius'].map(k=>[k,median(pages.map(p=>p[i][k]))])))
   trace.source='approved observations'
   return align(blocks,reshape(sites))
  }
  if(model.blankSize===dims&&model.blankSites?.length===count){
   trace.source='verified blank'
   return align(blocks,reshape(model.blankSites))
  }
  if(model.student&&blocks.every(b=>['mc','nr'].includes(b.kind))){
   trace.source='paired student layout'
   return replaceSites(blocks,model.student)
  }
  // Before approved observations exist, qualify the recurring geometry
  // against the key. Discovery here sees only pooled sites, no student ink.
  const bank=(model.pool||[]).filter(p=>p.votes>=3)
  if(bank.length){
   const referenceImage={...g,values:null}
   try{
    const paired=align(blocks,discover(referenceImage,bank,true))
    trace.source='recurring observations'
    return paired
   }catch{/* An incomplete pool cannot define the template. */}
  }
 }
 if(model.keySize===dims){
  trace.source='confirmed key'
  return blocks
 }
}

export function locate(g,model,input=classifySites(g,model.hints)){
 const {raw}=input
 g.context={candidates:raw.length,textRejected:input.text.length}
 const trace={}
 const paired=reference(g,model,trace)
 if(!paired){
  // Legacy or undersized profiles without a qualified coordinate system.
  const out=registerStudent(g,model.blocks,input.usable,raw)
  out.registration??={method:out.short?'short':'regional'}
  return out
 }
 const usable=outerSites(input.usable)
 g.context.recovery=trace
 // Names cannot establish or veto answer registration.
 const rows=paired.filter(b=>b.kind!=='name').flatMap(b=>b.rows)
 trace.referenceSites=rows.flat().length
 const fail=reason=>{trace.stop=reason;throw Error('Layout mismatch. '+reason)}
 // The frozen fitter accepts at most 256 pairs. Spread its budget over
 // physical rows, then check every site including unsampled positions.
 // With two anchors a single missing bubble would fail the offset solver's
 // per-row support check. Give response rows a third anchor first.
 const budget=rows.map(()=>2)
 let remaining=256-2*rows.length
 for(const i of rows.keys())if(remaining&&[4,5].includes(rows[i].length)){budget[i]++;remaining--}
 for(let depth=3;remaining&&depth<=27;depth++)for(const i of rows.keys()){
  if(remaining&&rows[i].length>=depth&&budget[i]<depth){budget[i]++;remaining--}
 }
 const anchors=rows.map((row,k)=>row.length<=budget[k]?row:Array.from({length:budget[k]},(_,i)=>row[Math.round(i*(row.length-1)/(budget[k]-1))]))
 const physical={mc:anchors,nr:[]}
 trace.fitSites=anchors.flat().length
 trace.landmarks=usable.length
 // Reject impossible radii before nearest-neighbour matching. A closer
 // text contour must not displace a valid ring. Keep all sites for surplus checks.
 const radii=anchors.flat().map(p=>p.radius)
 const landmarks=usable.filter(p=>radii.some(r=>Math.abs(p.radius-r)<=.42*r))
 trace.compatible=landmarks.length
 // Observation only: geometry without names, answer values, or grading data.
 const point=p=>({x:p.x,y:p.y,radius:p.radius})
 trace.geometry={rows:anchors.map(row=>row.map(point)),reference:rows.map(row=>row.map(point)),landmarks:landmarks.map(point)}
 const direct=register(physical,landmarks)
 const offset=direct?null:recover(physical,landmarks)
 const rotated=direct||offset?null:recoverRotated(physical,landmarks)
 const pose=direct||offset||rotated
 trace.geometry.attempts={direct:!!direct,offsetAttempted:!direct,offset:!!offset,rotationAttempted:!direct&&!offset,rotation:!!rotated}
 trace.geometry.perRowNearby=anchors.map(row=>row.filter(p=>landmarks.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<=1.32*p.radius&&Math.abs(q.radius-p.radius)<=.42*p.radius)).length)
 trace.geometry.pose=pose?{matrix:pose.matrix.slice(),seed:pose.seed?.slice()??[0,0],held:pose.held,anchors:pose.anchors}:null
 if(!pose){
  const support=anchors.map(row=>row.filter(p=>landmarks.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<=1.32*p.radius&&Math.abs(q.radius-p.radius)<=.42*p.radius)).length)
  trace.nearbySites=support.reduce((n,v)=>n+v,0)
  trace.weakRows=support.filter((n,i)=>n<.55*anchors[i].length).length
  return fail('student registration failed')
 }
 trace.anchors=pose.anchors
 trace.method=direct?'template':offset?'template offset':'template rotation'
 const [dx,dy]=pose.seed||[0,0],used=new Set()
 let projected=0
 const out=paired.map(b=>{
  const measured=b.rows.map(row=>row.map(p=>{
   // The template owns every aperture. Contours are landmarks only.
   const q={...applyAffine(pose.matrix,{x:p.x+dx,y:p.y+dy}),radius:p.radius,template:{x:p.x,y:p.y,radius:p.radius},registered:true}
   q.expected={x:q.x,y:q.y,radius:q.radius}
   const near=t=>Math.hypot(t.x-q.x,t.y-q.y)
   const hit=usable.find(t=>near(t)<.45*p.radius&&Math.abs(t.radius-p.radius)<.38*p.radius)
   q.ringDetected=!!hit;q.rim=rim(g,q)
   if(hit){used.add(hit);if(near(hit)>.15*p.radius){q.x=hit.x;q.y=hit.y}}
   else{q.projected=true;projected++}
   if(b.kind==='name')return q
   if(q.x<q.radius||q.y<q.radius||q.x+q.radius>=g.width||q.y+q.radius>=g.height)fail('cropped answer area')
   // A registered aperture is independent of visible outline contrast.
   // Affirmative local contradictions still invalidate the sample.
   if((input.text||[]).some(t=>near(t)<1.5*p.radius))q.issue='Text within 1.5 radii'
   else if(!hit&&landmarks.some(t=>near(t)>=.45*p.radius&&near(t)<1.3*p.radius&&Math.abs(t.radius-p.radius)<.38*p.radius))q.issue='Displaced local landmark'
   if(b.kind==='wr'&&q.rim<18)q.issue='Weak score outline'
   if(q.issue)q.unreadable=true
   return q
  }))
  if(b.kind!=='name'){
   const sites=measured.flat()
   if(sites.filter(p=>!p.unreadable).length<.6*sites.length)fail('insufficient answer block support')
  }
  return {...b,rows:measured}
 })
 trace.projected=projected
 // Check print at form scale. A single drifting block must not change
 // the confirmed reader, and cannot on its own invalidate a mixed page.
 const mc=out.filter(b=>b.kind==='mc'&&b.method!=='ignore')
 const styles=['empty','printed'].map(kind=>({
  kind,rows:mc.filter(b=>b.detected===kind).flatMap(b=>b.rows)
 })).filter(t=>t.rows.length)
 const changed=styles.filter(t=>style(g,t.rows)===(t.kind==='printed'?'empty':'printed'))
 if(changed.length&&changed.length===styles.length)throw Error('Different bubble print')
 for(const t of changed)for(const row of t.rows)for(const q of row){q.unreadable=true;q.issue='Bubble style differs from template'}
 // Require repeated evidence for an extra column. A single surplus
 // contour is not a second layout. A detached score strip stays distinct.
 const surplus=usable.filter(p=>!used.has(p))
 if(runs(surplus).some(r=>r.length>=4))fail('unexpected row')
 for(const b of out.filter(b=>['mc','nr'].includes(b.kind))){
  const extra=[0,0]
  for(const row of b.rows){
   if(b.kind==='mc'&&scoreTail(row,surplus,used))fail('unexpected score strip')
   const step=row[1].x-row[0].x
   for(const [side,end] of [row[0],row.at(-1)].entries()){
    if(surplus.some(p=>Math.abs(p.radius-end.radius)<.26*end.radius&&
     Math.hypot(p.x-end.x-(side?step:-step),p.y-end.y)<.14*step)){
     if(++extra[side]>=2)fail('unexpected option column')
     for(const q of row){q.unreadable=true;q.issue='Bubble style differs from template'}
    }
   }
  }
 }
 out.recovered=!!projected||!direct
 out.template=true
 out.registration={method:trace.method,anchors:pose.anchors,held:pose.held,projected}
 return out
}
const strategy={prepare,locate}
export function unifiedBatch(key,stack,signal,progress,confirm,records,ocr){
 return regionalBatch(key,stack,signal,progress,confirm,records,ocr,strategy)
}
export async function additionalPage(image,profile,answers,ocr,preview=false){
 switch(profile.revision){
  case 80:return extra(image,profile,answers,strategy,ocr,preview)
  case 78:return extra(image,profile,answers,undefined,ocr)
  case 77:return (await import('./printed77.js')).extra(image,profile,answers)
  case 76:return (await import('./batch76.js')).additionalPage(image,profile,answers)
  default:throw Error('Unsupported saved scanner profile.')
 }
}
export async function scanBatch(a,key,stack,signal,progress,confirm,records,ocr,diagnostics){
 const args=[key,stack,signal,progress,confirm]
 if(a.unified)return unifiedBatch(...args,records,ocr)
 if(a.regions)return regionalBatch(...args,records,ocr)
 if(a.printed)return (await import('./printed77.js')).printedBatch(...args,records)
 return (await import('./batch76.js')).collectiveBatch(...args,diagnostics,records)
}
