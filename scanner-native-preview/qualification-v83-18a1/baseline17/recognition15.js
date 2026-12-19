// Compose the already-qualified spatial and adaptive decision functions.
// Keep the frozen scanner release, its geometry and direct MC/NR readers.
import {measure, sample} from '../../v73/src/scanner-collective.js'
import {spatialMcFeatures} from '../../v73/src/scanner-mc-dominance-shadow.js'
import {adaptiveApertureGroup,lowerTailNoise} from '../../v73/src/scanner-variance-v24.js'
import {candidateSlot} from '../../v73/src/scanner-convergence-v25.js'

// The existing .68-radius grey aperture and the existing spatial features
// describe faint pencil even when little ink crosses the binary threshold.
function grey(g,p,c){
 const r=.68*p.radius,x=Math.round(p.x),y=Math.round(p.y)
 let sum=0,n=0,broad=0
 for(let j=-Math.floor(r);j<=r;j++)for(let i=-Math.floor(r);i<=r;i++){
  if(i*i+j*j>r*r)continue
  const ink=1-g.values[(y+j)*g.width+x+i]/255;sum+=ink;n++;if(ink>=.12)broad++
 }
 if(c)c.coverage12=broad/n
 return sum/n
}
function controls(g,groups,low){
 const bank=new Map()
 for(const group of groups)for(const c of group){
  if(!Number.isFinite(c.score)||c.p.unreadable)continue
  c.mean=grey(g,c.p,c)
  c.spatial=spatialMcFeatures(g,{quality:{usable:true,background:255,contrast:255},evidence:{source:c.p,sourceRadius:c.p.radius}})
  if(!c.spatial||c.p.projected||c.score>low||c.mean>.25||c.spatial.mean>.25)continue
  if(!bank.has(c.symbol))bank.set(c.symbol,[])
  bank.get(c.symbol).push(c)
 }
 for(const group of groups)for(const c of group){
  if(!c.spatial)continue
  const peers=(bank.get(c.symbol)||[]).filter(q=>!group.includes(q)).sort((a,b)=>a.mean-b.mean)
  // A near-white control can bound the printed ink even on one-panel
  // sheets. Use a wider uncertainty envelope for a single witness.
  const single=peers.length===1&&peers[0].mean<=.08&&peers[0].spatial.mean<=.08&&peers[0].score<=.12
  if(peers.length<2&&!single){
   // Raw grey is an upper bound on excess dark ink for an empty-looking
   // rival. No mark can qualify on this fallback.
   if(c.mean<=.12&&c.spatial.mean<=.12&&c.score<=.12){
    c.x=c.mean;c.local=c.spatial.mean;c.binary=c.score
    c.delta={signal:c.x,spread:Math.abs(c.local-c.x)}
   }
   continue
  }
  const a=peers[0],b=peers[1]||a
  c.witness=true
  const floor=k=>(a[k]+b[k])/2
  c.x=c.mean-floor('mean')
  c.local=c.spatial.mean-(a.spatial.mean+b.spatial.mean)/2
  c.binary=c.score-floor('score')
  c.delta={signal:c.x,spread:Math.abs(c.local-c.x)+Math.abs(a.mean-b.mean)+(single ? .08 : 0)}
 }
 const values=groups.flat().map(c=>c.x).filter(Number.isFinite)
 // A perfectly clean raster can have a degenerate zero lower tail.
 // Retain the qualified estimator's .012 minimum only with real controls.
 return lowerTailNoise(values)??(values.filter(x=>Math.abs(x)<=.012).length>=12?.012:null)
}
function refine(group,initial,noise){
 // Preserve the qualified direct marks and genuine binary multiple marks.
 if(initial.reason==='multiple'||initial.reason==='missing')return initial
 const decisive=!!initial.value?.trim()
 const blank=initial.value===' '
 const base={...initial}
 const hold=veto=>({...base,value:undefined,reason:'uncertain',veto})
 if(group.some(c=>!c.spatial||c.p.unreadable))return decisive?initial:hold('unverified sample')
 // A missing cohort must not quietly turn an ink-bearing blank into a zero.
 if(!Number.isFinite(noise)||group.some(c=>!c.delta)){
  if(decisive)return initial
  return blank&&group.every(c=>c.delta?Math.max(c.x,c.local)<.12:c.mean<=.12)?initial:hold('insufficient grey controls')
 }
 // A tightly separated, uniform pale fill can use the existing slot
 // classifier only when it has independent empty controls, low noise
 // and two consistent grey apertures. Do not relax the ordinary floor.
 const pale=group.filter(c=>c.witness&&!c.p.projected&&c.x>=.15&&c.local>=.15&&
  Math.abs(c.x-c.local)<=.02&&c.delta.spread<=.04&&noise<=.02&&
  c.coverage12>=.75&&Math.min(c.x,c.local)<.18&&c.spatial.spread<=.23&&c.score===Math.max(...group.map(v=>v.score))&&
  group.every(v=>v===c||v.x<.04&&v.local<.04&&v.binary<.08&&v.score<.28))
 const floor=pale.length===1 ? .15 : .18
 const a=floor===.18?adaptiveApertureGroup(group,noise,.18):
  candidateSlot(group.map(c=>({symbol:c.symbol,signal:c.x,state:c.x>=floor?'filled':'unfilled'})))
 const b=candidateSlot(group.map(c=>({symbol:c.symbol,signal:c.local,state:c.local>=floor?'filled':c.local<.12?'unfilled':'uncertain'})))
 base.spatial={noise,binary:group.map(c=>c.binary),gray:group.map(c=>c.x),localGray:group.map(c=>c.local),adaptive:a.symbol??a.status,local:b.symbol??b.status}
 if(decisive){
  // A qualified direct mark retains its identity. A competing grey mark
  // requires review, even if the rival never crossed the binary cutoff.
  if(group.some(c=>c.symbol!==initial.value&&c.x>=.18&&c.local>=.18))
   return hold('competing grey mark')
  return initial
 }
 if(blank&&a.status==='blank'&&b.status==='blank')return base
 const top=group.find(c=>c.symbol===a.symbol)
 if(a.status!=='single'||b.status!=='single'||!top||a.symbol!==b.symbol||
    !top.witness||top.x<Math.max(floor,5*noise)||(floor===.18&&top.spatial.coverage20<.60)||
    top.score<Math.max(...group.map(c=>c.score))||
    group.some(c=>c!==top&&(c.binary>=.12||c.score>=.55)))return hold('grey separation, coverage or agreement not qualified')
 return {...base,reason:undefined,value:top.symbol,method:'adaptive-spatial',recovered:true}
}
function marked(row){
 const scores=row.map(c=>c.score)
 if(scores.some(s=>!Number.isFinite(s)))return {reason:'missing',scores,printed:true}
 const hits=scores.flatMap((s,i)=>s>=.56?[i]:[])
 const reason=hits.length>1?'multiple':scores.some(s=>s>.28&&s<.56)?'uncertain':undefined
 return {scores,printed:true,...(reason?{reason}:{value:hits.length?row[hits[0]].symbol:' ',method:'printed'})}
}
export function readResponses(g,l,{student=true,legacyPrinted=false}={}){
 const methods=l.methods||l.mc.map(()=>'empty')
 const base=measure(g,{mc:l.mc.filter((_,i)=>methods[i]==='empty'),nr:legacyPrinted?[]:l.nr},{student})
 let j=0
 const rows=l.mc.filter((_,i)=>methods[i]==='printed').map(r=>r.map((p,i)=>({p,symbol:'ABCDE'[i],score:sample(g,p,'nr')})))
 const mcNoise=student?controls(g,rows,.28):null
 let k=0
 const mc=l.mc.map((_,i)=>{
  if(methods[i]==='empty')return base.mc[j++]
  const row=rows[k++],q=marked(row)
  return student?refine(row,q,mcNoise):q
 })
 if(!student)return {mc,nr:base.nr}
 const grids=l.nr.map((cells,i)=>[0,1,2,3].map(j=>{
  const col=Array.from({length:10},(_,d)=>cells[2+4*d+j])
  if(j===1||j===2)col.push(cells[j-1])
  return col.map((p,d)=>({p,symbol:d===10?'.':String(d),score:legacyPrinted?sample(g,p,'nr'):base.nr[i].slots[j].fractions[d]}))
 }))
 const noise=controls(g,grids.flat(),legacyPrinted ? .28 : .43)
 const nr=grids.map((cols,i)=>{
  const slots=cols.map((col,j)=>{
   if(!legacyPrinted){
    const slot=base.nr[i].slots[j]
    const weak=col.filter(c=>c.p.unreadable)
    if(weak.length&&weak.every(c=>c.p.supportedSite)&&col.every(c=>c.p.supportedSite||Number.isFinite(c.score))){
     const hits=col.filter(c=>c.score>=.80)
     if(hits.length===1&&!hits[0].p.projected&&col.every(c=>c===hits[0]||
       (c.p.supportedSite?grey(g,c.p)<=.12:c.score<=.20&&c.mean<=.23)))
      return {...slot,reason:undefined,value:hits[0].symbol,method:'registered-outline'}
    }
    return refine(col,slot,noise)
   }
   const q=marked(col),r=refine(col,q,noise)
   return {...r,fractions:r.scores}
  })
  const value=slots.map(s=>s.value??'?').join('')
  const reason=slots.find(s=>s.reason)?.reason
  const format=legacyPrinted?/^ *[0-9]+(?:\.[0-9]+)? *$/:/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/
  const meta=legacyPrinted?{printed:true}:{}
  return reason?{reason,slots,...meta}:value!=='    '&&!format.test(value)?{reason:'format',slots,...meta}:{value,slots,...meta,recovered:slots.some(s=>['adaptive-spatial','registered-outline'].includes(s.method))}
 })
 return {mc,nr}
}
