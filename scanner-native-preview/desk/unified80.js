// One region contract for the key, recurring student geometry and later papers.
// Dispatch to frozen baselines only for explicitly selected older workflows.
import {verifiedSites,discover,align,registerStudent,style,regionalBatch,extra} from './regions78.js?v=80'
import {recurring,register,numberedLayout,rim} from '../v73/src/scanner-collective.js'
import {applyAffine} from '../v73/src/scanner-grid-fit.js'
import {recover} from '../v73/src/scanner-probes-v71.js'
import {contextualPage,classifySites,reconcile} from '../v73/src/scanner-context-v62.js'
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
 const model={revision:80,samples:0}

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

// Keep V76's registration and offset solvers. Adapt physical rows only after
// ordinary discovery fails. Only repeated student observations may supply sites.
function recurringRegions(g,model,{usable,raw},trace){
 const fail=reason=>{trace.stop=reason;return null}
 // Saved V81 evidence contains only already approved, non-recovered sites.
 // Prefer it to raw pooled contours when there are enough distinct observations.
 const samples=new Map()
 for(const e of model.evidence||[])if(e.id&&e.size===model.dims&&Array.isArray(e.points))samples.set(e.id,e.points)
 const approved=recurring([...samples.values()])
 const bank=approved.length?approved:model.pool.filter(p=>p.votes>=3)
 trace.source=approved.length?'approved observations':'recurring observations'
 trace.recurringSites=bank.length
 if(!bank.length)return fail('no repeated student sites')
 const initial=g.discovery
 try{
  // Identify the recurring layout once for this fallback. A donor's ink
  // cannot establish the current page's print style.
  const collected=discover(g,bank)
  for(const b of collected)if(b.kind==='mc')b.detected='unknown'
  const paired=align(model.blocks,collected)
  const rows=paired.flatMap(b=>b.rows)
  // The frozen fitter accepts at most 256 pairs. Spread its budget over
  // physical rows, then check every site including unsampled positions.
  if(rows.length>128)return fail('too many anchor rows')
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
  const direct=register(physical,usable)
  const pose=direct||recover(physical,usable)
  if(!pose)return fail('student registration failed')
  trace.anchors=pose.anchors
  trace.method=direct?'regional recurring':'regional offset'
  const [dx,dy]=pose.seed||[0,0],added=[],used=new Set()
  let unsupported=0
  const restored=new Map()
  for(const b of paired)for(const row of b.rows){
   let observed=0
   for(const p of row){
    const q={...applyAffine(pose.matrix,{x:p.x+dx,y:p.y+dy}),radius:p.radius,projected:true}
    const near=t=>Math.hypot(t.x-q.x,t.y-q.y)
    const hit=usable.find(t=>near(t)<.45*p.radius&&Math.abs(t.radius-p.radius)<.38*p.radius)
    if(hit){
     if(used.has(hit))return fail('ambiguous site')
     used.add(hit);observed++;continue
    }
    if(b.kind==='name'){
     // Geometry only. Never decode a name from a repaired name block.
     trace.identityReview=true
    }else{
     if(!['nr','mc'].includes(b.kind))return fail('score strip unconfirmed')
     if(raw.some(t=>near(t)<1.5*p.radius))return fail('conflicting contour')
     if(rim(g,q)<18){
      if(++unsupported>1)return fail('multiple unsupported answer sites')
      q.unreadable=true
     }
    }
    restored.set(p,q)
    added.push(q)
   }
   if(observed<.6*row.length)return fail('insufficient row support')
  }
  trace.projected=added.length
  if(!added.length)return fail('no missing sites to restore')
  if(used.size<.87*(used.size+added.length))return fail('insufficient measured sites')
  // Retain unexpected lanes, option-count checks, print checks, exclusions
  // and the complete all-site residual test. Unmeasured sites must stay in their original role.
  const out=align(model.blocks,discover(g,[...usable,...added]))
  const actual=new Set(out.flatMap(b=>b.rows.flat()))
  if(added.some(p=>!actual.has(p))||[...used].some(p=>!actual.has(p)))return fail('inconsistent site assignment')
  for(const [i,b] of paired.entries()){
   for(const [j,row] of b.rows.entries())for(const [k,p] of row.entries()){
    if(restored.has(p)&&out[i].rows[j][k]!==restored.get(p))return fail('inconsistent site assignment')
   }
   // A missing alphabet column can indicate a different name-grid format.
   if(b.kind==='name'&&b.rows[0].some((_,k)=>b.rows.every(row=>restored.has(row[k]))))return fail('missing name column')
  }
  out.recovered=true
  out.registration={method:trace.method,anchors:pose.anchors,held:pose.held,projected:added.length}
  return out
 }catch(e){
  if(e.message==='Different bubble print')throw e
  return fail(trace.method?'repaired layout mismatch':'student layout not paired')
 }finally{g.discovery=initial}
}

export function locate(g,model,input=classifySites(g,model.hints)){
 const {raw,usable:points,text}=input
 g.context={candidates:raw.length,textRejected:text.length}
 let failure
 try{
  const direct=registerStudent(g,model.blocks,points,raw)
  direct.registration??={method:direct.short?'short':'regional'}
  return direct
 }catch(e){
  if(e.message==='Different bubble print')throw e
  failure=e
 }
 const trace=g.context.recovery={}
 if(!model.pool?.length||model.dims!==g.width+'x'+g.height){
  trace.stop=model.pool?.length?'different raster size':'no saved student pool'
  throw failure
 }
 const additions=verifiedSites(g,points,model.pool,raw)
 trace.pooledAdditions=additions.length
 if(additions.length){
  try{
   const repaired=align(model.blocks,discover(g,[...points,...additions]))
   const projected=repaired.flatMap(b=>b.rows.flat()).filter(p=>p.projected).length
   if(projected){
    repaired.recovered=true
    repaired.registration={method:'verified sites',projected}
    return repaired
   }
  }catch(e){if(e.message==='Different bubble print')throw e}
 }
 const student=model.student
 const classic=student&&model.blocks.every(b=>b.kind==='mc'||b.kind==='nr')
 const direct=classic&&register(student,points)
 const pose=direct||(classic&&recover(student,points))
 if(!pose){
  const restored=recurringRegions(g,model,input,trace)
  if(restored)return restored
  throw failure
 }
 const out=replaceSites(model.blocks,pose.layout)
 let projected=0
 for(const block of out){
  if(block.kind==='mc'){
   const observed=style(g,block.rows)
   if(block.detected!=='unknown'&&observed!==block.detected)throw Error('Unverified bubble print')
  }
  for(const row of block.rows)for(const p of row){
   if(!p.projected)continue
   if(text.some(t=>Math.hypot(t.x-p.x,t.y-p.y)<p.radius*1.5))throw Error('Unsupported projected position')
   if(rim(g,p)<18){
    // Require the same complete physical layout checks as mixed pages.
    const restored=recurringRegions(g,model,input,trace)
    if(restored)return restored
    throw Error('Unsupported projected position')
   }
   projected++
  }
 }
 out.recovered=true
 out.registration={method:direct?'recurring':'offset',anchors:pose.anchors,held:pose.held,projected}
 return out
}
const strategy={prepare,locate}
export function unifiedBatch(key,stack,signal,progress,confirm,records,ocr){
 return regionalBatch(key,stack,signal,progress,confirm,records,ocr,strategy)
}
export async function additionalPage(image,profile,answers,ocr){
 switch(profile.revision){
  case 80:return extra(image,profile,answers,strategy,ocr)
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
