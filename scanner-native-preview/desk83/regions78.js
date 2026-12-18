import * as mcRules from './mc82.js'
import {tagged} from './nr-order.js'
// Region discovery works on one raster at a time. No page type or answer key input.
import {circles,rim,sample,measure,printWindows,peerEvidence,verifyPrint} from '../v73/src/scanner-collective.js'
import {fitGridAffine} from '../v73/src/scanner-grid-fit.js'
import {pick,assess} from './printed77.js'
import {makeTemplate} from './batch76.js'
import {openPdf} from '../v73/src/pdf-input.js'
import {toGrayImage} from '../v73/src/omr-image.js'
import {approvedPage} from '../v73/src/scanner-review-v71.js'
import {writingReader} from '../v73/src/scanner-collective-writing.js'
import {mergeBoxes} from './evidence83.js'

const pitch=r=>r[1].x-r[0].x
const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const at=(points,x,y,t)=>points.find(p=>Math.abs(p.x-x)<t&&Math.abs(p.y-y)<t)
export function runs(points){
 const rows=[],used=new Set()
 for(const a of points.sort((a,b)=>a.x-b.x)){
  if(used.has(a))continue
  const near=points.filter(b=>b.x>a.x+2.25*a.radius&&b.x<a.x+6.4*a.radius&&
    Math.abs(b.y-a.y)<.42*a.radius&&Math.abs(a.radius-b.radius)<.24*a.radius&&!used.has(b))
  for(const b of near){
   const r=[a,b];let dx=pitch(r)
   while(true){
    const p=at(points,a.x+r.length*dx,r.at(-1).y,dx*.14)
    if(!p||used.has(p)||Math.abs(p.radius-a.radius)>.26*a.radius)break
    r.push(p)
    // Average over the run to avoid accumulated rounding error.
    dx=(p.x-a.x)/(r.length-1)
   }
   if(r.length<3)continue
   rows.push(r);r.forEach(p=>used.add(p));break
  }
 }
 return rows
}
export function style(g,rows){
 // Discount strong fills. Printed glyphs leave ink in most remaining interiors.
 const scores=rows.flat().map(p=>sample(g,p,'mc')).filter(x=>x!==null&&x<.52)
 if(scores.length<rows.length*2)return 'unknown'
 const ratio=scores.filter(x=>x>.039).length/scores.length
 return ratio>.68?'printed':ratio<.25?'empty':'unknown'
}
export function describe(blocks){
 return blocks.map(b=>({kind:b.kind,rows:b.rows.length,columns:b.rows[0].length,reader:b.method,x:Math.round(b.rows[0][0].x),y:Math.round(b.rows[0][0].y)}))
}
// Shared by initial discovery and template registration. Keep the outer
// ring when a printed character creates an interior contour.
export function outerSites(points){
 return points.filter(p=>!points.some(q=>q.radius>p.radius*1.25&&distance(p,q)<q.radius*.45))
}
export function scoreTail(r,points,occupied){
 const d=pitch(r),p=r[0]
 if(r.length<=7)for(let i=r.length+1;i<=9;i++){
  const q=at(points,p.x+d*i,r.at(-1).y,.17*d)
  if(q&&!occupied.has(q)&&Math.abs(q.radius-p.radius)<.24*p.radius)return q
 }
}
export function discover(g,points=circles(g),geometryOnly=false){
 const candidates=points.length
 points=outerSites(points)
 const rows=runs(points).sort((a,b)=>a[0].y-b[0].y)
 const diagnostic=g.discovery={candidates,nestedRemoved:candidates-points.length,runs:rows.reduce((m,r)=>{m[r.length]=(m[r.length]||0)+1;return m},{})}
 const taken=new Set(),blocks=[]
 for(const first of rows){
  if(taken.has(first)||first.length!==4)continue
  const d=pitch(first),{x,y}=first[0]
  const second=rows.find(r=>r.length===4&&Math.abs(r[0].x-x)<.2*d&&r[0].y-y>.53*d&&r[0].y-y<1.65*d)
  if(!second)continue
  let dy=second[0].y-y
  const dots=first.map(p=>at(points,p.x,p.y-dy,.24*dy))
  if(dots[0]||dots[3]||!dots[1]||!dots[2])continue
  const grid=[first,second]
  for(let i=2;i<10;i++){
   const r=rows.find(r=>r.length===4&&Math.abs(r[0].x-x)<.31*d&&Math.abs(pitch(r)-d)<.14*d&&Math.abs(r[0].y-y-i*dy)<.26*dy)
   if(!r)break
   grid.push(r);dy=(r[0].y-y)/i
  }
  if(grid.length!==10){
   diagnostic.incompleteNR={x,y,dx:d,dy,completeRows:grid.length,nearby:rows.filter(r=>Math.abs(r[0].x-x)<2*d&&r[0].y>=y-dy&&r[0].y<y+10*dy).map(r=>[r[0].x,r[0].y,r.length])}
   throw Error('Incomplete numerical panel. Inspect the key or use standard scanning.')
  }
  grid.forEach(r=>taken.add(r))
  blocks.push({kind:'nr',rows:[[dots[1],dots[2]],...grid]})
 }
 const occupied=new Set(rows.flat().concat(blocks.flatMap(b=>b.rows.flat())))
 const lanes=[]
 for(const r of rows){
  if(taken.has(r))continue
  const d=pitch(r),p=r[0]
  const half=scoreTail(r,points,occupied)
  if(half){blocks.push({kind:'wr',rows:[[...r,half]]});occupied.add(half);continue}
  if(![4,5,26,27].includes(r.length))continue
  let lane=lanes.find(l=>l[0].length===r.length&&Math.abs(l.at(-1)[0].x-p.x)<.24*d&&
   Math.abs(pitch(l[0])-d)<.15*d&&p.y-l.at(-1)[0].y<3.6*d)
  if(!lane)lanes.push(lane=[])
  lane.push(r)
 }
 for(const lane of lanes){
  if(lane[0].length>=26){
   if(lane.length>=2)blocks.push({kind:'name',rows:lane,side:'left',turn:'cw'})
   continue
  }
  const d=pitch(lane[0])
  // A damaged numerical panel must not silently become ten MC questions.
  const dense=lane.length>=7&&lane[0].length===4&&median(lane.slice(1).map((r,i)=>r[0].y-lane[i][0].y))<=1.06*d
  const method=geometryOnly||lane.length<2||dense?'unknown':style(g,lane)
  blocks.push({kind:'mc',rows:lane,method,detected:method})
 }
 if(!blocks.some(b=>['mc','nr'].includes(b.kind)))throw Error('No answer regions found.')
 // Group by column, then order vertically within each column.
 const columns=[]
 for(const b of blocks.sort((a,b)=>a.rows[0][0].x-b.rows[0][0].x)){
  const p=b.rows[0][0]
  let c=columns.find(c=>Math.abs(c[0].rows[0][0].x-p.x)<p.radius)
  if(!c)columns.push(c=[])
  c.push(b)
 }
 diagnostic.blocks=describe(blocks)
 return columns.flatMap(c=>c.sort((a,b)=>a.rows[0][0].y-b.rows[0][0].y))
}
// Estimate translation from neighbouring rings, then validate the target
// against its own pixels. Never copy a response or glyph from another page.
export function verifiedSites(g,points,pool,raw=points){
 const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
 const pairs=[],missing=[]
 for(const p of pool){
  const q=points.find(q=>Math.hypot(q.x-p.x,q.y-p.y)<p.radius*.96&&Math.abs(q.radius-p.radius)<.25*p.radius)
  if(q)pairs.push({p,x:q.x-p.x,y:q.y-p.y})
  else missing.push(p)
 }
 const added=[]
 if(pairs.length<.85*pool.length)return added
 for(const p of missing){
  const near=pairs.filter(a=>Math.hypot(p.x-a.p.x,p.y-a.p.y)<12*p.radius)
  if(near.length<5)continue
  const dx=median(near.map(a=>a.x)),dy=median(near.map(a=>a.y))
  if(near.filter(a=>Math.hypot(a.x-dx,a.y-dy)<.25*p.radius).length<.8*near.length)continue
  const q={x:p.x+dx,y:p.y+dy,radius:p.radius,projected:true,votes:p.votes}
  if(rim(g,q)>=24&&!raw.some(t=>Math.hypot(t.x-q.x,t.y-q.y)<p.radius*1.5))added.push(q)
 }
 return added
}

