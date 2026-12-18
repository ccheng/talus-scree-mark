// A read-only run. Keep results separate from the editable assessment.
// Use current pages for print comparison. No accepted student evidence,
// previous reading, page confirmation or teacher decision enters the reader.
import {sourceRef} from './reprocess83.js'
import {saved} from './nr-order.js'
import {locate,additionalPage} from './unified80.js'
import {layout,extra,registerStudent} from './regions78.js'
import {printWindows} from '../v73/src/scanner-collective.js'
import {toGrayImage} from '../v73/src/omr-image.js'

export function cleanProfile(p){
 const {revision,blocks,keySize,blankSize,blankSites,hints,source}=p
 if(source==='blank')throw Error('Attach and confirm a key first.')
 if(revision===76)return {revision,dims:p.dims,layout:p.layout,hints,peers:[]}
 if(revision===77)return {revision,layout:p.layout}
 return {revision,blocks,keySize:keySize||p.dims,blankSize,blankSites,hints,source,dims:blankSize,peers:[]}
}
export function summary(pages){
 const totals={pages:pages.length,automatic:0,confirmation:0,blocked:0,marked:0,pending:0,withheld:0,names:0,compared:0,disagreements:0}
 for(const p of pages){
  totals[p.status]++
  if(p.identityReview)totals.names++
  if(p.status!=='automatic'){totals.withheld+=p.count;continue}
  totals.pending+=p.pending.length
  totals.marked+=p.count-p.pending.length
  totals.compared+=p.compared
  totals.disagreements+=p.differences.length
 }
 return totals
}
function reason(e){
 const msg=String(e.message||'')
 return /^(Layout mismatch|Different |No answer|Check the printed|Incomplete numerical|Insufficient registration|Missing |Region moved|Short layout|Page dimensions|This sheet|Attach and confirm|Printed regions|Saved question)/.test(msg)?msg:'Could not read the saved page.'
}
export async function benchmark(doc,files,open,signal,progress){
 const pages=[],jobs=[]
 for(const v of [doc,...(doc.others||[])])for(let p=0;p<v.parts;p++){
  const qs=v.qs.flatMap((q,j)=>q.part===p?[[q,j]]:[])
  if(!qs.length)continue
  const group=v.rows.map((r,i)=>({i,p,version:v.version||'A',count:qs.filter(([q])=>!q.disabled).length,status:'blocked',pending:[],differences:[],compared:0}))
  jobs.push({v,p,group,qs});pages.push(...group)
 }
 if(!pages.length)throw Error('No saved student pages.')
 let done=0
 for(const {v,p,group,qs} of jobs){
  const answers=saved(qs.map(([q])=>q)),windows=new Map(),registered=new Map()
  let model
  try{
   if(!v.profiles?.[p])throw Error('Missing confirmed profile.')
   model=cleanProfile(v.profiles[p])
  }catch(e){for(const row of group)row.reason=reason(e)}
  const regional=model&&[78,80,81].includes(model.revision)
  async function render(row){
   row.ref=sourceRef(v,v.rows[row.i],row.i,p)
   const [file,n]=row.ref
   if(!files[file])throw Error('Missing source file.')
   const pdf=await open(files[file])
   try{return await pdf.render(n)}finally{await pdf.close()}
  }
  // Register each scan once. Keep geometry only between passes.
  if(regional)for(const row of group){
   signal.throwIfAborted()
   progress('Registering',done+row.i+1,pages.length)
   try{
    const g=toGrayImage(await render(row))
    const blocks=model.revision===78?registerStudent(g,model.blocks):locate(g,model)
    windows.set(row,printWindows(g,layout(blocks)))
    registered.set(row,blocks)
   }catch(e){row.reason=reason(e)}
  }
  for(const row of group){
   signal.throwIfAborted()
   progress('Reading',++done,pages.length)
   if(row.reason)continue
   try{
    const image=await render(row)
    const peers=[...windows].filter(([other])=>other!==row&&String(other.ref)!==String(row.ref)).slice(0,17).map(([,w])=>w)
    const result=regional?await extra(image,{...model,peers},answers,{locate:()=>registered.get(row)},null,true):
      await additionalPage(image,model,answers)
    row.identityReview=!!result.identityReview
    if(result.versionReview||/^Check/i.test(result.evidence||'')){
     row.status='confirmation';row.reason=result.evidence
     continue
    }
    const items=new Map(result.items.map(t=>[t.id,t]))
    if(items.size!==qs.length||qs.some(([q])=>!items.has(q.id)))throw Error('Saved question layout differs from reread.')
    for(const [q,j] of qs){
     if(q.disabled)continue
     const item=items.get(q.id)
     if(item.pending||!Number.isFinite(item.points)){row.pending.push(q.id);continue}
     const old=v.rows[row.i].cells[j]
     if(Number.isFinite(old?.score)&&/^teacher (transcription|override|correction|handwriting)$/i.test(old.method)){
      row.compared++
      if(old.score!==item.points)row.differences.push({id:q.id,teacher:old.score,automatic:item.points})
     }
    }
    row.status='automatic'
   }catch(e){row.reason=reason(e)}
  }
 }
 signal.throwIfAborted()
 return {pages,totals:summary(pages)}
}
