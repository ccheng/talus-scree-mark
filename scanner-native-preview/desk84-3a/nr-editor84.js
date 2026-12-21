// Review presentation only. Scoring remains in nr-order.js.
export function slots(value){
 return typeof value==='string'&&/^[0-9. _?]{4}$/.test(value)?value.replaceAll(' ','_'):'????'
}
export function complete(value){
 return /^[0-9_][0-9._][0-9._][0-9_]$/.test(value)&&value.split('.').length<=2?value:''
}
export function readingState(c){
 const previous=c.nrReview84||{}
 const teacher=c.method==='Teacher transcription'
 // A fused effective response is NOT independent handwriting evidence.
 const hand=teacher?c.edit:c.verifiedHand??c.suggestion??c.suggestions?.[0]
 const original=Array.isArray(c.omrSlots)&&c.omrSlots.length===4?c.omrSlots.map(s=>s.state==='BLANK'?'_':s.state==='MARKED'&&/^[0-9.]$/.test(s.value)?s.value:'?').join(''):c.originalBubble??c.value
 return {
  hand:slots(previous.hand??c.draft??hand),
  bubble:slots(previous.bubble??c.bubbleDraft??c.confirmedBubble??original),
  handAccepted:previous.handAccepted??(teacher&&!!complete(slots(c.edit))),
  bubbleAccepted:previous.bubbleAccepted??(teacher&&!!complete(slots(c.confirmedBubble)))
 }
}
export function selection(state,source){
 return {hand:source==='both'||source==='hand'||state.handAccepted?complete(state.hand):'',bubble:source==='both'||source==='bubble'||state.bubbleAccepted?complete(state.bubble):''}
}
export function edited(state,source,value){
 return {...state,[source]:slots(value),[source+'Accepted']:false}
}
