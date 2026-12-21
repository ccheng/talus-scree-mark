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

// Key input still goes through the original normalizeAnswer/digits validation.
export function keySlots(value){
 return typeof value==='string'&&/^[0-9. ]{1,4}$/.test(value)?slots(value.padEnd(4,' ')):'????'
}
export function keyAnswer(value){
 return complete(value)?value.replaceAll('_',' ').trimEnd():''
}
export function trailingBlanks(value){
 const last=[...value].findLastIndex(x=>x!=='?')
 return last<0?value:value.slice(0,last+1)+value.slice(last+1).replaceAll('?','_')
}
export function insertSlots(value,k,text){
 const chars=[...slots(value)]
 if(!/^[0-9._?]{1,4}$/.test(text)||k<0||k+text.length>4)return null
 for(const [n,x] of [...text].entries()){
  if(x==='.'&&(k+n===0||k+n===3))return null
  chars[k+n]=x
 }
 return {value:chars.join(''),focus:Math.min(3,k+text.length)}
}
// The same accessible four-slot control is mounted in review and key preparation.
export function mountSlots(root,{label,initial,onEdit=()=>{},onInvalid=()=>{},key=false}){
 let value=slots(initial),active=0
 const doc=root.ownerDocument
 const group=doc.createElement('div');group.className='nrSlots84';group.setAttribute('role','group');group.setAttribute('aria-label',label+' slots')
 const controls=doc.createElement('div');controls.className='nrActions84'
 const fields=[0,1,2,3].map(k=>{
  const input=doc.createElement('input')
  input.className='nrSlot84';input.type='text';input.inputMode=k===1||k===2?'decimal':'numeric'
  input.autocomplete='off';input.spellcheck=false;input.placeholder='?';input.setAttribute('aria-label',label+' slot '+(k+1))
  group.append(input);return input
 })
 function paint(){fields.forEach((f,k)=>{f.value=value[k]==='?'?'':value[k]})}
 function focus(k){active=k;fields[k].focus();fields[k].select()}
 function set(next,k){
  value=slots(next);paint();onEdit(value)
  if(k!==undefined)focus(k)
 }
 function insert(k,text){
  const result=insertSlots(value,k,text)
  if(!result){paint();onInvalid('Enter digits or a decimal in a middle slot.');return}
  set(result.value,result.focus)
 }
 function clear(k){const word=[...value];word[k]='?';set(word.join(''),k)}
 fields.forEach((f,k)=>{
  f.onfocus=()=>{active=k;f.select()}
  f.onclick=()=>{active=k;f.select()}
  // On touch keyboards the caret may move after focus; a typed character
  // must replace this slot, never overwrite its neighbour.
  f.onbeforeinput=e=>{if(e.inputType==='insertText'&&typeof e.data==='string'&&e.data.length===1&&e.cancelable){e.preventDefault();insert(k,e.data.replaceAll(' ','_'))}}
  f.oninput=()=>{const text=f.value.replaceAll(' ','_');if(!text)clear(k);else insert(k,text)}
  f.onpaste=e=>{e.preventDefault();insert(k,e.clipboardData.getData('text').replaceAll(' ','_'))}
  f.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();focus(Math.max(0,Math.min(3,k+(e.key==='ArrowLeft'?-1:1))))}
   else if(e.key==='Backspace'){e.preventDefault();clear(value[k]==='?'?Math.max(0,k-1):k)}
   else if(e.key==='Delete'){e.preventDefault();clear(k)}
   else if(e.key===' '){e.preventDefault();insert(k,'_')}
  }
 })
 function action(text,fn){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;controls.append(b)}
 action('Blank slot',()=>insert(active,'_'));action('Decimal',()=>insert(active,'.'));action('Clear slot',()=>clear(active))
 if(key)action('Blank remaining',()=>set(trailingBlanks(value)))
 root.replaceChildren(group,controls);paint()
 return {get value(){return value},set,focus(k=Math.max(0,value.indexOf('?'))){focus(k)}}
}
