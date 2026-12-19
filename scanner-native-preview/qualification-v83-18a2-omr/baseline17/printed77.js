import {readResponses} from './recognition15.js'
import {patch,collect} from './evidence83.js'
import * as mcRules from './mc82.js'
import {tagged} from './nr-order.js'
// Printed-symbol grids. All sites are inferred separately on each raster.
import {circles,sample} from '../../v73/src/scanner-collective.js'
import {openPdf} from '../../v73/src/pdf-input.js'
import {toGrayImage} from '../../v73/src/omr-image.js'
import {makeTemplate,provisional} from './batch76.js'
import {approvedPage} from '../../v73/src/scanner-review-v71.js'

const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
const left=row=>row[0]
function columns(rows,pitch){
 const lanes=[]
 for(const r of rows.sort((a,b)=>left(a).x-left(b).x)){
  let lane=lanes.find(l=>Math.abs(left(l[0]).x-left(r).x)<pitch*.48)
  if(!lane)lanes.push(lane=[])
  lane.push(r)
 }
 return lanes.map(l=>l.sort((a,b)=>left(a).y-left(b).y))
}
export function discover(g){
 const raw=circles(g)
 const sizes=raw.map(p=>p.radius).sort((a,b)=>a-b)
 const r=sizes[Math.floor(sizes.length*.77)]
 if(!r)throw Error('No bubble rings')
 const points=raw.filter(p=>Math.abs(p.radius-r)<r*.16)
 const next=(p,min,max)=>points.filter(q=>q.x>p.x+min*r&&q.x<p.x+max*r&&Math.abs(p.y-q.y)<r*.38).sort((a,b)=>a.x-b.x)[0]
 const runs=[],seen=new Set()
 for(let p of points.sort((a,b)=>a.x-b.x)){
  if(seen.has(p))continue
  const row=[]
  while(p&&!seen.has(p)){row.push(p);seen.add(p);p=next(p,2.6,3.5)}
  if(row.length>=2)runs.push(row)
 }
 const pitch=median(runs.map(r=>r[1].x-r[0].x))
 if(!pitch)throw Error('No regular printed rows')
 const names=columns(runs.filter(r=>r.length===27),pitch).find(l=>l.length>=3)||[]
 const nr=[],used=new Set(),mc=[],wr=[]
 for(const dots of runs.filter(r=>r.length===2)){
  const grid=[]
  for(let i=1;i<=10;i++){
   const row=runs.find(r=>r.length===4&&Math.abs(r[1].x-dots[0].x)<.4*pitch&&Math.abs(r[1].y-dots[0].y-i*pitch)<pitch*.38)
   if(!row)break
   grid.push(row)
  }
  if(grid.length===10){nr.push([...dots,...grid.flat()]);grid.forEach(row=>used.add(row))}
 }
 nr.sort((a,b)=>a[0].x-b[0].x)
 const candidates=[]
 for(let row of runs.filter(r=>!used.has(r)&&r.length>=3&&r.length<=7)){
  const last=row.at(-1),half=next(last,4.8,19)
  if(half&&(half.x-row[0].x)<pitch*9&&Math.abs((half.x-row[0].x)/pitch-Math.round((half.x-row[0].x)/pitch))<.18&&runs.every(other=>!other.includes(half))){
   wr.push([...row,half]);continue
  }
  if(row.length===4)candidates.push(row)
 }
 for(let lane of columns(candidates,pitch)){
  if(lane.length<2)continue
  for(let i=1;i<lane.length;i++){
   const step=(lane[i][0].y-lane[i-1][0].y)/pitch
   if(step<1.1||step>2)throw Error('Incomplete choice column or numerical grid')
  }
  mc.push(...lane)
 }
 if(!nr.length&&!mc.length&&!wr.length)throw Error('No response blocks')
 return {mc,nr,wr:columns(wr,pitch).flat(),names,pitch}
}
function matches(a,b){
 for(let k of ['mc','nr','wr']){
  if(a[k].length!==b[k].length)return false
  for(let [i,row] of a[k].entries()){
   const other=b[k][i]
   if(other.length!==row.length||row.some((p,j)=>Math.hypot(p.x-other[j].x,p.y-other[j].y)>a.pitch*.95))return false
  }
 }
 return true
}
export function pick(g,row,trace){
 const scores=row.map(p=>sample(g,p,'nr'))
 if(trace)trace.push(...scores)
 if(scores.some(s=>s===null||s>.28&&s<.56))return -2
 const hits=scores.flatMap((s,i)=>s>=.56?[i]:[])
 return hits.length>1?-2:hits[0]??-1
}
function read(g,l){
 const mc=l.mc.map(row=>{
  const scores=[],i=pick(g,row,scores)
  return {scores,printed:true,...(i===-2?{reason:'Check marks'}:{value:i<0?' ':'ABCD'[i],method:'printed'})}
 })
 const nr=l.nr.map(row=>{
  let v='',slots=[]
  for(let j=0;j<4;j++){
   const col=row.slice(2).filter((p,k)=>k%4===j)
   if(j===1||j===2)col.push(row[j-1])
   const fractions=[],i=pick(g,col,fractions);slots.push({fractions,value:i===-2?undefined:i===-1?' ':i===10?'.':String(i),reason:i===-2?'Check marks':undefined})
   v+=i===-2?'?':i===-1?' ':i===10?'.':String(i)
  }
  return v.includes('?')||!/^ *[0-9]+(?:\.[0-9]+)? *$/.test(v)?{reason:'Check numerical response',printed:true,slots}:{value:v,printed:true,slots}
 })
 return {mc,nr}
}
export function assess(g,l,answers,reading=readResponses(g,{...l,methods:l.mc.map(()=>'printed')},{legacyPrinted:true})){
 collect(g,l,reading)
 const t=makeTemplate(l),items=provisional(t,answers,reading,true).items,d=l.pitch
 for(let [i,r] of l.wr.entries()){
  const scores=[],max=r.length-2,k=pick(g,r.slice(0,-1),scores),bonus=pick(g,r.slice(-1),scores)
  ;(reading.wr??=[]).push({scores,k,bonus,max,printed:true})
  const score=k+(bonus===0?.5:0),pending=k<0||bonus===-2||score>max
  items.push({blankWR:k===-1&&bonus===-1,id:'WR'+(i+1),points:pending?0:score,pending,raw:pending?'':String(score),method:'Teacher score',image:patch(g,r[0].x-d,r[0].y-d,r.at(-1).x-r[0].x+2*d,2*d)})
 }
 const name=l.names.map(row=>{const k=pick(g,row);return k===-2?'?':k<=0?' ':String.fromCharCode(64+k)}).join('').trim()
 return {items,name,nameImage:name?patch(g,l.names[0][0].x-d,l.names[0][0].y-d,28*d,(l.names.length+1)*d):undefined}
}
export function extra(image,profile,answers){
 const g=toGrayImage(image),l=discover(g)
 if(!matches(profile.layout,l))throw Error('Different printed layout')
 const reading=readResponses(g,{...l,methods:l.mc.map(()=>'printed')},{legacyPrinted:true})
 return {layout:l,reading,...assess(g,l,answers,reading),audit:[],evidence:'Registered'}
}
export async function printedBatch(key,stack,signal,progress,confirm,records){
 const pdf=await openPdf(stack,signal)
 try{
 const pages=stack.sheetNumbers||Array.from({length:pdf.count},(_,i)=>i+1)
 const renderPage=n=>pdf.render(pages[n-1])
 const kp=await openPdf(key,signal)
 let keyImage
 try{keyImage=await kp.render(key.sheetNumbers?.[0]||1)}finally{await kp.close()}
 const kg=toGrayImage(keyImage),layout=discover(kg),template=makeTemplate(layout),kr=read(kg,layout)
 const observations=[...kr.mc,...kr.nr].map((q,i)=>({id:template.items[i].id,multi:mcRules.multi(q),rawText:q.value,status:q.value?.trim()?'single':'blank',review:!!q.reason}))
 let sheets=[]
 for(let page=1;page<=pages.length;page++){
  progress('Checking printed grid '+page+' / '+pages.length)
  try{if(matches(layout,discover(toGrayImage(await renderPage(page)))))sheets.push({page,evidence:'inconclusive'})}catch{signal.throwIfAborted()}
 }
 if(!sheets.length)throw Error('No student layout matched the key. Check page order and alignment.')
 const confirmation=await confirm({template,observations,keyImage,studentReference:await renderPage(sheets[0].page),referenceSource:'collective',batchReview:{total:pages.length,failed:pages.length-sheets.length,sheets,renderPage}},signal)
 if(!confirmation?.batchConfirmed)throw Error('Key confirmation required')
 const answers=Object.fromEntries(template.items.map(t=>[t.id,t.kind==='nr'?confirmation.answers[t.id].trim().padEnd(4):confirmation.answers[t.id]]))
  mcRules.attach(tagged(answers,confirmation.anyOrder),confirmation.settings)
 const results=[]
 for(let page=1;page<=pages.length;page++){
  const s=sheets.find(x=>x.page===page)
  if(!s||!approvedPage({...s,reading:true},confirmation)){results.push({page,holdReason:s?"Page excluded or awaiting verification":"Printed layout did not match the key"});continue}
  const g=toGrayImage(await renderPage(page)),l=discover(g)
  const {items,name,nameImage}=assess(g,l,answers)
  results.push({page,name,nameImage,grade:{status:'provisional',items}})
 }
 records.profile={revision:77,layout}
 return {results,answers,maxima:layout.wr.map(r=>r.length-2)}
 }finally{await pdf.close()}
}
