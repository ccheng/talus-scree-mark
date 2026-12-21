// V83.19 private local geometry diagnostics. No recognition/grade decisions.
import {locate} from './registration-trace.js'
import {registerStudent,layout,pageEvidence,read} from '../qualification-v83-18b-ensemble/candidate/regions78.js'
import {cleanProfile} from '../qualification-v83-18b-ensemble/candidate/fresh83.js'
import {selectNR} from '../qualification-v83-18b-ensemble/candidate/frozen-nr-order.js'
import {sourceRef} from '../qualification-v83-18b-ensemble/candidate/reprocess83.js'
import {writingCrops} from '../qualification-v83-18b-ensemble/scanner-collective-writing.js'
import {toGrayImage} from '../v73/src/omr-image.js'
import {frameBank} from '../v73/src/scanner-frame-v67.js'
export const pin={baseline:'598b4fc885f7acadebd696141800fcd5080f16a0',diagnosticBase:'3da352c8ad2c63d3883917e59a0d35f5db3c4053',modelRelease:'cd7bd71671cdd47afe878712',experiment:'V83.19-rotation-1'}
const geometryPoint=({x,y,radius})=>({x,y,radius})
function region(points,g,pad=40){
 if(!points.length)return null
 const x=Math.max(0,Math.floor(Math.min(...points.map(p=>p.x-p.radius))-pad)),y=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y-p.radius))-pad))
 const right=Math.min(g.width,Math.ceil(Math.max(...points.map(p=>p.x+p.radius))+pad)),bottom=Math.min(g.height,Math.ceil(Math.max(...points.map(p=>p.y+p.radius))+pad))
 if(right<=x||bottom<=y)return null
 return {x,y,width:right-x,height:bottom-y}
}
function crop(g,r){
 if(!r)return null
 const c=document.createElement('canvas');c.width=r.width;c.height=r.height
 try{const ctx=c.getContext('2d'),d=ctx.createImageData(r.width,r.height)
 for(let j=0;j<r.height;j++)for(let i=0;i<r.width;i++){const v=g.values[(r.y+j)*g.width+r.x+i],k=4*(j*r.width+i);d.data[k]=d.data[k+1]=d.data[k+2]=v;d.data[k+3]=255}
 ctx.putImageData(d,0,0);return {...r,png:c.toDataURL('image/png')}
 }finally{c.width=c.height=1}
}
export function frameShadow(bank,g,page,l){
 const audit=[],items=writingCrops(g,page,l,audit)
 return audit.map((b,i)=>{
  const complete=b.originals.length===4&&b.originals.every(Boolean)&&items[i].handwritingObservation.tinyPapers.every(s=>s.every(Boolean))
  const grid=l.nr[i],record={id:b.id,regions:b.regions, ...(complete?{papers:true}:{})}
  const direct=b.diagnostic?.frame
  const isolated=frameBank()(g,grid,record)
  const shadow=bank(g,grid,record)
  return {id:b.id,complete,direct,isolated,shadow,grid:grid.map(geometryPoint),
   ...(!complete?{rasterCrop:crop(g,region(grid.slice(0,6),g,Math.ceil(60*g.height/page.height)))}:{})}
 })
}
export async function inspectAssessment(doc,files,open,signal,progress=()=>{}){
 const records=[]
 const versions=[doc,...(doc.others||[])]
 let n=0
 for(const [k,v] of versions.entries())for(let p=0;p<v.parts;p++){
  if(!v.qs.some(q=>q.part===p))continue
  // Fresh history for each assessment version and page position. No sharing across groups.
  const bank=frameBank()
  let model
  try{model=cleanProfile(v.profiles[p])}catch{}
  for(const [i,row] of v.rows.entries()){
   signal.throwIfAborted()
   const record={version:k+1,paper:i+1,page:p+1,status:'unavailable',stage:'source'}
   records.push(record);progress(++n)
   if(!model||![78,80,81].includes(model.revision)){record.stage='profile';continue}
   let pdf
   try{
    const [file,num]=sourceRef(v,row,i,p)
    if(!files[file])throw Error('Missing source')
    pdf=await open(files[file])
    const image=await pdf.render(num)
    const g=toGrayImage(image)
    record.raster={width:g.width,height:g.height};record.pageSize={width:image.pdfPage?.width,height:image.pdfPage?.height}
    record.stage='registration'
    let blocks
    try{blocks=model.revision===78?registerStudent(g,model.blocks):locate(g,model)}
    catch(e){
     record.status='registration-held';record.stop=String(e.message).startsWith('Layout mismatch')?e.message:'Registration unavailable'
     record.registration=g.context?.recovery??null
     const points=record.registration?.geometry?.reference?.flat()??[]
     if(points.length)record.rasterCrop=crop(g,region(points,g,70))
     continue
    }
    record.registration=g.context?.recovery??null
    record.registrationResult=blocks.registration
    record.evidence=pageEvidence(g,blocks)
    record.status=record.evidence==='Registered'?'registered':'confirmation'
    if(record.status!=='registered')continue
    record.stage='frames'
    const l=layout(blocks)
    if(blocks.registration?.method==='template rotation'){
     // Frozen reader; private evidence only. No teacher scores or answer key read.
     record.rotationOmr=read(g,l).nr.map(v=>selectNR({...v,hand:undefined},false))
     record.rasterCrop=crop(g,region(record.registration.geometry.reference.flat(),g,70))
    }
    record.frames=frameShadow(bank,g,image.pdfPage,l)
    record.stage='complete'
   }catch(e){signal.throwIfAborted();record.stageError=true}
   finally{if(pdf)await pdf.close()}
  }
 }
 signal.throwIfAborted()
 return {schema:'scree-v83-19-private-geometry-1',...pin,records}
}
export function counts(run){
 const out={schema:'scree-v83-19-counts-1',...pin,pages:0,registered:0,registrationHeld:0,confirmation:0,unavailable:0,frameStageErrors:0,rotationRegistered:0,frames:0,complete:0,missing:0,shadowRecovered:0}
 for(const r of run.records){
  out.pages++;out[{'registered':'registered','registration-held':'registrationHeld','confirmation':'confirmation'}[r.status]||'unavailable']++
  if(r.stageError)out.frameStageErrors++
  if(r.status==='registered'&&r.registrationResult?.method==='template rotation')out.rotationRegistered++
  for(const f of r.frames||[]){out.frames++;out[f.complete?'complete':'missing']++;if(!f.complete&&f.shadow.reason==='recovered')out.shadowRecovered++}
 }
 return out
}
