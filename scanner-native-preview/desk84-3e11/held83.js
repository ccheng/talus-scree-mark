// Read-only geometry replay. Never serialize source pixels, marks, text or identity.
import {discover,registerStudent,pageEvidence,reviewNeeds} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {circles} from '../v73/src/scanner-collective.js'
import {toGrayImage} from '../v73/src/omr-image.js'
import {inspectTrace,recoverySummary} from './diagnostic84.js'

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
  const registered=profile.revision===78?registerStudent(g,ref,points):locate(g,profile,input,{geometryTrace:true})
  blocks=registered
  report.detected=counts(registered)
  report.method=registered.registration?.method||'aligned'
  if(registered.recovered&&!registered.template||registered.short)report.inspectionRequired=true
  if(registered.registration?.projected)report.recoveredSites=registered.registration.projected
  Object.assign(report,reviewNeeds(registered))
  report.geometryCheck=pageEvidence(g,registered,profile)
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
 const evidence=inspectTrace(g.context?.recovery,ref)
 if(g.context?.recovery)report.recovery=recoverySummary(g.context.recovery,evidence)
 const local=panel?points.filter(p=>p.x>=panel.x-.5*panel.dx&&p.x<=panel.x+3.5*panel.dx&&p.y>=panel.y-1.5*panel.dy&&p.y<=panel.y+9.5*panel.dy):points
 return {report,points:blocks?blocks.flatMap(b=>b.rows.flat()):local,detected:points,evidence}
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
// Independent toggles keep dense grids readable. Reference and selected anchors
// share the same coordinate frame (qualified pose or saved untransformed reference).
export function diagnosticOverlay(canvas,im,data,layers){
 overlay(canvas,im,data.evidence?(data.detected||data.points):data.points,data.report.panel,layers.detected)
 if(!data.evidence)return
 const ctx=canvas.getContext('2d'),{reference,anchors}=data.evidence
 const draw=(points,color,shape,pad=0)=>{
  ctx.strokeStyle=color;ctx.lineWidth=2.7;ctx.setLineDash([])
  for(const p of points){
   const r=(p.radius||8)+pad
   ctx.beginPath()
   if(shape==='cross'){ctx.moveTo(p.x-r*.55,p.y);ctx.lineTo(p.x+r*.55,p.y);ctx.moveTo(p.x,p.y-r*.55);ctx.lineTo(p.x,p.y+r*.55)}
   else if(shape==='diamond'){ctx.moveTo(p.x,p.y-r);ctx.lineTo(p.x+r,p.y);ctx.lineTo(p.x,p.y+r);ctx.lineTo(p.x-r,p.y);ctx.closePath()}
   else if(shape==='square')ctx.rect(p.x-r,p.y-r,2*r,2*r)
   else {ctx.setLineDash([4,3]);ctx.arc(p.x,p.y,r,0,Math.PI*2)}
   ctx.stroke()
  }
  ctx.setLineDash([])
 }
 if(layers.reference)draw(reference,'#215bd1','cross')
 if(layers.anchors)draw(anchors,'#ac6200','square',3)
 if(layers.unsupported)draw(anchors.filter(p=>!p.supported),'#d42035','ring',6)
 if(layers.prediction){const p=data.evidence.predictions?.find(t=>t.id===layers.prediction)
  if(p){draw(p.reference,'#803bb4','diamond',0);draw(p.anchors.filter(t=>!t.supported),'#b44592','ring',9)
   if(layers.lane&&p.lane){
    ctx.strokeStyle='#e74700';ctx.lineWidth=4;ctx.setLineDash([])
    for(const row of p.lane.rows){
     for(const t of row.points){ctx.beginPath();ctx.arc(t.x,t.y,t.radius+6,0,Math.PI*2);ctx.stroke()}
     ctx.beginPath();ctx.moveTo(row.points[0].x,row.points[0].y-19);ctx.lineTo(row.points.at(-1).x,row.points.at(-1).y-19);ctx.stroke()
    }
    const [a,b]=p.lane.rows;ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([])
   }
  }}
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

 r.recovery?.weakRow?'In the '+r.recovery.weakRow.kind.toUpperCase()+' block, row '+r.recovery.weakRow.row+' has '+r.recovery.weakRow.observed+' of '+r.recovery.weakRow.expected+' measured positions.':'',
 r.recovery?.attempts?'Direct: '+r.recovery.attempts.direct+' · Offset: '+r.recovery.attempts.offset+' · Rotation: '+r.recovery.attempts.rotation:'',
 r.recovery?.stop?'Recovery stopped · '+r.recovery.stop+'.':'',
 r.textRejected?'Excluded '+r.textRejected+' text-like candidates before layout discovery.':'',
 delta||(!r.detected&&r.expected?'Saved key blocks · '+list(r.expected):''),
 region?'Key block '+region.index+'. '+detail:'',
 r.recovery?.fitSites?r.recovery.fitSites+' selected anchors of '+r.recovery.referenceSites+' answer reference positions.':'',
 r.recovery?.validationSites?r.recovery.validationSites+' complete reference positions (all known blocks) used for extra-lane validation.':'',
 r.recoveredSites?r.recoveredSites+' projected position'+(r.recoveredSites===1?'':'s')+'. Check them against the paper.':r.panel?'Linked '+r.panel.rowsLinked+' of 10 digit rows. The orange box marks the first row the detector could not link (digit '+r.panel.firstUnlinkedDigit+').':'',

 registered&&r.identityReview?'The name grid is uncertain. Check the name separately. Confirmed names stay unchanged.':'',
 registered&&r.responseReview?r.responseReview+' response(s) need manual review.':'',
 registered?'The layout now fits. Retry this page and check the paper and version before accepting. No grades have changed.':'Registration check · '+r.status
 ].filter(Boolean).join('\n')
}

