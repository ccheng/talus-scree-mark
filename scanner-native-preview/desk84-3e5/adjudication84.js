// Teacher authority is separate from the frozen automatic reader and grading policy.
import {match,recheck as automaticRecheck} from './nr-order.js'
import {slots,complete,readingState} from './nr-editor84.js'
export function originalBubble(c){return c.originalBubble??c.value??''}
export function handwritingSuggestions(c){
 return [...new Set([c.verifiedHand,c.suggestion,...(c.suggestions||[])].map(slots).filter(complete))]
}
export function bubbleSuggestion(c){
 if(Array.isArray(c.omrSlots)&&c.omrSlots.length===4)return c.omrSlots.map(s=>s.state==='BLANK'?'_':s.state==='MARKED'&&/^[0-9.]$/.test(s.value)?s.value:'?').join('')
 return slots(originalBubble(c))
}
// No key enters draft selection. Disagreement is unresolved until the teacher chooses.
export function initialResponse(c){
 if(c.adjudicationDraft84!==undefined)return slots(c.adjudicationDraft84)
 if(c.adjudication84)return slots(c.adjudication84.response)
 if(c.method==='Teacher transcription'&&c.originalBubble!==undefined){
  const legacy=[...new Set([slots(c.edit),slots(c.confirmedBubble)].filter(complete))]
  return legacy.length===1?legacy[0]:'????'
 }
 const h=handwritingSuggestions(c),b=bubbleSuggestion(c)
 const options=[...new Set([...h,...(complete(b)?[b]:[])])]
 return options.length===1?options[0]:'????'
}
export function proposed(q,value){
 const response=complete(value)
 if(!response)return {score:null}
 const text=response.replaceAll('_',' ')
 return {response:text,score:Number(match(q.key,text,q.anyOrder))}
}
export function confirmResponse(c,q,value,at=Date.now()){
 if(c.held)return false
 const d=proposed(q,value)
 if(d.score===null)return false
 // Never overwrite original or legacy verified machine/source evidence.
 c.before={...c}
 c.originalBubble??=c.value??''
 c.originalBubbleUnresolved??=!!c.unresolved
 c.adjudication84={response:d.response,at}
 c.edit=d.response;c.score=d.score;c.method='Teacher transcription'
 delete c.adjudicationDraft84
 return true
}
export function response(c){
 if(c.adjudication84)return c.adjudication84.response
 if(c.method==='Teacher transcription'&&c.originalBubble!==undefined&&c.edit&&c.confirmedBubble&&c.edit!==c.confirmedBubble)return c.edit+' / '+c.confirmedBubble
 return c.edit??c.value??''
}
export function recheck(c,q){
 if(!c)return
 if(c.before)recheck(c.before,q)
 if(c.held||c.method==='Teacher override')return
 if(c.adjudication84){c.score=proposed(q,slots(c.adjudication84.response)).score;return}
 // Frozen recheck, but do not let it recurse into already-adjudicated history.
 const {before,...copy}=c
 automaticRecheck(copy,q)
 Object.assign(c,copy)
}

// Never describe a teacher's integrated decision as a verified handwriting reading.
export function legacySourceAudit(c){
 if(!c.adjudication84)return readingState(c)
 let old=c.before
 while(old?.adjudication84)old=old.before
 return old?readingState(old):{handAccepted:false,bubbleAccepted:false}
}
