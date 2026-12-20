// A read-only run. Keep results separate from the editable assessment.
// Use teacher-assigned stacks. No accepted student evidence,
// previous reading, page confirmation or teacher decision enters the reader.
import {sourceRef} from './reprocess83.js'
import {saved,selectNR,selectHandwritingNR} from './nr-order.js'
import {selectNR as frozen} from './frozen-nr-order.js'
import {modeRow} from '../modes.js'
import {locate,additionalPage} from './unified80.js'
import {extra,registerStudent} from './regions78.js'
import {capture} from './audit14.js'
import {toGrayImage} from '../../v73/src/omr-image.js'

export function cleanProfile(p){
 const {revision,blocks,keySize,blankSize,blankSites,hints,source}=p
 if(source==='blank')throw Error('Attach and confirm a key first.')
 if(revision===76)return {revision,dims:p.dims,layout:p.layout,hints,peers:[]}
 if(revision===77)return {revision,layout:p.layout}
 return {revision,blocks,keySize:keySize||p.dims,blankSize,blankSites,hints,source,dims:blankSize,peers:[]}
}
export function summary(pages){
 const totals={pages:pages.length,registered:0,readable:0,uncertain:0,unread:0,heldReadable:0,heldUncertain:0,automatic:0,confirmation:0,blocked:0,marked:0,pending:0,withheld:0,names:0,compared:0,disagreements:0}
 for(const p of pages){
  totals[p.status]++
  if(p.registered)totals.registered++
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
  for(const r of group)r.ids=qs.filter(([q])=>!q.disabled).map(([q])=>q.id)
  jobs.push({v,p,group,qs});pages.push(...group)
 }
 if(!pages.length)throw Error('No saved student pages.')
 let done=0
 for(const {v,p,group,qs} of jobs){
  const answers=saved(qs.map(([q])=>q))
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
  for(const row of group){
   signal.throwIfAborted()
   progress('Reading',++done,pages.length)
   if(row.reason)continue
   try{
    const image=await render(row)
    row.stage='registration'
    let blocks
    if(regional){
     const g=toGrayImage(image)
     try{blocks=model.revision===78?registerStudent(g,model.blocks):locate(g,model)}
     finally{
      const t=g.context?.recovery
      if(t?.fitSites)row.fit={sites:t.fitSites,landmarks:t.landmarks,expected:t.referenceSites,compatible:t.compatible,nearby:t.nearbySites,weakRows:t.weakRows}
     }
     row.registered=true
     row.anchors=blocks.registration?.anchors
     row.projected=blocks.registration?.projected
     row.template=!!blocks.template
     row.stage='reading'
    }
    const result=regional?await extra(image,model,answers,{locate:()=>blocks}):
      await additionalPage(image,model,answers)
    row.identityReview=!!result.identityReview
    row.registered=true
    row.stage='mapping'
    const confirm=/^Check/i.test(result.evidence||'')
    const items=new Map(result.items.map(t=>[t.id,t]))
    if(items.size!==qs.length||qs.some(([q])=>!items.has(q.id)))throw Error('Saved question layout differs from reread.')
    row.modeItems=[];row.audit=[];row.acceptedAudit=[];row.omrOnly={accepted:0,review:0};row.recovered={MC:0,NR:0};row.hand={};row.nrEvidence={}
    for(const [q,j] of qs){
     if(q.disabled)continue
     const item=items.get(q.id)
     const kind=q.id.slice(0,2),idx=Number(q.id.slice(2))-1
     const reading=result.reading?.[kind.toLowerCase()]?.[idx]
     const candidate=kind==='NR'?selectNR(reading||{},q.anyOrder):null
     const prior=kind==='NR'?frozen(reading||{},q.anyOrder):null
     const omr=kind==='NR'?frozen({...reading,hand:undefined},q.anyOrder):null
     const omrCheck=kind==='NR'?selectNR({...reading,hand:undefined},q.anyOrder):null
     if(JSON.stringify(omr)!==JSON.stringify(omrCheck)){row.instrumentationFailed='OMR baseline changed';throw Error(row.instrumentationFailed)}
     const handwriting=kind==='NR'?selectHandwritingNR(reading?.hand,q.anyOrder):null
     try{row.modeItems.push(modeRow({q,item,reading,candidate,prior,omr,handwriting,acquisition:kind==='NR'?result.audit?.[idx]:null,image,result,capture}))}catch(e){row.instrumentationFailed=e.message;throw e}
 
     if(kind==='NR'){
      const omr=selectNR({...reading,hand:undefined},q.anyOrder)
      row.omrOnly[omr.reason?'review':'accepted']++
     }else if(kind==='MC')row.omrOnly[item.pending?'review':'accepted']++
     if(kind==='NR'){
      const mode=item.nrEvidence||'review'
      row.nrEvidence[mode]=(row.nrEvidence[mode]||0)+1
      const status=reading?.hand?.status
      const code=['verified','uncertain','conflict','no frame','unavailable'].includes(status)?status:'unavailable'
      row.hand[code]=(row.hand[code]||0)+1
     }
     if(!item.pending&&['MC','NR'].includes(kind)&&reading?.recovered)row.recovered[kind]++
     if(item.pending||!Number.isFinite(item.points)){row.pending.push(q.id)
      row.audit.push(capture(image,result,item))
      continue}
     if(confirm)continue
     if(false){
      const sample=capture(image,result,item)
      sample.code=item.nrEvidence||'MC'
      sample.reasons=['Automatic · '+sample.code+' · '+item.points+' / 1',...sample.reasons.filter(s=>s.startsWith('Box ')),
       ...(kind==='NR'?['Selected · '+(item.effective||'').replaceAll(' ','□'),'Positions · '+(item.sources||[]).join(' / '),'Handwriting · '+(reading.hand?.status||'unavailable')+
        (reading.hand?.status==='verified'?' · '+reading.hand.value:'')]:[])]
      row.acceptedAudit.push(sample)
     }
     const old=v.rows[row.i].cells[j]
     if(Number.isFinite(old?.score)&&/^teacher (transcription|override|correction|handwriting)$/i.test(old.method)){
      row.compared++
      if(old.score!==item.points)row.differences.push({id:q.id,teacher:old.score,automatic:item.points})
     }
    }
    row.measured=true
    if(confirm){
     row.stage='geometry'
     row.status='confirmation'
     row.reason=result.evidence
    }else{
     row.status='automatic'
     row.stage='complete'
    }
   }catch(e){row.reason=reason(e)}
  }
 }
 signal.throwIfAborted()
 if(pages.some(p=>p.instrumentationFailed))throw Error('Qualification integrity failure: '+pages.find(p=>p.instrumentationFailed).instrumentationFailed)
 return {pages,totals:summary(pages),diagnostics:diagnostics(pages)}
}

