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
 const totals={pages:pages.length,registered:0,readable:0,uncertain:0,unread:0,printFlags:0,heldReadable:0,heldUncertain:0,automatic:0,confirmation:0,blocked:0,marked:0,pending:0,withheld:0,names:0,compared:0,disagreements:0}
 for(const p of pages){
  totals[p.status]++
  if(p.registered)totals.registered++
  if(p.print?.outcome==='inspect')totals.printFlags++
  if(p.measured||p.status==='automatic'){
   totals.readable+=p.count-p.pending.length
   totals.uncertain+=p.pending.length
   if(p.status!=='automatic'){
    totals.heldReadable+=p.count-p.pending.length
    totals.heldUncertain+=p.pending.length
   }
  }else totals.unread+=p.count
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
 const versions=[doc,...(doc.others||[])]
 for(const [k,v] of versions.entries())for(let p=0;p<v.parts;p++){
  const qs=v.qs.flatMap((q,j)=>q.part===p?[[q,j]]:[])
  if(!qs.length)continue
  const group=v.rows.map((r,i)=>({i,p,k,stage:'profile',version:v.version||'A',count:qs.filter(([q])=>!q.disabled).length,status:'blocked',pending:[],differences:[],compared:0}))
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
   row.stage='source'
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
    row.stage='registration'
    const blocks=model.revision===78?registerStudent(g,model.blocks):locate(g,model)
    row.registered=true
    row.anchors=blocks.registration?.anchors
    row.projected=blocks.registration?.projected
    row.template=!!blocks.template
    row.stage='print'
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
    row.stage='reading'
    const result=regional?await extra(image,{...model,peers},answers,{locate:()=>registered.get(row)},null,false,row.print={}):
      await additionalPage(image,model,answers)
    row.identityReview=!!result.identityReview
    row.registered=true
    row.stage='mapping'
    const confirm=result.versionReview||/^Check/i.test(result.evidence||'')
    const items=new Map(result.items.map(t=>[t.id,t]))
    if(items.size!==qs.length||qs.some(([q])=>!items.has(q.id)))throw Error('Saved question layout differs from reread.')
    for(const [q,j] of qs){
     if(q.disabled)continue
     const item=items.get(q.id)
     if(item.pending||!Number.isFinite(item.points)){row.pending.push(q.id);continue}
     if(confirm)continue
     const old=v.rows[row.i].cells[j]
     if(Number.isFinite(old?.score)&&/^teacher (transcription|override|correction|handwriting)$/i.test(old.method)){
      row.compared++
      if(old.score!==item.points)row.differences.push({id:q.id,teacher:old.score,automatic:item.points})
     }
    }
    row.measured=true
    if(confirm){
     row.stage=result.versionReview?'print':'geometry'
     row.status=result.versionReview&&!row.print.partial?'blocked':'confirmation'
     row.reason=result.evidence
    }else{
     row.status='automatic'
     row.stage='complete'
    }
   }catch(e){row.reason=reason(e)}
  }
 }
 signal.throwIfAborted()
 return {pages,totals:summary(pages),diagnostics:diagnostics(pages,versions.length===1)}
}

// Export a new object from an allowlist. Never pass through free text,
// labels, filenames, images, window pixels, item IDs or grading data.
const count=n=>Number.isSafeInteger(n)&&n>=0?n:undefined
const stops=['student registration failed','cropped answer area','insufficient answer block support','unexpected row','unexpected score strip','unexpected option column','Different bubble print','Different option count','Different region count','Region moved or missing','Incomplete numerical panel','Insufficient registration support','Short layout mismatch','Layout mismatch','Missing confirmed profile','Missing source file','Saved question layout','Check the printed version','Attach and confirm a key','No answer regions','Unsupported saved scanner profile','Printed regions differ']
export function diagnostics(pages,single){
 const records=pages.map(r=>{
  const print=r.print,read=r.measured||r.status==='automatic'
  return {version:count(r.k+1),paper:count(r.i+1),position:count(r.p+1),
   status:['automatic','confirmation','blocked'].includes(r.status)?r.status:'unknown',
   stage:['profile','source','registration','print','reading','mapping','geometry','complete'].includes(r.stage)?r.stage:'unknown',
   stop:stops.find(s=>r.reason?.includes(s)),registered:!!r.registered,template:!!r.template,
   anchors:count(r.anchors),projected:count(r.projected),nameReview:!!r.identityReview,
   print:print&&{outcome:['consistent','inconclusive','inspect'].includes(print.outcome)?print.outcome:'unknown',
    rows:count(print.rows),peers:count(print.peers),matched:count(print.matched),unmatchedRows:print.unmatched?.map(count)},
   responses:count(r.count),scorable:read?count(r.count-r.pending.length):0,
   needsReview:read?count(r.pending.length):0,unread:read?0:count(r.count)}
 })
 const groups=new Map()
 for(const p of pages){
  const key=p.k+'-'+p.p
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(p)
 }
 const byPosition=[...groups.values()].map(group=>{
  const {pages,automatic,confirmation,blocked,registered,readable,uncertain,unread,printFlags}=summary(group)
  return {version:group[0].k+1,position:group[0].p+1,pages,automatic,confirmation,blocked,registered,readable,uncertain,unread,printFlags}
 })
 // A separate what-if count keeps manual version assurance out of the
 // baseline. Never release zero matches, structural conflicts or short fits.
 const partial=single?records.filter(p=>p.template&&p.status==='confirmation'&&p.print?.matched>0&&p.print.matched<p.print.rows):[]
 return {build:'83.13',byPosition,pages:records,singleVersionScenario:partial.length?{
  additionalPages:partial.length,additionalScorable:partial.reduce((n,p)=>n+p.scorable,0),
  additionalReview:partial.reduce((n,p)=>n+p.needsReview,0)}:undefined}
}
