// Read-only geometry replay. Never serialize source pixels, marks, text or identity.
import {discover,registerStudent,pageEvidence,reviewNeeds} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {circles} from '../v73/src/scanner-collective.js'
import {toGrayImage} from '../v73/src/omr-image.js'

const categories=['mc','nr','wr','name']
const counts=blocks=>Object.fromEntries(categories.map(k=>[k,blocks.filter(b=>b.kind===k).length]))
function code(e){
 const msg=String(e?.message||'')
 return ['Incomplete numerical panel','Different region count','Region moved or missing','Different bubble print','Different option count','Short layout mismatch','Insufficient registration support','Layout mismatch','No answer regions','Unsupported projected position','Unverified bubble print','Check the printed version','Excluded during page verification','Page needs individual verification','No marked questions selected','Select a reader','Attach and confirm a key'].find(x=>msg.startsWith(x))||'Unclassified hold'
}
export function analyse(im,profile,reason){
 const g=toGrayImage(im),ref=profile?.blocks
 const input=[80,81].includes(profile?.revision)?classifySites(g,profile.hints):null
 const points=input?.usable??circles(g)
 const report={savedReason:code({message:reason}),width:g.width,height:g.height,candidates:input?.raw.length??points.length,textRejected:input?.text.length??0}
 if(!ref||(!input&&profile.revision!==78))return {report:{...report,status:'No regional profile'},points:[]}
 report.expected=counts(ref)
 if(profile.revision===81&&profile.source==='blank')return {report:{...report,status:'Attach and confirm a key'},points:[]}
 let blocks
 try{
  const registered=profile.revision===78?registerStudent(g,ref,points):locate(g,profile,input)
  blocks=registered
  report.detected=counts(registered)
  report.method=registered.registration?.method||'aligned'
  if(registered.recovered&&!registered.template||registered.short)report.inspectionRequired=true
  if(registered.registration?.projected)report.recoveredSites=registered.registration.projected
  Object.assign(report,reviewNeeds(registered))
  report.printCheck=pageEvidence(g,registered,profile)
  report.status='Layout registered during replay'
 }catch(e){
  report.status=code(e)
  if(e.region)report.region=e.region
 }
 // Legacy discovery diagnostics only. Never run a second locator on a
 // registered template or reinterpret a failed template as a new layout.
 if(!blocks&&!g.context?.recovery){
  try{blocks=discover(g,points);report.detected=counts(blocks)}
  catch(e){report.discoveryFailure=code(e)}
 }
 const d=g.discovery||{}
 report.runLengths=d.runs
 report.nestedRemoved=d.nestedRemoved
 const panel=d.incompleteNR
 if(panel&&!report.method){
  report.panel={firstUnlinkedDigit:panel.completeRows,rowsLinked:panel.completeRows,origin:[panel.x,panel.y],pitch:[panel.dx,panel.dy],nearbyRuns:panel.nearby}
 }
 if(g.printComparison)report.printComparison=g.printComparison
 if(g.versionReview){report.versionReview=true;report.inspectionRequired=true}
 if(g.context?.recovery)report.recovery=g.context.recovery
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
 const registered=r.status==='Layout registered during replay'
 const delta=r.expected&&r.detected?categories.filter(k=>r.expected[k]!==r.detected[k]).map(k=>k.toUpperCase()+' expected '+r.expected[k]+', found '+r.detected[k]).join(' · '):''
 const region=r.region
 const detail=region&&!region.observedRows?'No matching block was found.':region&&region.expectedRows!==region.observedRows?
  'Expected '+region.expectedRows+' rows. The nearest block of this type has '+region.observedRows+'.':
  region?'The nearest matching block starts '+Math.round(Math.hypot(region.origin[0]-region.nearest[0],region.origin[1]-region.nearest[1]))+' pixels away. The limit is '+region.limit+' pixels.':''
 return [
 r.savedReason==='Excluded during page verification'?'You excluded this page during verification. It remains on hold until you accept a reread or enter responses manually.':'',
 r.versionReview?'Retry this page to compare it with the saved key. You must confirm the version before accepting.':'',
 r.recovery?.weakRow?'In the '+r.recovery.weakRow.kind.toUpperCase()+' block, row '+r.recovery.weakRow.row+' has '+r.recovery.weakRow.observed+' of '+r.recovery.weakRow.expected+' measured positions.':'',
 r.recovery?.stop?'Recovery stopped · '+r.recovery.stop+'.':'',
 r.textRejected?'Excluded '+r.textRejected+' text-like candidates before layout discovery.':'',
 delta||(!r.detected&&r.expected?'Saved key blocks · '+list(r.expected):''),
 region?'Key block '+region.index+'. '+detail:'',
 r.recoveredSites?'Orange rings show '+r.recoveredSites+' recovered position'+(r.recoveredSites===1?'':'s')+'. Check each against the paper.':r.panel?'Linked '+r.panel.rowsLinked+' of 10 digit rows. The orange box marks the first row the detector could not link (digit '+r.panel.firstUnlinkedDigit+').':'',
 r.printComparison?'The print beside '+r.printComparison.matched+' of '+r.printComparison.rows+' multiple-choice rows matched a majority of '+r.printComparison.peers+' reference scans. This check cannot read the version label. Compare question numbers and version with the key before marking.':'',
 registered&&r.identityReview?'The name grid is uncertain. Check the name separately. Confirmed names stay unchanged.':'',
 registered&&r.responseReview?r.responseReview+' response(s) need manual review.':'',
 registered?'The layout now fits. Retry this page and check the paper and version before accepting. No grades have changed.':'Registration check · '+r.status
 ].filter(Boolean).join('\n')
}
