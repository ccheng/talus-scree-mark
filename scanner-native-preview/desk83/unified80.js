// One region contract for the key, recurring student geometry and later papers.
// Dispatch to frozen baselines only for explicitly selected older workflows.
import {outerSites,scoreTail,runs,verifiedSites,discover,align,registerStudent,style,regionalBatch,extra} from './regions78.js?v=80'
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
 if(rows.length<3||rows.length>128||count<9)return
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
 const rows=paired.flatMap(b=>b.rows)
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
 const direct=register(physical,usable)
 const pose=direct||recover(physical,usable)
 if(!pose)return fail('student registration failed')
 trace.anchors=pose.anchors
 trace.method=direct?'template':'template offset'
 const [dx,dy]=pose.seed||[0,0],used=new Set()
 let unsupported=0,projected=0
 const out=paired.map(b=>{
  const measured=b.rows.map((row,i)=>{
   const mapped=row.map(p=>{
    const q={...applyAffine(pose.matrix,{x:p.x+dx,y:p.y+dy}),radius:p.radius,projected:true}
    const near=t=>Math.hypot(t.x-q.x,t.y-q.y)
    const hit=usable.find(t=>near(t)<.45*p.radius&&Math.abs(t.radius-p.radius)<.38*p.radius)
    if(hit){
     if(used.has(hit))fail('ambiguous site')
     used.add(hit)
     return hit
    }
    projected++
    if(b.kind==='name')trace.identityReview=true
    else{
     if(!['nr','mc'].includes(b.kind))fail('score strip unconfirmed')
     if(raw.some(t=>near(t)<1.5*p.radius))fail('conflicting contour')
     if(rim(g,q)<18){
      if(++unsupported>1)fail('multiple unsupported answer sites')
      q.unreadable=true
     }
    }
    return q
   })
   if(mapped.filter(p=>!p.projected).length<.6*row.length){
    trace.weakRow={kind:b.kind,row:i+1,expected:row.length,observed:mapped.filter(p=>!p.projected).length}
    fail('insufficient row support')
   }
   return mapped
  })
  if(b.kind==='name'&&measured[0].some((_,k)=>measured.every(row=>row[k].projected)))fail('missing name column')
  if(b.kind==='mc'&&b.detected&&b.detected!=='unknown'){
   const observed=style(g,measured)
   if(observed!=='unknown'&&observed!==b.detected)throw Error('Different bubble print')
  }
  return {...b,rows:measured}
 })
 trace.projected=projected
 if(used.size<.87*trace.referenceSites)fail('insufficient measured sites')
 // Validate positive evidence of additional rows or options. A fragmented
 // run cannot reorder or erase any question in the confirmed template.
 const surplus=usable.filter(p=>!used.has(p))
 if(runs(surplus).some(r=>r.length>=4))fail('unexpected row')
 for(const b of out)for(const row of b.rows){
  if(b.kind==='mc'&&scoreTail(row,surplus,used))fail('unexpected score strip')
  const step=row[1].x-row[0].x
  for(const [end,sign] of [[row[0],-1],[row.at(-1),1]]){
   if(surplus.some(p=>Math.abs(p.radius-end.radius)<.26*end.radius&&
    Math.hypot(p.x-end.x-sign*step,p.y-end.y)<.14*step))fail('unexpected option')
  }
 }
 out.recovered=!!projected||!direct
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
