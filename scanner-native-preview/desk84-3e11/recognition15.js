// Compose the already-qualified spatial and adaptive decision functions.
// Keep the frozen scanner release, its geometry and direct MC/NR readers.
import {measure, sample, choose} from '../v73/src/scanner-collective.js'
import {spatialMcFeatures} from '../v73/src/scanner-mc-dominance-shadow.js'
import {withOMRState,resolved} from './omr-state.js'
import {lowerTailNoise} from '../v73/src/scanner-variance-v24.js'

// The existing .68-radius grey aperture and the existing spatial features
// describe faint pencil even when little ink crosses the binary threshold.
// Preserve the existing binary aperture without requiring a visible ring
// after qualified template registration. Legacy discovery still uses sample().
function binary(g,p,kind){
 if(!p.registered)return sample(g,p,kind)
 const r=p.radius,x=Math.round(p.x),y=Math.round(p.y)
 if(p.unreadable||x<r||y<r||x+r>=g.width||y+r>=g.height)return null
 const size=r*(kind==='nr'?.76:.62)
 let n=0,dark=0
 for(let j=-Math.floor(size);j<=size;j++)for(let i=-Math.floor(size);i<=size;i++)if(i*i+j*j<=size*size){
  n++;if(g.values[(y+j)*g.width+x+i]<145)dark++
 }
 return dark/n
}
function grey(g,p,c){
 const r=.68*p.radius,x=Math.round(p.x),y=Math.round(p.y)
 let sum=0,n=0,broad=0,sx=0,sy=0,sxx=0,syy=0,sxy=0,edge=0,links=0
 for(let j=-Math.floor(r);j<=r;j++)for(let i=-Math.floor(r);i<=r;i++){
  if(i*i+j*j>r*r)continue
  const ink=1-g.values[(y+j)*g.width+x+i]/255;sum+=ink;n++;if(ink>=.12)broad++
  for(const [di,dj] of [[1,0],[0,1]])if((i+di)**2+(j+dj)**2<=r*r){
   edge+=Math.abs(ink-(1-g.values[(y+j+dj)*g.width+x+i+di]/255));links++
  }
  sx+=ink*i;sy+=ink*j;sxx+=ink*i*i;syy+=ink*j*j;sxy+=ink*i*j
 }
 if(c){
  c.coverage12=broad/n;c.edge=edge/links
  const a=sum?sxx/sum-(sx/sum)**2:0,b=sum?syy/sum-(sy/sum)**2:0,h=sum?sxy/sum-sx*sy/sum**2:0
  c.minorSpread=(a+b-Math.hypot(a-b,2*h))/(2*r*r)
 }
 return sum/n
}
function controls(g,groups,low){
 const bank=new Map()
 for(const group of groups)for(const c of group){
  if(!Number.isFinite(c.score)||c.p.unreadable)continue
  c.mean=grey(g,c.p,c)
  c.spatial=spatialMcFeatures(g,{quality:{usable:true,background:255,contrast:255},evidence:{source:c.p,sourceRadius:c.p.radius}})
  if(!c.spatial||c.p.projected&&!c.p.registered||c.score>low||c.mean>.25||c.spatial.mean>.25)continue
  if(!bank.has(c.symbol))bank.set(c.symbol,[])
  bank.get(c.symbol).push(c)
 }
 for(const group of groups)for(const c of group){
  if(!c.spatial)continue
  const peers=(bank.get(c.symbol)||[]).filter(q=>!group.includes(q)).sort((a,b)=>a.mean-b.mean)
  // A near-white control can bound the printed ink even on one-panel
  // sheets. Use a wider uncertainty envelope for a single witness.
  const single=peers.length===1&&peers[0].mean<=.25&&peers[0].spatial.mean<=.25&&peers[0].score<=low
  if(peers.length<2&&!single){
   // Raw grey is an upper bound on excess dark ink for an empty-looking
   // rival. No mark can qualify on this fallback.
   if(c.mean<=.12&&c.spatial.mean<=.12&&c.score<=.12){
    c.x=c.mean;c.local=c.spatial.mean;c.binary=c.score
    c.delta={signal:c.x,spread:Math.abs(c.local-c.x)}
   }
   if(!c.delta&&c.score<=low){
    const controls=[...bank.values()].flat().filter(q=>q!==c&&!group.includes(q)&&q.mean>=.08)
    if(controls.length>=3&&c.mean<=Math.max(...controls.map(q=>q.mean))&&
      c.minorSpread<=Math.max(...controls.map(q=>q.minorSpread))&&
      c.spatial.spread>=Math.min(...controls.map(q=>q.spatial.spread)))c.blankLike=true
   }
   continue
  }
  const a=peers[0],b=peers[1]||a
  c.witness=true;c.controlCount=peers.length;c.edgeDelta=c.edge-(a.edge+b.edge)/2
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
// One decision policy for empty MC, printed MC and NR. Evidence is retained
// independently of grade or key. The two apertures are correlated measurements.
export const policy=Object.freeze({light:.08,ordinary:.15,ratio:10})
export function qualify(group,initial,noise,limits=policy){
 return withOMRState(qualifyGroup(group,initial,noise,limits))
}
function qualifyGroup(group,initial,noise,limits){
 const evidence=group.map(c=>{
  const darkness=Math.min(c.x,c.local),observed=Math.max(c.x,c.local)
  const rival=Math.max(0,...group.filter(v=>v!==c).map(v=>Number.isFinite(v.x)&&Number.isFinite(v.local)?Math.max(v.x,v.local):v.mean??1))
  const dominance=darkness/Math.max(.001,rival)
  const regime=darkness>=limits.ordinary?'ordinary':darkness>=limits.light?'light':'insufficient'
  const required=regime==='light'?1+(limits.ratio-1)*(limits.ordinary-darkness)/(limits.ordinary-limits.light):null
  const failures=[]
  if(c.p.unreadable||!Number.isFinite(c.score)||!c.spatial)failures.push('Invalid sampling geometry')
  if(!c.witness)failures.push('No same-symbol background controls')
  if(!Number.isFinite(noise))failures.push('Noise estimate unavailable')
  if(!Number.isFinite(darkness)||darkness<limits.light)failures.push('Darkness below light boundary')
  if(Number.isFinite(noise)&&darkness<3*noise)failures.push('Signal below 3 × noise')
  if(regime==='light'&&c.controlCount===1)failures.push('Light mark lacks second background control')
  if(regime==='light'&&dominance<required)failures.push('Light-mark dominance below boundary')
  // A narrow dark stroke/printed fragment is not broad mark evidence.
  // Relative spread detects concentrated ink without a 60% coverage gate.
  const roughness=c.edgeDelta/Math.max(.001,darkness)
  const patchy=c.spatial&&(roughness>.50||roughness>.25&&c.minorSpread<.10||c.spatial.spread>Math.max(.12,1.5*darkness)&&c.minorSpread<.04)
  if(patchy){
  const causes=[]
  if(roughness>.50)causes.push('edge/ink > 0.50')
  if(roughness>.25&&c.minorSpread<.10)causes.push('edge/ink > 0.25 and minor spread < 10%')
  if(c.spatial.spread>Math.max(.12,1.5*darkness)&&c.minorSpread<.04)causes.push('aperture spread > max(12%, 1.5 × darkness) and minor spread < 4%')
  failures.push('Concentrated ink: possible stray or erasure ('+causes.join('; ')+')')
 }
  return {symbol:c.symbol,darkness,observed,rawGray:c.mean,binary:c.score,binaryExcess:c.binary,
   primary:c.x,secondary:c.local,dominance,required,regime,failures,patchy,
   coverage:c.coverage12,blankLike:!!c.blankLike,roughness,minorSpread:c.minorSpread,spread:c.spatial?.spread,controls:c.controlCount||0}
 })
 const base={...initial,qualification:evidence,spatial:{noise,binary:group.map(c=>c.binary),gray:group.map(c=>c.x),localGray:group.map(c=>c.local)}}
 const finish=(value,reason,veto,marks)=>({...base,value,reason,veto,marks,method:value===initial.value&&!reason?(initial.method||'direct'):'adaptive-spatial',recovered:!reason&&value!==initial.value})
 const hold=veto=>finish(undefined,'uncertain',veto,undefined)
 if(evidence.some(e=>e.failures.includes('Invalid sampling geometry')))return {...hold('unverified sample'),reason:'missing'}
 const hits=evidence.filter(e=>!e.failures.length)
 // All convincing marks survive. A lesser light mark cannot be dismissed
 // just because a different choice is much darker.
 // Candidate qualification and group ambiguity are distinct. Preserve every
 // qualified mark; a blank may tolerate calibrated, concentrated residual ink.
 const n=Math.max(.012,noise??.012),blankBoundary=2*n
 const unresolved=evidence.filter(e=>{
  if(hits.includes(e))return false
  if(!Number.isFinite(e.observed)){
   if(e.rawGray>=limits.light&&!e.blankLike)e.groupReview='Uncalibrated raw ink reaches light boundary'
   return !!e.groupReview
  }
  const residual=!hits.length&&e.controls>0&&Number.isFinite(noise)&&e.patchy&&
   e.observed<3*n&&e.binaryExcess<n
  if(residual){e.groupDisposition='Low calibrated, concentrated residual ink';return false}
  if(e.observed>=(hits.length?limits.light:blankBoundary))
   e.groupReview=hits.length?'Observed darkness reaches light-mark boundary':'Observed darkness reaches blank-review boundary '+(100*blankBoundary).toFixed(1)+'%'
  return !!e.groupReview
 })
 if(hits.length){
  if(unresolved.length)return hold('Competing or ambiguous ink · '+unresolved.map(e=>e.symbol+': '+[e.groupReview,...e.failures].filter(Boolean).join(', ')).join(' / '))
  if(hits.length>1)return finish(undefined,'multiple','Multiple independently qualified marks',hits.map(e=>e.symbol).join(''))
  return finish(hits[0].symbol,undefined,undefined)
 }
 // On sparse or fully filled cohorts, retain only the qualified direct
 // binary reading if there is no affirmative competing evidence.
 const absent=evidence.some(e=>!e.controls)||!Number.isFinite(noise)
 if(absent&&initial.reason==='multiple'){
  const [low,high]=initial.printed?[.28,.56]:initial.fractions?[.43,.55]:[.13,.52]
  const clear=group.every(c=>c.score>=high||c.score<=low&&(Number.isFinite(c.x)?Math.max(c.x,c.local)<.045:c.mean<.08))
  return {...base,reason:'multiple',marks:clear?group.filter(c=>c.score>=high).map(c=>c.symbol).join(''):undefined}
 }
 if(absent&&initial.value?.trim()&&!evidence.some(e=>e.patchy)&&group.every(c=>c.symbol===initial.value||
   (Number.isFinite(c.x)?Math.max(c.x,c.local)<.045:c.mean<.08)))return base
 if(!unresolved.length&&initial.value===' ')return base
 return hold('No qualified mark · '+evidence.filter(e=>e.groupReview||e.observed>=.045||e.rawGray>=.08).map(e=>e.symbol+': '+[e.groupReview,...e.failures].filter(Boolean).join(', ')).join(' / '))
}
function marked(row){
 const scores=row.map(c=>c.score)
 if(scores.some(s=>!Number.isFinite(s)))return {reason:'missing',scores,printed:true}
 const hits=scores.flatMap((s,i)=>s>=.56?[i]:[])
 const reason=hits.length>1?'multiple':scores.some(s=>s>.28&&s<.56)?'uncertain':undefined
 return {scores,printed:true,...(reason?{reason}:{value:hits.length?row[hits[0]].symbol:' ',method:'printed'})}
}
export function readResponses(g,l,{student=true,legacyPrinted=false,limits=policy}={}){
 const methods=l.methods||l.mc.map(()=>'empty')
 if(!student){
  const base=measure(g,{mc:l.mc.filter((_,i)=>methods[i]==='empty'),nr:l.nr},{student:false})
  let j=0
  return {mc:l.mc.map((r,i)=>methods[i]==='empty'?base.mc[j++]:marked(r.map((p,k)=>({p,symbol:'ABCDE'[k],score:sample(g,p,'nr')})))),nr:base.nr}
 }
 const rows=l.mc.map((r,i)=>r.map((p,j)=>({p,symbol:'ABCDE'[j],score:binary(g,p,methods[i]==='printed'?'nr':'mc')})))
 const cohorts=['empty','printed'].map(m=>rows.filter((_,i)=>methods[i]===m))
 const noise=cohorts.map((r,i)=>controls(g,r,i?.28:.13))
 const mc=rows.map((row,i)=>{
  const scores=row.map(c=>c.score),printed=methods[i]==='printed'
  const q=printed?marked(row):{...choose(scores,'mc'),scores}
  return qualify(row,q,noise[Number(printed)],limits)
 })
 const grids=l.nr.map(cells=>[0,1,2,3].map(j=>{
  const col=Array.from({length:10},(_,d)=>cells[2+4*d+j])
  if(j===1||j===2)col.push(cells[j-1])
  return col.map((p,d)=>({p,symbol:d===10?'.':String(d),score:binary(g,p,'nr')}))
 }))
 const nrNoise=controls(g,grids.flat(),legacyPrinted?.28:.43)
 const nr=grids.map(cols=>{
  const slots=cols.map(col=>{
   const fractions=col.map(c=>c.score)
   const q=legacyPrinted?marked(col):choose(fractions,'nr')
   return qualify(col,{...q,fractions},nrNoise,limits)
  })
  const value=slots.map(s=>s.value??'?').join(''),reason=slots.find(s=>!resolved(s.state))?.reason
  const format=legacyPrinted?/^ *[0-9]+(?:\.[0-9]+)? *$/:/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/
  const meta=legacyPrinted?{printed:true}:{}
  return reason?{reason,slots,...meta}:value!=='    '&&!format.test(value)?{reason:'format',slots,...meta}:{value,slots,...meta,recovered:slots.some(s=>s.recovered)}
 })
 return {mc,nr}
}

// Alphabetic name groups use the frozen printed-symbol apertures and decision
// policy in an independent cohort. No MC/NR call sites or thresholds change.
export function readPrintedGroups(g,groups){
 const rows=groups.map(row=>row.map(({p,symbol})=>({p,symbol,score:binary(g,p,'nr')})))
 const noise=controls(g,rows,.28)
 return rows.map(row=>qualify(row,marked(row),noise))
}