// A saved NR grid can serve as a local reference only when its two
// decimal positions anchor a unique grid. Reuse the pooled site verifier.
// Require strong interior ink as well as ring support for this single-page case.
function filledSites(g,ref,points,raw){
 const additions=[]
 for(const b of ref){
  if(b.kind!=='nr'||b.rows.length!==11||b.rows[0].length!==2)continue
  const [left,right]=b.rows[0],step=pitch(b.rows[1]),options=[]
  for(const dot of points){
   if(distance(dot,left)>4*left.radius||Math.abs(dot.radius-left.radius)>.24*left.radius)continue
   const translate=p=>({...p,x:p.x+dot.x-left.x,y:p.y+dot.y-left.y})
   const matches=p=>at(points,p.x,p.y,.20*step)
   const end=translate(right)
   if(!matches(end)||matches({...dot,x:dot.x-step})||matches({...end,x:end.x+step}))continue
   const grid=b.rows.flat().map(translate),seen=grid.map(matches).filter(Boolean)
   if(seen.length<38||new Set(seen).size!==seen.length)continue
   const missing=verifiedSites(g,points,grid,raw)
   if(missing.length+seen.length===42&&missing.every(t=>sample(g,t,'nr')>=.55))options.push(missing)
  }
  if(options.length===1)additions.push(...options[0])
 }
 return additions
}
export function registerStudent(g,ref,points=circles(g),raw=points){
 try{return align(ref,discover(g,points))}
 catch(original){
  if(original.message==='Different bubble print')throw original
  const extra=filledSites(g,ref,points,raw)
  if(!extra.length)throw original
  const initial=g.discovery
  try{
   const out=align(ref,discover(g,[...points,...extra]))
   const projected=out.filter(b=>b.kind==='nr').flatMap(b=>b.rows.flat()).filter(p=>p.projected).length
   if(projected!==extra.length)throw original
   out.recovered=true
   out.registration={method:'verified NR grid',projected}
   return out
  }catch(e){
   g.discovery=initial
   if(e.message==='Different bubble print')throw e
   throw original
  }
 }
}
export function align(ref,observed){
 // Match by position rather than by index. Fit distributed anchors, then
 // check every site, including sites omitted from the bounded fit.
 if(ref.length!==observed.length)throw Error('Different region count')
 const available=new Set(observed),pairs=[],out=[]
 for(const [i,b] of ref.entries()){
  const p=b.rows[0][0]
  const other=[...available].filter(o=>o.kind===b.kind&&o.rows.length===b.rows.length)
   .sort((a,c)=>distance(p,a.rows[0][0])-distance(p,c.rows[0][0]))[0]
  if(!other||distance(p,other.rows[0][0])>4*p.radius){
   const err=Error('Region moved or missing')
   const sameKind=[...available].filter(t=>t.kind===b.kind).sort((a,c)=>distance(p,a.rows[0][0])-distance(p,c.rows[0][0]))[0]
   const q=(other||sameKind)?.rows[0][0]
   err.region={index:i+1,expectedRows:b.rows.length,observedRows:(other||sameKind)?.rows.length??0,
    origin:[p.x,p.y],nearest:q?[q.x,q.y]:null,limit:Math.round(4*p.radius)}
   throw err
  }
  if(b.detected&&b.detected!=='unknown'&&other.detected!=='unknown'&&other.detected!==b.detected)throw Error('Different bubble print')
  available.delete(other)
  b.rows.forEach((r,j)=>{
   if(r.length!==other.rows[j].length)throw Error('Different option count')
   r.forEach((from,k)=>pairs.push({row:i+'-'+j,from,to:other.rows[j][k]}))
  })
  out.push({...b,rows:other.rows})
 }
 const r=median(pairs.map(p=>p.from.radius))
 const anchors=pairs.length<=256?pairs:Array.from({length:256},(_,i)=>pairs[Math.floor(i*pairs.length/256)])
 // Tiny layouts cannot establish an affine transform. Require near-identical
 // translation at every site and individual teacher inspection instead.
 if(pairs.length<9||new Set(pairs.map(p=>p.row)).size<3){
  const dx=median(pairs.map(p=>p.to.x-p.from.x)),dy=median(pairs.map(p=>p.to.y-p.from.y))
  if(Math.hypot(dx,dy)>r||pairs.some(({from:p,to:q})=>Math.abs(p.radius-q.radius)>.2*p.radius||
   Math.hypot(p.x+dx-q.x,p.y+dy-q.y)>.24*p.radius))throw Error('Short layout mismatch')
  out.short=true
  return out
 }
 const fit=fitGridAffine(anchors,{tolerance:.52*r})
 if(fit.status!=='fit'||fit.heldOut.rms>.34*r)throw Error('Insufficient registration support')
 const [a,b,c,d,e,f]=fit.matrix
 if(Math.max(Math.abs(a-1),Math.abs(e-1),Math.abs(b),Math.abs(d))>.035||
  pairs.some(({from:p,to:q})=>Math.abs(p.radius-q.radius)>.32*p.radius||
   Math.hypot(a*p.x+b*p.y+c-q.x,d*p.x+e*p.y+f-q.y)>.68*p.radius))throw Error('Layout mismatch')
 return out
}
export function layout(blocks){
 const mc=[],nr=[],wr=[],methods=[]
 for(const b of blocks){
  if(b.kind==='mc'&&b.method!=='ignore'){
   if(!['empty','printed'].includes(b.method))throw Error('Select a reader for each uncertain block')
   b.rows.forEach((r,i)=>{if(!b.skip?.includes(i)){mc.push(r);methods.push(b.method)}})
  }
  if(b.kind==='nr'){const r=b.rows.flat();r.step=pitch(b.rows[1]);nr.push(r)}
  if(b.kind==='wr')wr.push(...b.rows)
 }
 if(!mc.length&&!nr.length)throw Error('No marked questions selected')
 return {mc,nr,wr,methods,names:[],pitch:pitch(wr[0]||mc[0]||nr[0])}
}
export function read(g,l,student=true){
 const base=measure(g,{mc:l.mc.filter((_,i)=>l.methods[i]==='empty'),nr:l.nr},{student})
 let j=0
 const mc=l.mc.map((r,i)=>{
  if(l.methods[i]==='empty')return base.mc[j++]
  const k=pick(g,r)
  return k===-2?{reason:'Check marks',printed:true,scores:r.map(p=>sample(g,p,'nr'))}:{value:k<0?' ':'ABCDE'[k],method:'printed'}
 })
 // Shield provisional grading, including multi-select and handwriting credit.
 const reading={mc,nr:base.nr}
 for(const k of ['mc','nr'])l[k].forEach((row,i)=>{
  if(row.some(p=>p.unreadable))reading[k][i]={reason:'Unverified bubble position',unreadable:true,method:'Manual review',printed:k==='mc'&&l.methods[i]==='printed'}
 })
 return reading
}

