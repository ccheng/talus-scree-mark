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
 if(c.method==='Teacher transcription'&&Object.hasOwn(c,'originalBubble')){
  c.score=decision(q,c.edit,c.confirmedBubble).score
  return
 }
 if(c.nrEvidence&&!/^teacher /i.test(c.method||'')){
  if(c.nrEvidence==='review'||c.manualEntry)return
  const v=c.nrEvidence==='handwriting'?c.edit:c.value
  c.score=typeof v==='string'&&v.length===4&&(q.anyOrder?digits(v):/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))?Number(match(q.key,v,q.anyOrder)):null
  return
 }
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

// A single verified match suffices. An ordinary zero needs two complete readings.
export function decision(q,writing,bubbles){
 const parse=s=>s?s.replaceAll('_',' ').padEnd(4):undefined
 const hand=parse(writing),bubble=parse(bubbles)
 if(!hand&&!bubble)return {error:'Enter a reading or choose Both blank.',score:null}
 for(const word of [hand,bubble])if(word&&(!/^[0-9 ][0-9. ][0-9. ][0-9 ]$/.test(word)||word.split('.').length>2))
  return {error:'Use four slots with at most one decimal in a middle slot.',score:null}
 const correct=[hand,bubble].some(word=>word&&match(q.key,word,q.anyOrder))
 return {hand,bubble,score:correct?1:hand&&bubble?0:null}
}

// Alberta bubble panels only. No key, points, or OCR proposals enter this choice.
export function selectNR(q,unordered=false){
 const valid=v=>typeof v==='string'&&v.length===4&&
  (unordered?digits(v):/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))
 const hold=reason=>({method:'review',reason})
 const h=q.hand,writing=h?.status==='verified'&&valid(h.value)?h.value:undefined
 const slots=q.slots
 if(q.unreadable||q.reason==='missing'||slots?.some(s=>s.reason==='missing'))return hold('Unverified bubble position')
 if(slots&&slots.length!==4)return hold('Incomplete bubble panel')
 let bubble=q.value
 if(unordered&&q.reason==='format'&&slots?.every(s=>!s.reason&&/^\d$/.test(s.value)))bubble=slots.map(s=>s.value).join('')
 else if(q.reason||slots?.some(s=>s.reason)){
  if(q.reason==='uncertain'&&writing&&slots?.every(s=>!s.reason||s.reason==='uncertain'))
   return {method:'handwriting',value:writing}
  return hold(q.reason||'Uncertain bubble column')
 }
 if(bubble==='    ')return hold('Blank bubbles require confirmation')
 if(!valid(bubble)||slots&&slots.map(s=>s.value).join('')!==bubble)return hold('Invalid bubble format')
 if(writing&&writing!==bubble)return hold('Verified handwriting disagrees with bubbles')
 return {method:q.recovered?'adaptive-spatial':'bubbles',value:bubble}
}
