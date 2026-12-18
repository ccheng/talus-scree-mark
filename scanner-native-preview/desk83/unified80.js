// One region contract for the key, recurring student geometry and later papers.
// Dispatch to frozen baselines only for explicitly selected older workflows.
import {discover,align,registerStudent,style,regionalBatch,extra} from './regions78.js?v=80'
import {recurring,register,numberedLayout,rim} from '../v73/src/scanner-collective.js'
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

// Estimate translation from neighbouring rings, then validate the target
// against its own pixels. Never copy a response or glyph from another page.
export function verifiedSites(g,points,pool){
 const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
 const pairs=[],missing=[]
 for(const p of pool){
  const q=points.find(q=>Math.hypot(q.x-p.x,q.y-p.y)<p.radius*.96&&Math.abs(q.radius-p.radius)<.25*p.radius)
  if(q)pairs.push({p,x:q.x-p.x,y:q.y-p.y})
  else missing.push(p)
 }
 const added=[]
 if(pairs.length<.85*pool.length)return added
 for(const p of missing){
  const near=pairs.filter(a=>Math.hypot(p.x-a.p.x,p.y-a.p.y)<12*p.radius)
  if(near.length<5)continue
  const dx=median(near.map(a=>a.x)),dy=median(near.map(a=>a.y))
  if(near.filter(a=>Math.hypot(a.x-dx,a.y-dy)<.25*p.radius).length<.8*near.length)continue
  const q={x:p.x+dx,y:p.y+dy,radius:p.radius,projected:true,votes:p.votes}
  if(rim(g,q)>=24&&!points.some(t=>Math.hypot(t.x-q.x,t.y-q.y)<p.radius*1.5))added.push(q)
 }
 return added
}

export async function prepare(g,count,render,progress,signal,acceptSample){
 const model={revision:80,samples:0}
 if(count<3)return {...model,blocks:discover(g)}
 const samples=[],limit=Math.min(17,count)
 for(let i=0;i<limit;i++){
  signal.throwIfAborted()
  progress('Checking recurring geometry · '+(i+1)+' / '+limit)
  const image=await render(1+Math.round(i*(count-1)/(limit-1)))
  const dims=image.width+'x'+image.height
  model.dims??=dims
  if(dims!==model.dims)continue
  const gray=toGrayImage(image)
  if(acceptSample&&!await acceptSample(gray))continue
  if(!samples.length){
   const first=await contextualPage(gray,signal,{textRejected:0,ocrChecked:0,ocrRejected:0,ocrUnavailable:0})
   model.hints=first.text.filter(t=>t.ocr).map(({x,y,radius})=>({x,y,radius,ocr:true}))
   samples.push(first.usable)
  }else samples.push(classifySites(gray,model.hints).usable)
 }
 model.samples=samples.length
 const pool=recurring(samples)
 const input=await contextualPage(g,signal,{textRejected:0,ocrChecked:0,ocrRejected:0,ocrUnavailable:0})
 const additions=model.dims===g.width+'x'+g.height?verifiedSites(g,input.raw,pool):[]
 const blocks=model.blocks=discover(g,[...input.raw,...additions])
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

export function locate(g,model){
 let failure
 try{
  const direct=registerStudent(g,model.blocks)
  direct.registration??={method:direct.short?'short':'regional'}
  return direct
 }catch(e){
  if(e.message==='Different bubble print')throw e
  failure=e
 }
 if(!model.pool||model.dims!==g.width+'x'+g.height)throw failure
 const {raw,usable:points}=classifySites(g,model.hints)
 const additions=verifiedSites(g,raw,model.pool)
 if(additions.length){
  try{
   const repaired=align(model.blocks,discover(g,[...raw,...additions]))
   const projected=repaired.flatMap(b=>b.rows.flat()).filter(p=>p.projected).length
   if(projected){
    repaired.recovered=true
    repaired.registration={method:'verified sites',projected}
    return repaired
   }
  }catch(e){if(e.message==='Different bubble print')throw e}
 }
 if(!model.student)throw failure
 // Never infer a name or scoring strip from a projected MC or NR position.
 if(model.blocks.some(b=>!['mc','nr'].includes(b.kind)))throw failure
 const direct=register(model.student,points)
 const pose=direct||recover(model.student,points)
 if(!pose)throw failure
 const out=replaceSites(model.blocks,pose.layout)
 let projected=0
 for(const block of out){
  if(block.kind==='mc'){
   const observed=style(g,block.rows)
   if(block.detected!=='unknown'&&observed!==block.detected)throw Error('Unverified bubble print')
  }
  for(const row of block.rows)for(const p of row){
   if(!p.projected)continue
   if(rim(g,p)<18)throw Error('Unsupported projected position')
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