// Export a new object from an allowlist. Never pass through free text,
// labels, filenames, images, window pixels, item IDs or grading data.
const count=n=>Number.isSafeInteger(n)&&n>=0?n:undefined
const stops=['student registration failed','cropped answer area','insufficient answer block support','unexpected row','unexpected score strip','unexpected option column','Different bubble print','Different option count','Different region count','Region moved or missing','Incomplete numerical panel','Insufficient registration support','Short layout mismatch','Layout mismatch','Missing confirmed profile','Missing source file','Saved question layout','Check the printed version','Attach and confirm a key','No answer regions','Unsupported saved scanner profile','Printed regions differ']
export function diagnostics(pages){
 const records=pages.map(r=>{
  const read=r.measured||r.status==='automatic'
  return {version:count(r.k+1),paper:count(r.i+1),position:count(r.p+1),
   status:['automatic','confirmation','blocked'].includes(r.status)?r.status:'unknown',
   stage:['profile','source','registration','reading','mapping','geometry','complete'].includes(r.stage)?r.stage:'unknown',
   stop:stops.find(s=>r.reason?.includes(s)),registered:!!r.registered,template:!!r.template,
   fit:r.fit&&{sites:count(r.fit.sites),landmarks:count(r.fit.landmarks),expected:count(r.fit.expected),compatible:count(r.fit.compatible),nearby:count(r.fit.nearby),weakRows:count(r.fit.weakRows)},
   anchors:count(r.anchors),projected:count(r.projected),nameReview:!!r.identityReview,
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
  const {pages,automatic,confirmation,blocked,registered,readable,uncertain,unread}=summary(group)
  return {version:group[0].k+1,position:group[0].p+1,pages,automatic,confirmation,blocked,registered,readable,uncertain,unread}
 })
 const reviews={},nrEvidence={bubbles:0,handwriting:0,fused:0,review:0},handwriting={},recovered={MC:0,NR:0}
 for(const r of pages){
  for(const k of Object.keys(nrEvidence))nrEvidence[k]+=count(r.nrEvidence?.[k])||0
  for(const k of ['MC','NR'])recovered[k]+=count(r.recovered?.[k])||0
  for(const k of ['verified','uncertain','conflict','no frame','unavailable'])if(count(r.hand?.[k]))handwriting[k]=(handwriting[k]||0)+r.hand[k]
 }
 for(const r of pages)for(const a of r.audit||[]){
  if(!['MC','NR','WR'].includes(a.kind)||!['position','multiple','uncertain','format','handwriting','blank','limit','review'].includes(a.code))continue
  const key=a.kind+' '+a.code
  reviews[key]=(reviews[key]||0)+1
 }
 const omrOnly={accepted:0,review:0}
 for(const r of pages.filter(r=>r.status==='automatic'))for(const k of Object.keys(omrOnly))omrOnly[k]+=r.omrOnly?.[k]||0
 return {build:'83.18a',omrOnly,reviews,recovered,nrEvidence,handwriting,byPosition,pages:records}
}
