import {omrState} from './omr-state.js'
// Read-only snapshots. No detector, sampler, grader or persistent storage.
const pct=x=>Number.isFinite(x)?(100*x).toFixed(1)+'%':'—'
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const ratio=x=>Number.isFinite(x)?x.toFixed(2)+'×':'—'
const word=s=>s==null?'none':String(s).replaceAll(' ','□')
export function describe(kind,source,item,sites){
 const q=source.measured||source,nr=kind==='NR',wr=kind==='WR',printed=q.printed||q.method==='printed'
 const [low,high]=printed?[.28,.56]:nr?[.43,.55]:[.13,.52]
 const slots=q.slots||[]
 const selected=wr?(q.k>=0?String(q.k)+(q.bonus===0?'.5':''):'none'):
  nr?word(q.value??(slots.length?slots.map(s=>s.value??'?').join(''):null)):word(q.value??(item.mcClear?item.raw:null))
 const reasons=[]
 let code
 const add=(k,s)=>{code??=k;reasons.push(s)}
 if(source.unreadable||sites.some(p=>p.unreadable))add('position',[...new Set(sites.filter(p=>p.unreadable).map(p=>p.issue||'Unverified position'))].join(', ')||source.reason||'Unverified position')
 function check(scores,labels,prefix){
  const missing=[],mid=[],hits=[]
  scores.forEach((x,i)=>{
   if(!Number.isFinite(x))missing.push(labels[i])
   else if(x>low&&x<high)mid.push(labels[i])
   else if(x>=high)hits.push(labels[i])
  })
  if(missing.length)add('position',prefix+'No valid sample at '+missing.join(', ')+' (outline or boundary check)')
  if(hits.length>1)add('multiple',prefix+'Multiple fills at '+hits.join(', '))
  if(mid.length)add('uncertain',prefix+'Between cutoffs at '+mid.join(', '))
  if(nr&&!printed&&hits.length===1&&!missing.length){
   const [a,b]=[...scores].sort((a,b)=>b-a)
   if(a-b<.15)add('uncertain',prefix+'Top gap '+pct(a-b)+' below 15%')
  }
 }
 if(wr){
  check(q.scores.slice(0,-1),sites.map((_,i)=>i),'')
  check(q.scores.slice(-1),['½'],'')
  if(q.k===-1)add('blank','No base score selected')
  if(q.k+(q.bonus===0 ? .5 : 0)>q.max)add('limit','Score exceeds '+q.max)
 }else if(nr){
  slots.forEach((s,i)=>{
   const pre='Column '+(i+1)+' · '
   if(s.reason&&!s.qualification)check(s.fractions,'0123456789.',pre)
   if(s.reason&&s.qualification)add(s.reason==='multiple'?'multiple':s.reason==='missing'?'position':'uncertain',pre+(s.veto||s.reason))
   if(s.veto&&!s.qualification)add('uncertain',pre+s.veto)
   reasons.push(pre+'OMR '+omrState(s))
   if(s.spatial)reasons.push(pre+(s.spatial.adaptive!=null?'Adaptive '+s.spatial.adaptive+' / local '+s.spatial.local+' · ':'')+'noise '+pct(s.spatial.noise))
  })
  if(q.reason==='format'||printed&&q.reason&&!slots.some(s=>s.reason))add('format','Slot order does not form an accepted number')
  if(!source.unreadable){
   const hand=q.hand
   if(item.sources)reasons.push('Positions · '+item.sources.join(' / '))
   if(item.trace?.reason?.startsWith('Slot '))add(q.reason?'uncertain':'handwriting',item.trace.reason)
   else if(!q.reason){
    const reason=item.trace?.reason
    add(q.value==='    '?'blank':reason==='Invalid bubble format'?'format':'handwriting',reason||'Verify the complete response')
   }
   reasons.push('Handwriting · '+(hand?.status||'unavailable')+(hand?.status==='verified'?' · '+word(hand.value):''))
   if(hand?.slots)hand.slots.forEach((slot,i)=>{
    const fmt=rows=>(rows||[]).filter(Boolean).map(r=>word(r[0])+' '+pct(r[1])).join(', ')
    if(slot)reasons.push('Box '+(i+1)+' · CNN '+fmt(slot.cnn)+' · TinyOCR '+fmt(slot.tiny))
   })
  }
 }else{
  if(!q.qualification)check(q.scores||[],'ABCDE','')
  else if(q.reason)add(q.reason==='multiple'?'multiple':q.reason==='missing'?'position':'uncertain',q.veto||q.reason)
  if(item.mcClear)reasons.push('Multiple marks require a decision under the selected MC rule')
  if(q.veto&&!q.qualification)add('uncertain',q.veto)
  if(q.reason==='uncertain')reasons.push('No qualified recovery'+(q.calibration?' · pencil floor '+pct(q.calibration.floor)+' · typical '+pct(q.calibration.typical):''))
 }
 if(!code)add('review',source.reason||item.reason||'Pending decision')
 const cells=sites.map((p,i)=>{
  const col=i<2?i+1:(i-2)%4,digit=i<2?10:Math.floor((i-2)/4)
  const label=nr?(col+1)+'·'+(digit===10?'.':digit):wr?(i===sites.length-1?'½':String(i)):'ABCDE'[i]
  const ink=nr?slots[col]?.fractions?.[digit]:q.scores?.[i]
  const spatial=nr?slots[col]?.spatial:q.spatial
  const j=nr?digit:i
  const evidence=nr?slots[col]?.qualification?.[digit]:q.qualification?.[i]
  const geometry=p.registered?'Template '+(p.ringDetected?'ring detected':'ring absent')+' · rim '+(p.rim??'—'):'Observed geometry'
  return {label,ink,geometry,expected:p.expected,evidence,x:p.x,y:p.y,r:p.radius,projected:p.projected,issue:p.issue||(p.unreadable?'Unverified':''),
   detail:spatial?('Δ '+pct(spatial.binary[j])+' / '+pct(spatial.gray[j])+(spatial.localGray?' / '+pct(spatial.localGray[j]):'')):!nr&&q.ink?.[i]&&('Mean '+pct(q.ink[i].mean)+' · cover '+pct(q.ink[i].coverage))}
 })
 return {id:item.id,kind,selected,code,reasons,low,high,cells,omrStates:nr?slots.map(s=>({state:omrState(s),value:s.value,reason:s.reason,veto:s.veto})):wr?undefined:[{state:omrState(q),value:q.value,reason:q.reason,veto:q.veto}],decision:item.pending?'Review':'Automatic',effective:item.effective,aperture:(nr||printed) ? .76 : .62}
}
export function capture(image,result,item){
 const [,kind,n]=/^(MC|NR|WR)(\d+)$/.exec(item.id)
 const k=kind.toLowerCase(),sites=result.layout[k][n-1]
 const a=describe(kind,result.reading[k][n-1],item,sites)
 const min=axis=>Math.max(0,Math.floor(Math.min(...sites.map(p=>p[axis]-1.6*p.radius))))
 const max=axis=>Math.ceil(Math.max(...sites.map(p=>p[axis]+1.6*p.radius)))
 const x=min('x'),y=min('y'),cv=document.createElement('canvas')
 cv.width=Math.min(image.width,max('x'))-x
 cv.height=Math.min(image.height,max('y'))-y
 const pixels=image.pixels instanceof Uint8ClampedArray?new ImageData(image.pixels,image.width,image.height):image.pixels
 cv.getContext('2d').putImageData(pixels,-x,-y,x,y,cv.width,cv.height)
 try{return {...a,x,y,w:cv.width,h:cv.height,crop:cv.toDataURL(),writing:kind==='NR'?item.image:undefined}}finally{cv.width=cv.height=1}
}
const css=`
.ra14{font:14px/1.4 system-ui;color:#233344;overflow-wrap:anywhere}
.ra14 section{break-inside:auto;padding:12px 0;border-top:1px solid #bccad2}
.ra14 figure{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:8px 0}
.ra14 svg,.ra14 img{width:100%;max-height:300px;object-fit:contain}
.ra14 .values{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;font-size:12px;font-variant-numeric:tabular-nums}
.ra14 .values div{padding:4px;background:#eef3f5}.ra14 .values .hit{color:#005d52;background:#dcf4ed;font-weight:bold}
.ra14 .values .warn{color:#963600;background:#ffecd8}
.ra14.hide14 circle{display:none}.ra14 .writing{max-width:180px;display:block;max-height:80px}
.ra14 details[open] summary{margin-bottom:6px}
@page{margin:10mm}@media print{.ra14{font-size:10px;line-height:1.2}.ra14 section{padding:5px 0;break-inside:auto}.ra14 h3{font-size:12px;break-after:avoid;margin:6px 0}.ra14 figure{margin:4px 0}.ra14 .values{font-size:8px;gap:1px;grid-template-columns:repeat(6,minmax(0,1fr))}.ra14 .values div{break-inside:avoid}.ra14 .values div{padding:2px}.ra14 svg,.ra14 img{max-height:155px}.ra14 .writing{max-height:44px}}
`
function card(a,print){
 const rings=a.cells.map(c=>{
  const color=c.issue?'#d01530':c.projected?'#d46000':'#007e75'
  return '<circle cx="'+(c.x-a.x)+'" cy="'+(c.y-a.y)+'" r="'+c.r+'" stroke="'+color+'"/>'+
   '<circle cx="'+(Math.round(c.x)-a.x)+'" cy="'+(Math.round(c.y)-a.y)+'" r="'+c.r*a.aperture+'" stroke="#2377ff" stroke-dasharray="2 1"/>'
 }).join('')
 const detail=c=>'<br>'+safe(c.geometry)+'<br>'+safe(c.expected?'Expected '+[c.expected.x,c.expected.y,c.expected.radius].map(x=>x.toFixed(1)).join(', '):'')+'<br>'+safe('Sample '+[c.x,c.y,c.r].map(x=>x.toFixed(1)).join(', '))+(c.evidence?'<br>'+safe(c.evidence.regime+' · '+pct(c.evidence.darkness)+' · '+ratio(c.evidence.dominance)+' / '+ratio(c.evidence.required))+'<br>'+safe('Raw '+pct(c.evidence.rawGray)+' · controls '+c.evidence.controls+' · edge / ink '+ratio(c.evidence.roughness)+' · minor spread '+pct(c.evidence.minorSpread)+' · aperture spread '+pct(c.evidence.spread))+'<br>'+safe(c.evidence.failures.join(' / ')||'Qualified')+(c.evidence.groupReview?'<br>'+safe(c.evidence.groupReview):''):'')
 const values=a.cells.map((c,i)=>(a.kind==='NR'&&i===0?'<span></span>':a.kind==='NR'&&i===2?'<span></span>':'')+'<div class="'+(c.issue||!Number.isFinite(c.ink)||c.ink>a.low&&c.ink<a.high?'warn':c.ink>=a.high?'hit':'')+'"><b>'+safe(c.label)+'</b><br>'+pct(c.ink)+(c.issue?'<br>'+safe(c.issue):'')+(c.detail?'<br>'+safe(c.detail):'')+detail(c)+'</div>').join('')
 return '<section><b>'+safe(a.title)+' · '+safe(a.id)+'</b><br>'+safe(a.decision||'Review')+' · Final reading '+safe(word(a.effective))+'<br>Bubble reading · '+safe(a.selected)+'<br>'+safe(a.reasons.join(' / '))+
 (a.writing?'<img class="writing" alt="Handwriting" src="'+a.writing+'">':'')+
 '<figure><img alt="Original response" src="'+a.crop+'"><svg role="img" aria-label="Registered template and samples" viewBox="0 0 '+a.w+' '+a.h+'" fill="none"><image width="'+a.w+'" height="'+a.h+'" href="'+a.crop+'"/>'+rings+'</svg></figure>'+
 (print?'':'<details><summary>Bubble measurements</summary>')+
 '<p>Initial empty ≤ '+pct(a.low)+' · filled ≥ '+pct(a.high)+' · sample radius '+pct(a.aperture)+(a.kind==='NR'?' · column × digit':'')+'</p><div class="values">'+values+'</div>'+(print?'':'</details>')+'</section>'
}
export function showAudit(pages,modal,back,accepted=false){
 const all=pages.flatMap(p=>(p.audit||[]).map(a=>({...a,title:p.version+' · Paper '+(p.i+1)+' · Page '+(p.p+1),paper:p.version+' · '+(p.i+1)})))
 const legend='<p>Original and registered crop · teal template · orange projected · red unverified · dashed blue sample. Ink is the share of sampled pixels below 145/255. A dash means no valid measurement. □ blank · ? unresolved · Δ binary / grey above local baseline (third value, when present, is the second grey aperture). The three-regime policy uses darkness above same-symbol controls. Observed / required dominance is shown per candidate. Binary cutoffs are retained for sparse controls and legacy keys.</p>'
 modal(accepted?'Automatic reading audit':'Visual recognition audit','<style>'+css+'</style><div class="ra14"><button id="return14">Back to results</button> <button id="pdf14">Print / Save PDF</button><p>Private student work. Only save or print to a trusted destination.</p><label>Group by <select id="group14"><option value="paper">Paper</option><option value="kind">Type</option><option value="code">Reason</option></select></label><label><input type="checkbox" checked id="rings14"> Show geometry</label>'+legend+'<div id="cards14"></div></div>')
 const root=document.querySelector('#modal .ra14'),el=id=>root.querySelector('#'+id)
 const draw=print=>{
  const key=el('group14').value,groups=new Map()
  for(const a of all){if(!groups.has(a[key]))groups.set(a[key],[]);groups.get(a[key]).push(a)}
  return [...groups].map(([s,rows])=>'<h3>'+safe(s)+' ('+rows.length+')</h3>'+rows.map(a=>card(a,print)).join('')).join('')
 }
 el('return14').onclick=back
 el('rings14').onchange=e=>root.classList.toggle('hide14',!e.target.checked)
 el('group14').onchange=()=>{el('cards14').innerHTML=draw(false)}
 el('group14').onchange()
 el('pdf14').onclick=async()=>{
  const w=window.open('','_blank')
  if(!w)return alert('Allow this tab to open a local print preview.')
  w.opener=null
  w.document.title='Private recognition audit'
  w.document.body.innerHTML='<style>'+css+'</style><main class="ra14">'+legend+draw(true)+'</main>'
  await Promise.all([...w.document.images].map(im=>im.decode().catch(()=>{})))
  if(!w.closed)w.print()
 }
 root.parentElement.scrollTop=0
}
