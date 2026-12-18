// Read-only geometry replay. Never serialize source pixels, marks, text or identity.
import {discover,registerStudent} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {circles} from '../v73/src/scanner-collective.js'
import {toGrayImage} from '../v73/src/omr-image.js'

const categories=['mc','nr','wr','name']
const counts=blocks=>Object.fromEntries(categories.map(k=>[k,blocks.filter(b=>b.kind===k).length]))
function code(e){
 const msg=String(e?.message||'')
 return ['Incomplete numerical panel','Different region count','Region moved or missing','Different bubble print','Different option count','Short layout mismatch','Insufficient registration support','Layout mismatch','No answer regions','Unsupported projected position','Unverified bubble print','Check the printed version','Excluded during page verification'].find(x=>msg.startsWith(x))||'Unclassified hold'
}
export function analyse(im,profile,reason){
 const g=toGrayImage(im),ref=profile?.blocks
 const input=[80,81].includes(profile?.revision)?classifySites(g,profile.hints):null
 const points=input?.usable??circles(g)
 const report={savedReason:code({message:reason}),width:g.width,height:g.height,candidates:input?.raw.length??points.length,textRejected:input?.text.length??0}
 if(!ref||(!input&&profile.revision!==78))return {report:{...report,status:'No regional profile'},points:[]}
 report.expected=counts(ref)
 let blocks
 try{blocks=discover(g,points);report.detected=counts(blocks)}
 catch(e){report.discoveryFailure=code(e)}
 const d=g.discovery||{}
 report.runLengths=d.runs
 report.nestedRemoved=d.nestedRemoved
 const panel=d.incompleteNR
 if(panel){
  report.panel={firstUnlinkedDigit:panel.completeRows,rowsLinked:panel.completeRows,origin:[panel.x,panel.y],pitch:[panel.dx,panel.dy],nearbyRuns:panel.nearby}
 }
 try{
  const registered=profile.revision===78?registerStudent(g,ref,points):locate(g,profile,input)
  blocks=registered
  report.detected=counts(registered)
  if(registered.registration?.method==='verified NR grid'){
   report.recoveredSites=registered.registration.projected
   report.detected=counts(registered)
  }
  report.status='Layout registered during replay'
  report.method=registered.registration?.method||'aligned'
 }catch(e){report.status=profile.revision===78&&report.discoveryFailure||code(e)}
 const local=panel?points.filter(p=>p.x>=panel.x-.5*panel.dx&&p.x<=panel.x+3.5*panel.dx&&p.y>=panel.y-1.5*panel.dy&&p.y<=panel.y+9.5*panel.dy):points
 return {report,points:blocks?blocks.flatMap(b=>b.rows.flat()):local}
}
export function overlay(canvas,im,points,panel,show){
 canvas.width=im.width;canvas.height=im.height
 const ctx=canvas.getContext('2d');ctx.putImageData(im.pixels,0,0)
 if(!show)return
 ctx.strokeStyle='#008781';ctx.lineWidth=2
 for(const t of points){ctx.strokeStyle=t.projected?"#d74214":"#008781";ctx.beginPath();ctx.arc(t.x,t.y,t.radius||8,0,Math.PI*2);ctx.stroke()}
 if(panel){
  const [x,y]=panel.origin,[dx,dy]=panel.pitch
  ctx.strokeStyle='#d74214';ctx.lineWidth=4
  ctx.strokeRect(x-.5*dx,y+(panel.firstUnlinkedDigit-.5)*dy,4*dx,dy)
 }
}
export function summary(r){
 const list=c=>categories.map(k=>k.toUpperCase()+' '+c[k]).join(' · ')
 return [r.textRejected?'Excluded '+r.textRejected+' text-like candidates before layout discovery.':'',r.expected?'Saved key blocks: '+list(r.expected):'',r.detected?'Detected blocks: '+list(r.detected):'Discovery stopped before a complete block count was available.',
 r.recoveredSites?'Recovered '+r.recoveredSites+' filled position(s) from the surrounding grid. Retry this page to check the orange rings before accepting.':r.panel?'Linked '+r.panel.rowsLinked+' of 10 digit rows. The orange box marks the first row the detector could not link (digit '+r.panel.firstUnlinkedDigit+').':'',
 'Registration check: '+r.status+'.'].filter(Boolean).join('\n')
}
