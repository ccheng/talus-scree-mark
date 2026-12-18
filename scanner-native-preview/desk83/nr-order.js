import * as mcRules from './mc82.js'
// Keep the scoring rule separate from the response and from the enumerable key IDs.
const rules=Symbol('anyOrder')
export const digits=s=>typeof s==='string'&&s.length<=4&&/^[0-9]{1,4} *$/.test(s)
export const any=(answers,id)=>answers[rules]?.has(id)===true
export function tagged(answers,ids){
 Object.defineProperty(answers,rules,{value:new Set(ids)})
 return answers
}
export function saved(qs){
 return mcRules.attach(tagged(Object.fromEntries(qs.map(q=>[q.id,q.key])),qs.filter(q=>q.type==='NR'&&q.anyOrder).map(q=>q.id)),Object.fromEntries(qs.filter(q=>q.type==="MC").map(q=>[q.id,q])))
}
export function match(key,value,unordered){
 if(!unordered)return key===value
 const sorted=s=>s.trimEnd().split('').sort().join('')
 return digits(key)&&digits(value)&&sorted(key)===sorted(value)
}
export function recheck(c,q){
 if(!c)return
 if(c.before)recheck(c.before,q)
 if(c.held||c.method==='Teacher override')return
 const bubble=!c.unresolved&&match(q.key,c.value,q.anyOrder)
 const writing=['Teacher transcription','teacher handwriting','handwriting'].includes(c.method)&&match(q.key,c.edit,q.anyOrder)
 if(bubble||writing){
  c.score=1
  if(c.method==='review')c.method='bubbles'
 }else if(c.score===1){
  if(!c.unresolved&&['Teacher transcription','teacher handwriting'].includes(c.method))c.score=0
  else{c.score=null;c.method='review'}
 }
}
