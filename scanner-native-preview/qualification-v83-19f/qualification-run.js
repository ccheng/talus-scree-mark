// Read-only physical qualification. All registration and handwriting acquisition
// use the shared application modules in this exact release directory.
import {locate} from './unified80.js'
import {registerStudent,layout,pageEvidence,read,acquireHandwriting} from './regions78.js'
import {cleanProfile} from './fresh83.js'
import {selectNR,saved} from './nr-order.js'
import {makeTemplate,provisional} from './batch76.js'
import {sourceRef} from './reprocess83.js'
import {toGrayImage} from '../v73/src/omr-image.js'
import {writingReader} from '../v73/src/scanner-collective-writing.js'
export const build='V83.19f.1–f.2'
function localImage(values,width,height){
 const c=document.createElement('canvas');c.width=width;c.height=height
 try{const ctx=c.getContext('2d'),image=ctx.createImageData(width,height)
 for(let i=0;i<width*height;i++){const v=values[i];image.data.set([v,v,v,255],4*i)}
 ctx.putImageData(image,0,0);return c.toDataURL('image/png')
 }finally{c.width=c.height=1}
}
function cropRegistration(g,trace){
 const points=trace?.geometry?.reference?.flat()??[]
 if(!points.length)return null
 const x=Math.max(0,Math.floor(Math.min(...points.map(q=>q.x-q.radius))-70)),y=Math.max(0,Math.floor(Math.min(...points.map(q=>q.y-q.radius))-70))
 const right=Math.min(g.width,Math.ceil(Math.max(...points.map(q=>q.x+q.radius))+70)),bottom=Math.min(g.height,Math.ceil(Math.max(...points.map(q=>q.y+q.radius))+70))
 const width=right-x,height=bottom-y
 if(width<=0||height<=0)return null
 const values=new Uint8Array(width*height)
 for(let j=0;j<height;j++)values.set(g.values.subarray((y+j)*g.width+x,(y+j)*g.width+right),j*width)
 return {x,y,width,height,png:localImage(values,width,height)}
}
export async function inspectAssessment(doc,files,open,signal,progress=()=>{},makeWriter=writingReader){
 const records=[]
 let n=0
 for(const [k,v] of [doc,...(doc.others||[])].entries())for(let p=0;p<v.parts;p++){
  if(!v.qs.some(q=>q.part===p))continue
  let model;try{model=cleanProfile(v.profiles[p])}catch{}
  const writer=makeWriter(signal)
  try{for(const [i,row] of v.rows.entries()){
   signal.throwIfAborted()
   const qs=v.qs.filter(q=>q.part===p&&/^(MC|NR)/.test(q.id))
   const enabled=qs.filter(q=>!q.disabled)
   const record={version:k+1,paper:i+1,page:p+1,status:'unavailable',stage:'source',expected:enabled.length}
   records.push(record);progress(++n)
   if(!model||![78,80,81].includes(model.revision)){record.stage='profile';continue}
   let pdf
   try{
    const [file,num]=sourceRef(v,row,i,p)
    if(!files[file])throw Error('Missing source')
    pdf=await open(files[file])
    const image=await pdf.render(num),g=toGrayImage(image)
    record.stage='registration'
    let blocks
    try{blocks=model.revision===78?registerStudent(g,model.blocks):locate(g,model,undefined,{geometryTrace:true})}
    catch(e){record.status='registration-held';record.stop=String(e.message).startsWith('Layout mismatch')?e.message:'Registration unavailable';record.registration=g.context?.recovery??null;continue}
    record.registration=g.context?.recovery??null
    record.registrationResult=blocks.registration
    if(blocks.registration?.method==='template rotation')try{record.rasterCrop=cropRegistration(g,record.registration)}catch{}
    record.evidence=pageEvidence(g,blocks)
    record.status=record.evidence==='Registered'?'registered':'confirmation'
    if(record.status!=='registered')continue
    record.stage='recognition'
    const l=layout(blocks),reading=read(g,l)
    const template=makeTemplate(l)
    if(template.items.length!==qs.length||new Set(qs.map(q=>q.id)).size!==qs.length||template.items.some(t=>!qs.some(q=>q.id===t.id))){
     record.mappingError=true;record.stage='mapping';continue
    }
    // Existing grading boundary is used only to interpret enabled MC marking
    // modes. Recognition receives no key and no grade is exported or saved.
    const omrGrade=provisional(template,saved(qs),reading,true)
    record.omr={mc:[],nr:[]}
    for(const q of enabled){
     const j=Number(q.id.slice(2))-1
     if(q.id.startsWith('MC')){
      const item=omrGrade.items.find(t=>t.id===q.id),raw=item?.effective??item?.raw,value=typeof raw==='string'&&!raw.trim()?' ':raw
      record.omr.mc.push({id:q.id,value:typeof value==='string'?value:null,reason:!item?.pending&&Number.isFinite(item?.points)&&typeof value==='string'?null:'Review'})
     }else{
      const d=selectNR({...reading.nr[j],hand:undefined},!!q.anyOrder)
      record.omr.nr.push({id:q.id,value:d.value??null,reason:d.reason??null})
     }
    }
    const audit=[]
    const result=await acquireHandwriting(image,g,l,writer,signal,audit)
    record.handwritingUnavailable=!!result.unavailable
    record.frames=l.nr.map((_,j)=>{
     const a=audit[j],h=result.hands[j],frame=h?.sequences?.frame??null
     return {id:'NR'+(j+1),complete:a?.papers?.length===4&&a.regions?.length===4&&a.papers.every(pair=>pair.length===2&&pair.every(x=>x?.length===1444)),frame,status:h?.status??'unavailable',
      regions:a?.regions??[],v72:h?.sequences?.v72??null}
    })
    record.stage='complete'
   }catch(e){signal.throwIfAborted();record.stageError=true}
   finally{await pdf?.close()}
  }}finally{writer.close()}
 }
 return {schema:'scree-v83-19f-private-1',build,records}
}
export function counts(run){
 const out={schema:'scree-v83-19f-counts-1',build,pages:0,registered:0,registrationHeld:0,confirmation:0,unavailable:0,rotationRegistered:0,stageErrors:0,mappingErrors:0,handwritingUnavailablePages:0,frames:0,complete:0,recovered:0,v72Available:0,omrTotal:0,omrAutomatic:0,omrReview:0,omrHeld:0}
 for(const r of run.records){
  out.pages++;out[{'registered':'registered','registration-held':'registrationHeld','confirmation':'confirmation'}[r.status]||'unavailable']++
  if(r.stageError)out.stageErrors++
  if(r.mappingError)out.mappingErrors++
  out.omrTotal+=r.expected??0
  if(r.handwritingUnavailable)out.handwritingUnavailablePages++
  if(r.status==='registered'&&r.registrationResult?.method==='template rotation')out.rotationRegistered++
  const omr=[...(r.omr?.mc??[]),...(r.omr?.nr??[])]
  for(const row of omr)out[row.reason||typeof row.value!=='string'?'omrReview':'omrAutomatic']++
  out.omrHeld+=Math.max(0,(r.expected??0)-omr.length)
  for(const f of r.frames||[]){out.frames++;if(f.complete)out.complete++;if(f.frame==='recovered')out.recovered++;if(f.v72&&!f.v72.unavailable)out.v72Available++}
 }
 return out
}