function nameBox(b){
 const a=b.rows[0],z=b.rows.at(-1),d=pitch(a)
 const x=b.side==='left'?Math.min(a[0].x,z[0].x)-2*d:Math.max(a.at(-1).x,z.at(-1).x)+.55*d
 return [x,a[0].y-.5*d,1.45*d,z[0].y-a[0].y+d].map(Math.round)
}
function rotated(image,b){
 const [x,y,w,h]=nameBox(b)
 const src=document.createElement('canvas'),dest=document.createElement('canvas')
 src.width=dest.height=w;src.height=dest.width=h
 const s=src.getContext('2d'),ctx=dest.getContext('2d')
 s.fillStyle='white';s.fillRect(0,0,w,h);s.putImageData(image.pixels,-x,-y)
 if(b.turn==='ccw'){ctx.translate(0,w);ctx.rotate(-Math.PI/2)}
 else{ctx.translate(h,0);ctx.rotate(Math.PI/2)}
 ctx.drawImage(src,0,0)
 return dest
}
export function reviewNeeds(blocks){
 const l=layout(blocks)
 return {identityReview:blocks.some(b=>b.kind==='name'&&b.rows.flat().some(p=>p.projected)),
  responseReview:[...l.mc,...l.nr,...l.wr].filter(row=>row.some(p=>p.unreadable)).length}
}
async function identify(image,g,blocks,ocr){
 const {identityReview}=reviewNeeds(blocks)
 const bubbles=[],writing=[],crops=[],merged=[],nameGlyphs=[]
 for(const b of blocks.filter(b=>b.kind==='name')){
  if(identityReview){crops.push(rotated(image,b));continue}
  const strengths=[]
  const text=b.rows.map(r=>{
   const k=pick(g,r),offset=r.length-26
   strengths.push('clear')
   if(k===-2){
    const hits=r.map((p,i)=>({i,s:sample(g,p,'nr')})).sort((a,b)=>b.s-a.s)
    if(hits.every(t=>Number.isFinite(t.s))&&hits[0].s>.28&&hits[1].s<=.28&&hits[0].i>=offset){
     strengths[strengths.length-1]='weak'
     return String.fromCharCode(65+hits[0].i-offset)
    }
    return '?'
   }
   return k<offset?' ':String.fromCharCode(65+k-offset)
  })
  if(b.turn==='cw'){text.reverse();strengths.reverse()}
  const raw=text.join('')
  bubbles.push(raw.trim())
  const c=rotated(image,b),{width,height}=c
  crops.push(c)
  const data=c.getContext('2d').getImageData(0,0,width,height).data
  let result
  try{result=await ocr({width,height,pixels:Uint8Array.from({length:width*height},(_,i)=>data[i*4])},c,text.length)}catch{}
  writing.push(typeof result==='string'?result:result?.text||'')
  nameGlyphs.push(result?.glyphs||[])
  merged.push(mergeBoxes(raw,strengths,writing.at(-1),nameGlyphs.at(-1)))
 }
 if(!crops.length)return {}
 const c=document.createElement('canvas')
 c.width=Math.max(...crops.map(t=>t.width));c.height=crops.reduce((n,t)=>n+t.height,0)
 let y=0
 for(const t of crops){c.getContext('2d').drawImage(t,0,y);y+=t.height}
 const bubbleName=bubbles.join(' ').trim(),writtenName=writing.join(' ').trim()
 return {name:merged.join(' ').trim(),bubbleName,writtenName,nameGlyphs,nameImage:c.toDataURL()}
}
export function inspect(image,blocks,signal,report){
 const el=(tag,msg='')=>{const e=document.createElement(tag);e.textContent=msg;return e}
 const box=el('dialog'),cv=el('canvas'),ctx=cv.getContext('2d'),err=el('p')
 box.style.cssText='width:min(92vw,850px);max-height:90dvh;overflow:auto'
 cv.width=image.width;cv.height=image.height;cv.style.width='100%'
 const totals=['mc','nr','wr'].map(k=>blocks.filter(b=>b.kind===k).reduce((n,b)=>n+(k==='nr'?1:b.rows.length),0)+' '+k.toUpperCase()).join(' · ')
 const exportButton=el('button','Download diagnostics')
 exportButton.onclick=()=>{const link=el('a','');link.href=URL.createObjectURL(new Blob([JSON.stringify(report||{build:'82-layout1',key:{regions:describe(blocks)}},null,2)],{type:'application/json'}));link.download='scree-diagnostics-v82.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)}
 box.append(el('h2','Check detected regions'),el('strong',totals),el('br'))
 box.append(exportButton)
 box.append(el('p','Compare all rows with the key. Check column order, missing rows and any extra blocks. Cancel if incomplete. Name boxes are outlined in blue. Orange rings mark recovered key sites. Check each against the original.'),cv)
 const draw=()=>{
  ctx.putImageData(image.pixels,0,0)
  const n={mc:0,nr:0,wr:0,name:0}
  for(const [i,b] of blocks.entries()){
   const points=b.rows.flat(),r=points[0].radius*1.4
   const x=Math.min(...points.map(p=>p.x))-r,y=Math.min(...points.map(p=>p.y))-r
   ctx.lineWidth=4;ctx.strokeStyle=b.method==='ignore'?'#999':b.method==='unknown'?'#c60':'#007969'
   ctx.strokeRect(x,y,Math.max(...points.map(p=>p.x))+r-x,Math.max(...points.map(p=>p.y))+r-y)
   ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 26px sans-serif';ctx.fillText(String(i+1),x,Math.max(28,y-5))
   if(b.kind==='name'){ctx.strokeStyle='#1266db';ctx.strokeRect(...nameBox(b))}
   const count=b.method==='ignore'?0:b.kind==='mc'?b.rows.length-(b.skip?.length||0):1
   for(const p of points.filter(p=>p.projected)){
    ctx.strokeStyle='#b14a08';ctx.beginPath();ctx.arc(p.x,p.y,p.radius*1.4,0,2*Math.PI);ctx.stroke()
   }
   for(const j of b.skip||[]){
    const row=b.rows[j]
    ctx.strokeStyle='#c54129';ctx.beginPath();ctx.moveTo(row[0].x-r,row[0].y)
    ctx.lineTo(row.at(-1).x+r,row.at(-1).y);ctx.stroke()
   }
   labels[i].textContent=(i+1)+' · '+b.kind.toUpperCase()+' '+(count?n[b.kind]+1+(count>1?'–'+(n[b.kind]+count):''):'omitted')
   n[b.kind]+=count
  }
 }
 const labels=[]
 for(const b of blocks){
  const line=el('div'),label=el('strong');labels.push(label)
  line.className='row';line.style.marginBottom='10px';line.append(label);box.append(line)
  function choice(field,options){
   const sel=el('select');sel.setAttribute('aria-label',field+' '+labels.length)
   for(const [k,v] of Object.entries(options))sel.add(new Option(v,k))
   sel.value=b[field];sel.onchange=()=>{b[field]=sel.value
    if(field==='turn')b.manualTurn=true
    if(field==='side'&&!b.manualTurn)sel.nextElementSibling.value=b.turn=b.side==='left'?'cw':'ccw'
    draw()};line.append(sel)
  }
  if(b.kind==='mc')choice('method',{unknown:'Choose reader…',empty:'Empty bubbles',printed:'Printed letters',ignore:'Exclude block'})
  if(b.kind==='mc'){
   b.skip=[]
   const details=el('details')
   details.append(el('summary','Exclude unused rows'))
   b.rows.forEach((r,i)=>{
    const label=el('label','Row '+(i+1)+' '),check=el('input')
    check.type='checkbox';check.setAttribute('aria-label','Skip block '+labels.length+' row '+(i+1))
    check.onchange=()=>{b.skip=check.checked?[...b.skip,i]:b.skip.filter(j=>j!==i);draw()}
    label.append(check);details.append(label)
   })
   line.append(details)
  }
  if(b.kind==='name'){choice('side',{left:'Boxes on left',right:'Boxes on right'});choice('turn',{ccw:'Rotate left',cw:'Rotate right'})}
 }
 draw()
 const ok=el('button','Use these regions'),cancel=el('button','Cancel')
 ok.className='primary';box.append(err,ok,cancel);document.body.append(box)
 return new Promise((resolve,reject)=>{
  function finish(v){signal.removeEventListener('abort',abort);box.remove();if(v)resolve();else reject(Error('Region review cancelled'))}
  const abort=()=>finish(false)
  signal.addEventListener('abort',abort,{once:true})
  box.oncancel=cancel.onclick=abort
  ok.onclick=()=>{try{layout(blocks);finish(true)}catch(e){err.textContent=e.message}}
  box.showModal()
 })
}
async function process(image,g,blocks,answers,writer,signal,record){
 const l=layout(blocks),reading=read(g,l),audit=record.writing=[]
 if(l.nr.length)try{
  const h=await writer.read(g,image.pdfPage,l,makeTemplate(l),{},audit)
  h.forEach((v,i)=>{if(!reading.nr[i].unreadable)reading.nr[i].hand=v})
 }catch{signal.throwIfAborted()}
 const {items}=assess(g,l,answers,reading)
 l.wr.forEach((row,i)=>{
  if(row.some(p=>p.unreadable))Object.assign(items[l.mc.length+l.nr.length+i],{points:0,pending:true,unresolved:true,raw:'',blankWR:false,method:'Manual review'})
 })
 return {items,reading,audit,...reviewNeeds(blocks)}
}
// Rereads and diagnostics must apply the same saved print comparison.
export function pageEvidence(g,blocks,profile,audit){
 const windows=printWindows(g,layout(blocks)),peers=profile.peers||[]
 const comparison=peerEvidence(windows,peers)
 if(audit)Object.assign(audit,{outcome:comparison,rows:windows.length,peers:peers.length})
 if(comparison==='inspect'){
  // Ask the same verifier for one row at a time. Its minimum is four
  // windows. This diagnostic never participates in the acceptance decision.
  const repeat=w=>Array(4).fill(w)
  const unmatched=[]
  const matched=windows.filter((w,i)=>{
   const match=verifyPrint(repeat(w),peers.map(p=>repeat(p[i])))
   if(!match)unmatched.push(i+1)
   return match
  }).length
  if(audit)Object.assign(audit,{matched,unmatched})
  g.printComparison={rows:windows.length,matched,peers:peers.length}
  // Only the interactive reread can request a proposal for a partial
  // print match. Structural conflicts never reach the print check.
  if(matched&&blocks.registration?.method.startsWith('template'))g.versionReview=true
  throw Error('Check the printed version.')
 }
 return blocks.recovered&&!blocks.template?'Check recovered geometry':blocks.short?'Check short layout':comparison
}
export async function extra(image,profile,answers,strategy,ocr,preview=false,audit){
 const g=toGrayImage(image),blocks=strategy?strategy.locate(g,profile):registerStudent(g,profile.blocks)
 let evidence,versionReview
 try{evidence=pageEvidence(g,blocks,profile,audit)}
 catch(e){
  // Only the read-only benchmark measures behind a print hold. Never
  // grant permission to commit these provisional readings.
  if(!(audit&&g.printComparison)&&(!preview||!g.versionReview))throw e
  if(audit)audit.partial=!!g.versionReview
  versionReview=g.printComparison
  evidence='Check the printed version against the saved key.'
 }
 const signal=new AbortController().signal,writer=writingReader(signal)
 try{return {layout:layout(blocks),versionReview,...await process(image,g,blocks,answers,writer,signal,{}),...(ocr?await identify(image,g,blocks,ocr):{}),evidence}}
 finally{writer.close()}
}
export async function regionalBatch(key,stack,signal,progress,confirm,records,ocr,strategy){
 const open=strategy?.openSource||openPdf
 const kp=await open(key,signal)
 let keyImage
 try{keyImage=await kp.render(key.sheetNumbers?.[0]||1)}finally{await kp.close()}
 const pdf=await open(stack,signal),writer=writingReader(signal)
 try{
  const pages=stack.sheetNumbers||Array.from({length:pdf.count},(_,i)=>i+1)
  const renderPage=n=>pdf.render(pages[n-1])
  const kg=toGrayImage(keyImage)
  const report=records.report
  if(report)report.key={width:kg.width,height:kg.height}
  let model
  try{model=strategy?await strategy.prepare(kg,pages.length,renderPage,progress,signal):{revision:78,blocks:discover(kg)}}finally{if(report){report.key.discovery=kg.discovery;report.key.context=kg.context}}
  if(report)Object.assign(report.key,{regions:describe(model.blocks),samples:model.samples,pool:model.pool?.length,restored:model.restoredKey})
  const {blocks}=model
  signal.throwIfAborted()
 await inspect(keyImage,blocks,signal,report)
 const l=layout(blocks),template=makeTemplate(l),kr=read(kg,l,false)
 const observations=[...kr.mc,...kr.nr].map((q,i)=>({id:template.items[i].id,kind:template.items[i].kind,multi:mcRules.multi(q),rawText:q.value,status:q.reason?'ambiguous':q.value?.trim()?'single':'blank',review:!!q.reason}))
  const sheets=[],results=[]
  for(let page=1;page<=pages.length;page++){
   progress('Registering regions · '+page+' / '+pages.length)
   const entry={page,sourcePage:pages[page-1]}
   report?.pages.push(entry)
   const g=toGrayImage(await renderPage(page))
   Object.assign(entry,{width:g.width,height:g.height})
   try{
    const regions=strategy?strategy.locate(g,model):registerStudent(g,blocks)
    entry.registration=regions.registration?.method||'aligned'
    sheets.push({page,regions,recoveredPose:!!regions.recovered,windows:printWindows(g,layout(regions))})
   }catch(e){signal.throwIfAborted();records.set(page,{failure:e.message});entry.failure=/^(Incomplete numerical panel|Different |No answer regions|Region moved|Short layout|Layout mismatch|Insufficient registration|Unsupported projected|Unverified bubble)/.test(e.message)?e.message:'Registration error'}
   finally{entry.discovery=g.discovery;if(g.context)entry.context=g.context}
  }
  if(report)report.registered=sheets.length
  if(!sheets.length)throw Error('0 of '+pages.length+' papers registered. Download diagnostics on Overview for the page breakdown.')
  for(const s of sheets)s.evidence=s.regions.short||s.regions.recovered&&!s.regions.template?'inspect':peerEvidence(s.windows,sheets.filter(t=>t!==s).slice(0,17).map(t=>t.windows))
  const verification=await confirm({template,observations,keyImage,studentReference:await renderPage(sheets[0].page),referenceSource:'collective',
   batchReview:{total:pages.length,failed:pages.length-sheets.length,sheets,renderPage}},signal)
  if(!verification?.batchConfirmed)throw Error('Confirm the key and stack first.')
  const answers=Object.fromEntries(template.items.map(t=>[t.id,t.kind==='nr'?verification.answers[t.id].trimEnd().padEnd(4):verification.answers[t.id]]))
  mcRules.attach(tagged(answers,verification.anyOrder),verification.settings)
  const approved=sheets.filter(s=>approvedPage({...s,reading:true},verification))
  for(let page=1;page<=pages.length;page++){
   const s=approved.find(t=>t.page===page)
   if(!s){results.push({page,holdReason:records.get(page)?.failure||(!sheets.some(t=>t.page===page)?'Registration failed':verification.excluded.has(page)?'Excluded during page verification':'Page needs individual verification')});continue}
   progress('Reading regions · '+page+' / '+pages.length)
   const image=await renderPage(page),g=toGrayImage(image),record={registration:s.regions.registration}
   records.set(page,record)
   if(strategy?.observe)await strategy.observe(g,s.regions)
   const {items,reading,identityReview,responseReview}=await process(image,g,s.regions,answers,writer,signal,record)
   const names=await identify(image,g,s.regions,ocr)
   results.push({page,...names,reading,identityReview,responseReview,grade:{status:'provisional',items,score:items.reduce((n,t)=>n+Number(t.points||0),0),pending:items.filter(t=>t.pending).length}})
  }

  records.profile={...model,peers:approved.slice(0,17).map(s=>s.windows.map(w=>Array.from(w)))}
  return {results,answers,maxima:l.wr.map(r=>r.length-2)}
 }finally{writer.close();await pdf.close()}
}