// This renderer is shared by the real held-page dialog and the fictional browser fixture.
function centreDiagnostic(cv,pt){
 if(!cv||!pt)return
 const box=cv.parentNode
 box.scrollLeft=pt.x*cv.clientWidth/cv.width-box.clientWidth/2
 box.scrollTop=pt.y*cv.clientHeight/cv.height-box.clientHeight/2
}
export function mountDiagnosticView(root,status,im,original,profile,entry,data,back){
 const $=s=>root.querySelector(s)
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const evidence=data.evidence,rows=evidence?.rows||[]
    const layer=(id,label,color,checked=true)=>'<label><input id="'+id+'" type="checkbox" '+(checked?'checked':'')+'> <span style="color:'+color+'">'+label+'</span></label>'
    const d=evidence?.details,predictions=evidence?.predictions||[],h=evidence?.hypothesis
    const describe=(t)=>{if(!t)return 'Unavailable';const rr=rows[t.row-1];const r=t.row?(' · physical row '+t.row+(rr?' ('+esc(rr.kind?.toUpperCase())+' '+rr.block+' / '+rr.row+')':'')+' · '+t.support+'/'+t.selected):'';return esc(t.gate||'Unavailable')+r+(Number.isSafeInteger(t.referenceExplainedRows)?' · '+t.referenceExplainedRows+' anchor-unmatched rows explained by full reference · '+t.surplusRows+' unexplained rows':'')+(t.inner?' · inner: '+describe(t.inner):'')}
    const detail=d?'<details open><summary>Registration rejection details</summary><small>Actual registration stage outcomes from the reference-aware routines. No grades or decisions are changed.</small>'+
      (d.verified?'<p>Direct: '+describe(d.direct)+'<br>Offset: '+describe(d.offset)+'<br>Rotation: '+describe(d.rotation)+'</p>'+
      (d.rotation.probes?.length?'<details><summary>Rotation probes ('+d.rotation.probes.length+')</summary><ol>'+d.rotation.probes.map(p=>'<li>'+esc((p.angle*180/Math.PI).toFixed(2))+'°: '+describe(p)+' · '+describe(p.offset)+'</li>').join('')+'</ol></details>':''):'<p>Detailed replay could not be verified. No rejection details inferred.</p>')+'</details>':''
    const hyp=h?'<p><strong>Independent block hypothesis:</strong> '+esc(h.status)+' · '+(h.trainingPairs??0)+' training pairs · '+(h.heldBlocks??0)+' excluded blocks · '+(h.heldSupported??0)+' / '+(h.heldSelected??0)+' held anchors supported. Diagnostic only, not a registration decision.</p>':''
    const pred=predictions.length?'<div class="row"><label for="estimate85">Transformed estimate</label><select id="estimate85"><option value="">Off</option>'+predictions.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.label)+(p.lane?' · extra lane witness':'')+'</option>').join('')+'</select></div><p id="estimateInfo85" class="sub">Select a rejected or diagnostic estimate to inspect its geometry. Purple diamonds are predictions, not accepted positions.</p>':''
    const table=rows.length?'<details open><summary>Anchor support by physical row ('+rows.length+')</summary><small>Nearby support uses the existing failure-diagnostic distance and radius tests; it is not a list of fitted correspondences. Estimate support counts unique nearby radius-compatible landmarks after projection (not an acceptance test). Select a row to centre it in the student scan.</small><div class="grid" style="max-height:240px"><table><thead><tr><th>Block / row</th><th>Sites</th><th>Selected</th><th>Nearby</th><th>Unsupported</th>'+(predictions.length?'<th>Estimate support</th>':'')+'</tr></thead><tbody>'+rows.map((r,j)=>'<tr><td><button data-anchor-row="'+j+'" '+(r.weak?'class="bad"':'')+'>'+esc((r.kind||'').toUpperCase())+' '+(r.block??'—')+' / '+(r.row??r.index)+'</button></td><td>'+r.reference+'</td><td>'+r.selected+'</td><td>'+r.nearby+'</td><td class="'+(r.weak?'bad':'')+'">'+r.unsupported+(r.weak?' · Weak':'')+'</td>'+ (predictions.length?'<td data-estimate-row="'+j+'">—</td>':'')+'</tr>').join('')+'</tbody></table></div></details>':''
    status.insertAdjacentHTML('afterend','<p style="white-space:pre-line">'+esc(summary(entry))+'</p>'+detail+hyp+pred+'<div id="laneEvidence86" aria-live="polite"></div>'+
     (evidence?'<p class="sub">'+(evidence.supportFrame==='fitted'?'Reference shown after the qualified pose.':'No qualified pose — reference shown at its original coordinates.')+' Red dashed rings mark selected anchors without nearby radius-compatible candidates; not missing answers.</p>':'<p class="sub">Detailed anchor evidence is unavailable for this legacy or non-template layout.</p>')+
     '<div class="row" id="layers84" style="gap:4px 14px">'+layer('rings83','Detected circles','#008781')+(evidence?layer('reference84','Reference positions (+)','#215bd1')+layer('anchors84','Selected anchors (□)','#ac6200')+layer('unsupported84','Unsupported anchors (dashed ring)','#d42035')+(predictions.some(p=>p.lane)?layer('lane86','Extra-lane witness (orange)','#e74700'):''):'')+'</div>'+
     '<p>Student source · File '+entry.sourceFile+' · PDF page '+entry.sourcePage+'</p><div class="proofScroll"><canvas id="student83"></canvas></div>'+table+
     '<p>Saved key · File '+entry.keyFile+' · PDF page '+entry.keyPage+'</p><small>Key overlay shows saved key coordinates; the student reference may come from a different verified source.</small><div class="proofScroll"><canvas id="key83"></canvas></div>'+(back?'<button id="diagnosticBack84">Back to resolution</button>':''))
    const paint=()=>{
     const layers={detected:$('#rings83').checked,reference:$('#reference84')?.checked,anchors:$('#anchors84')?.checked,unsupported:$('#unsupported84')?.checked,prediction:$('#estimate85')?.value,lane:$('#lane86')?.checked}
     diagnosticOverlay($('#student83'),im,data,layers)
     const p=predictions.find(t=>t.id===layers.prediction)
     if($('#estimateInfo85'))$('#estimateInfo85').textContent=p?('Diagnostic only · '+p.gate+' · matrix ['+p.matrix.slice(0,6).map(n=>n.toFixed(4)).join(', ')+'] · fit held RMS '+(Number.isFinite(p.rms)?p.rms.toFixed(3)+' px':'unavailable')+' · purple diamonds: projected reference; purple dashed rings: unsupported selected anchors.'):'Select an estimate to inspect its geometry. Purple diamonds are predictions, not accepted positions.'
     const info=$('#laneEvidence86')
     if(info){
      const l=p?.lane
      info.innerHTML=l?'<details open><summary>Extra-response-lane veto · first triggering pair</summary><p>Actual registration stage: '+l.candidateRows+' candidate rows unmatched to the complete reference; the first pair has horizontal rows, vertically separated. Scan circles and row-start comparison use student raster coordinates; inverse nearest-reference test uses fitter input coordinates. Full reference proximity uses the composed inverse (diagnostic only, not ownership).</p><small>Median fit-anchor radius '+l.tolerance.toFixed(2)+' px · start separation: Δx '+Math.abs(l.rows[0].x-l.rows[1].x).toFixed(2)+' px, Δy '+Math.abs(l.rows[0].y-l.rows[1].y).toFixed(2)+' px.</small>'+l.rows.map((r,i)=>'<p><button data-lane-row="'+i+'">Show triggering row '+(i+1)+'</button> · '+r.points.length+' circles · near response '+r.response+' · near name '+r.name+' · outside '+r.outside+' · reference block(s) '+(r.blocks.join(', ')||'none')+'</p><small>'+r.points.map(t=>'('+t.x.toFixed(1)+', '+t.y.toFixed(1)+') → fitter ('+t.inverse.x.toFixed(1)+', '+t.inverse.y.toFixed(1)+'); selected distance '+t.selectedDistance.toFixed(1)+'; '+(t.nearest?'nearest '+esc(t.nearest.kind)+' block '+t.nearest.block+' row '+t.nearest.row+' ('+t.nearest.distance.toFixed(1)+' px)':'no reference')).join('<br>')+'</small>').join('')+'</details>':''
      for(const b of info.querySelectorAll('[data-lane-row]'))b.onclick=()=>{
       const r=l.rows[+b.dataset.laneRow];if($('#lane86'))$('#lane86').checked=true
       diagnosticOverlay($('#student83'),im,data,{...layers,lane:true})
       centreDiagnostic($('#student83'),r.points[Math.floor(r.points.length/2)])
       $('#student83').parentNode.scrollIntoView({block:'nearest'})
      }
     }
     for(const cell of root.querySelectorAll('[data-estimate-row]')){const r=p?.rows[Number(cell.dataset.estimateRow)];cell.textContent=r?r.support+' / '+r.selected:'—'}
     if(original)overlay($('#key83'),original,profile?.blocks?.flatMap(b=>b.rows.flat())||[],null,evidence?layers.reference:layers.detected)
     else if($('#key83'))$('#key83').parentNode.textContent='Key preview unavailable.'
    }
    $('#layers84').onchange=paint
    if($('#estimate85')){ $('#estimate85').onchange=paint;const witness=predictions.find(p=>p.lane);if(witness)$('#estimate85').value=witness.id }
    paint()
    for(const b of root.querySelectorAll('[data-anchor-row]'))b.onclick=()=>{
     const j=Number(b.dataset.anchorRow),first=rows.slice(0,j).reduce((n,r)=>n+r.selected,0)
     const active=predictions.find(p=>p.id===$('#estimate85')?.value)
     const selected=(active?.anchors||evidence.anchors).slice(first,first+rows[j].selected)
     centreDiagnostic($('#student83'),selected.find(t=>!t.supported)||selected[0])
     $('#student83').parentNode.scrollIntoView({block:'nearest'})
    }
    if(back)$('#diagnosticBack84').onclick=back
    const panel=entry.panel
    const initialLane=predictions.find(p=>p.id===$('#estimate85')?.value)?.lane
    const focus=initialLane?.rows[0]?.points[0]||evidence?.anchors.find(t=>!t.supported)||data.points.find(t=>t.projected)||(panel&&{x:panel.origin[0]+1.5*panel.pitch[0],y:panel.origin[1]+panel.pitch[1]*panel.firstUnlinkedDigit})
    const region=entry.region
    const target=pair=>pair&&{x:pair[0],y:pair[1]}
    centreDiagnostic($('#student83'),focus||target(region?.nearest))
    if($('#key83'))centreDiagnostic($('#key83'),target(region?.origin))
}
