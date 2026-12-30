// Name-only adapter for the qualified printed-symbol OMR policy.
import {readPrintedGroups} from './recognition15.js'
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ',symbols=('*'+alphabet)
export function nameBubbleSlots(g,rows){
 const supported=rows.map(row=>{
  if(![26,27].includes(row.length))return false
  if(row.some(p=>p.unreadable||![p.x,p.y,p.radius].every(Number.isFinite)||p.radius<2.5||
   Math.round(p.x)<p.radius||Math.round(p.y)<p.radius||Math.round(p.x)+p.radius>=g.width||Math.round(p.y)+p.radius>=g.height))return false
  if(!row.some(p=>p.projected))return true
  // A missing contour is not missing ink. Only trust projected apertures
  // from a qualified template, with distributed local observed ring support.
  const observed=row.map((p,i)=>!p.projected&&p.ringDetected?i:-1).filter(i=>i>=0)
  return row.every(p=>p.registered)&&observed.length>=.55*row.length&&
   observed[0]<row.length/3&&observed.at(-1)>=2*row.length/3
 })
 const groups=rows.flatMap((row,i)=>supported[i]?[row.map((p,j)=>({p,symbol:symbols[j+27-row.length]}))]:[])
 const readings=readPrintedGroups(g,groups)
 let j=0
 return supported.map(ok=>{
  if(!ok)return {state:'missing',reason:'Name row geometry unavailable'}
  const q=readings[j++],candidates=q.qualification.filter(e=>alphabet.includes(e.symbol)&&(!e.failures.length||e.groupReview)).map(e=>e.symbol)
  const evidence={scores:q.scores,candidates,qualification:q.qualification,veto:q.veto,reason:q.reason}
  if(q.state==='MARKED'&&alphabet.includes(q.value))return {...evidence,state:'clear',letter:q.value}
  if(q.state==='BLANK'||q.state==='MARKED'&&q.value==='*')return {...evidence,state:'blank'}
  return {...evidence,state:q.state==='UNAVAILABLE'?'missing':'ambiguous'}
 })
}
