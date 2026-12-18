// One region contract for the key, recurring student geometry and later papers.
// Dispatch to frozen baselines only for explicitly selected older workflows.
import {verifiedSites,discover,align,registerStudent,style,regionalBatch,extra} from './regions78.js?v=80'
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
 if(!model.pool||model.dims!==g.width+'x'+g.height)throw failure
 const additions=verifiedSites(g,points,model.pool,raw)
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
   if(text.some(t=>Math.hypot(t.x-p.x,t.y-p.y)<p.radius*1.5)||rim(g,p)<18)throw Error('Unsupported projected position')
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
