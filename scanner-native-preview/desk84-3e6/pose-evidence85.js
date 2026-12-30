// All hypotheses are local diagnostic evidence, never returned to the reader.
import {applyAffine,fitGridAffine} from '../v73/src/scanner-grid-fit.js'
import {offsetMatrix,probeMatrix} from './registration-trace85.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const median=a=>[...a].sort((a,b)=>a-b)[a.length>>1]
const identity=[1,0,0,0,1,0,0,0,1]
const point=p=>({x:p.x,y:p.y,radius:p.radius})
function correspond(rows,points,m=identity,factor=.45,radiusFactor=.38){
 const used=new Set(),pairs=[],projected=[],stats=[]
 const r=median(rows.flat().map(p=>p.radius))
 for(const [i,row] of rows.entries()){
  let support=0
  for(const p of row){
   const q={...point(p),...applyAffine(m,p)}
   const hits=points.filter(t=>Math.abs(t.radius-p.radius)<=radiusFactor*p.radius&&dist(t,q)<factor*r).sort((a,b)=>dist(a,q)-dist(b,q))
   // A candidate is not counted twice. No speculative match to a second choice.
   const hit=hits[0],ok=!!hit&&!used.has(hit)
   if(ok){used.add(hit);support++;pairs.push({row:String(i),from:p,to:hit})}
   projected.push({...q,supported:ok})
  }
  stats.push({index:i+1,selected:row.length,support})
 }
 return {pairs,projected,stats}
}
function hypothesis(g,labels){
 const base=correspond(g.rows,g.landmarks,identity,1.32,.42)
 const groups=new Map()
 for(const [i,row] of base.stats.entries()){
  const block=labels[i]?.block
  if(!Number.isSafeInteger(block))return {status:'unavailable'}
  if(!groups.has(block))groups.set(block,{selected:0,support:0})
  const v=groups.get(block);v.selected+=row.selected;v.support+=row.support
 }
 const train=[...groups].filter(([_,v])=>v.support>=.8*v.selected).map(([k])=>k)
 const held=[...groups.keys()].filter(k=>!train.includes(k))
 const pairs=base.pairs.filter(p=>train.includes(labels[+p.row].block)&&base.stats[+p.row].support>=.55*base.stats[+p.row].selected)
 const h={status:'insufficient independent blocks',trainBlocks:train.length,heldBlocks:held.length,trainingPairs:pairs.length,heldSelected:0,heldSupported:0}
 if(train.length<2||!held.length||pairs.length<9)return h
 const r=median(g.rows.flat().map(p=>p.radius)),fit=fitGridAffine(pairs,{tolerance:.43*r})
 if(fit.status!=='fit')return {...h,status:'hypothesis fit failed'}
 const m=fit.matrix
 const bounds=Math.abs(m[0]-1)<=.025&&Math.abs(m[4]-1)<=.025&&Math.abs(m[1])<=.025&&Math.abs(m[3])<=.025&&g.rows.flat().every(p=>{const q=applyAffine(m,p);return Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))<=34})
 const evidence=correspond(g.rows,g.landmarks,m)
 const rows=evidence.stats.map((v,i)=>({...v,block:labels[i].block,held:held.includes(labels[i].block)}))
 const hold=rows.filter(v=>v.held)
 h.heldSelected=hold.reduce((n,v)=>n+v.selected,0);h.heldSupported=hold.reduce((n,v)=>n+v.support,0)
 h.status=!bounds?'hypothesis outside bounds':hold.every(v=>v.support>=.6*v.selected)?'held rows supported':'held rows contradicted'
 return {...h,rows,matrix:m,rms:fit.heldOut.rms}
}
// All reference positions (including name geometry) are in the original
// paired-reference frame. Undo the composed pose for proximity, not ownership.
function laneEvidence(witness,m,blocks){
 const det=m[0]*m[4]-m[1]*m[3]
 const ref=blocks.flatMap(b=>b.rows.flatMap((row,i)=>row.map(p=>({...p,block:b.block,kind:b.kind,row:i+1}))))
 const rows=witness.rows.map(row=>{
  const points=row.points.map(p=>{
   const x=p.x-m[2],y=p.y-m[5],original={x:(m[4]*x-m[1]*y)/det,y:(m[0]*y-m[3]*x)/det}
   const near=ref.reduce((best,q)=>!best||dist(original,q)<best.distance?{block:q.block,kind:q.kind,row:q.row,distance:dist(original,q)}:best,null)
   return {...p,original,nearest:near,match:near&&near.distance<witness.tolerance?near.kind==='name'?'name':'response':'outside'}
  })
  return {...row,points,blocks:[...new Set(points.filter(p=>p.match!=='outside').map(p=>p.nearest.block))].sort((a,b)=>a-b),
   name:points.filter(p=>p.match==='name').length,response:points.filter(p=>p.match==='response').length,outside:points.filter(p=>p.match==='outside').length}
 })
 return {...witness,rows}
}
export function poseEvidence(g,labels){
 const details=g.detailed
 if(!details?.verified)return {details:details?{verified:false}:undefined,predictions:[]}
 const predictions=[]
 function add(id,label,m,rms,gate,extraLane){
  if(!Array.isArray(m)||m.length!==9||!m.every(Number.isFinite))return
  const e=correspond(g.rows,g.landmarks,m)
  const lane=extraLane?laneEvidence(extraLane,m,g.referenceBlocks||[]):undefined
  predictions.push({id,label,matrix:m,rms,gate,lane,rows:e.stats,anchors:e.projected,reference:g.reference.flat().map(p=>({...point(p),...applyAffine(m,p)}))})
 }
 add('offset','Offset affine estimate',offsetMatrix(details.offset),details.offset.inner?.rms,details.offset.gate,details.offset.inner?.extraLane)
 add('direct','Direct affine estimate',details.direct.matrix,details.direct.rms,details.direct.gate,details.direct.extraLane)
 for(const [i,p] of (details.rotation.probes||[]).entries())add('rotation'+(i+1),'Rotation probe '+(i+1)+' ('+(p.angle*180/Math.PI).toFixed(2)+'°)',probeMatrix(p),p.offset.inner?.rms,p.gate,p.offset.inner?.extraLane)
 const h=g.pose?undefined:hypothesis(g,labels)
 if(h?.matrix)add('hypothesis','Independent block hypothesis (not accepted)',h.matrix,h.rms,h.status)
 return {details,predictions,hypothesis:h}
}
