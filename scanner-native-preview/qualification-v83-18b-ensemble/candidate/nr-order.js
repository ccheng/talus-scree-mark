import {OMR,omrState,resolved} from './omr-state.js'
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
  const v=c.nrEvidence==='bubbles'?c.value:c.edit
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

import {fuseHandSlot} from '../../v73/src/scanner-nr-reference-audit.js'

// Only primary, ordered crops can establish box-to-column correspondence.
// Recovered sequence proposals can refer to a different set of boxes.
export function alignedHand(hand,audit,cells){
 const boxes=audit?.regions
 if(!hand||hand.sequences?.frame==='recovered'||boxes?.length!==4||cells?.length!==42)return {...hand,aligned:false}
 const pitch=(cells[5].x-cells[2].x)/3
 const aligned=pitch>0&&boxes.every(({x,y,width,height},j)=>{
  const p=cells[2+j],gap=p.y-y-height
  return width>0&&width<1.4*pitch&&height>0&&height<3*pitch&&
    Math.abs(x+width/2-p.x)<.4*pitch&&gap>.4*pitch&&gap<4*pitch&&
    Math.abs(y-boxes[0].y)<.35*pitch&&(!j||x>=boxes[j-1].x+boxes[j-1].width-2)
 })
 return {...hand,aligned}
}
function glyphEvidence(slot){
 const poses=slot?.cnn,votes=slot?.tiny
 if(poses?.length!==2||!Array.isArray(votes))return {symbol:null,conflict:false}
 // Detect accepted rival labels before testing consensus support. Abstention
 // and contradiction are not interchangeable, including a qualified blank.
 const label=poses[0]?.[0],symbol=label==='blank'?' ':label
 const cnn=poses.filter(p=>/^([0-9.]|blank)$/.test(p?.[0])&&Number.isFinite(p[1])&&p[1]>=.95&&p[1]<=1).map(p=>p[0]==='blank'?' ':p[0])
 const tiny=votes.map(t=>t?.[2]==='blank-evidence'?' ':t?.[2]==='glyph'&&/^[0-9.]$/.test(t[0])&&Number.isFinite(t[1])&&t[1]>=.80&&t[1]<=1?t[0]:null)
 if(new Set([...cnn,...tiny.filter(v=>v!==null)]).size>1)return {symbol:null,conflict:true}
 if(cnn.length!==2||cnn.some(v=>v!==symbol)||tiny.filter((v,i)=>v===symbol&&(v===' '||votes[i][1]>=.95)).length<2)return {symbol:null,conflict:false}
 return fuseHandSlot(symbol,tiny,2)
}
export const qualifiedGlyph=slot=>glyphEvidence(slot).symbol
function opposition(s,j){
 if(s.reason==='multiple'||s.veto==='competing grey mark'||/^Competing or ambiguous ink(?: ·|$)/.test(s.veto||''))return true
 // Respect the frozen group's explicit ambiguity, including rivals below legacy cutoffs.
 const symbol=j===10?'.':String(j)
 if(s.qualification?.some(e=>e.symbol!==symbol&&(e.groupReview||Array.isArray(e.failures)&&e.failures.length===0)))return true
 const rival=(xs,t)=>xs?.some((x,i)=>i!==j&&Number.isFinite(x)&&x>=t)
 return rival(s.fractions,.43)||rival(s.spatial?.gray,.12)||rival(s.spatial?.localGray,.12)||rival(s.spatial?.binary,.12)
}
// Recognition has no key input. Validate the assembled four slots before grading.
export function selectNR(q,unordered=false){
 const valid=v=>typeof v==='string'&&v.length===4&&
  (unordered?digits(v):/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))
 const sources=[],hold=reason=>({method:'review',reason,sources})
 if(q.unreadable||q.reason==='multiple')return hold(q.reason||'Unverified bubble position')
 const h=q.hand
 const word=h?.status==='verified'&&h.aligned===true&&valid(h.value)?h.value:null
 const slots=q.slots??(typeof q.value==='string'?[...q.value].map(value=>({value})):[])
 if(slots.length!==4)return hold('Incomplete bubble panel')
 if(q.reason&&!['uncertain','missing','format'].includes(q.reason))return hold(q.reason)
 // A hole between marked columns cannot be legal trailing padding.
 const states=slots.map(omrState)
 if(q.reason==='format'&&!unordered&&states.every(resolved))return hold('Invalid bubble format')
 if(q.reason&&q.reason!=='format'&&states.every(resolved))return hold(q.reason)
 if(q.value!=null&&q.value!==slots.map(s=>s.value).join(''))return hold('Inconsistent bubble slots')
 let value=''
 for(const [i,s] of slots.entries()){
  const ev=h?.aligned===true&&h.slots?.length===4?glyphEvidence(h.slots[i]):{symbol:null,conflict:false}
  const glyph=ev.symbol
  const w=word?.[i]??(glyph===' '?null:glyph)
  const stop=msg=>{sources.push('review');return hold('Slot '+(i+1)+' · '+msg)}
  if(word&&(ev.conflict||glyph!==null&&word[i]!==glyph))return stop('Conflicting handwriting evidence')
  const state=states[i]
  if(resolved(state)){
   if(typeof s.value!=='string'||s.value.length!==1||s.reason||(state===OMR.BLANK)!==(s.value===' '))return stop('Inconsistent resolved bubble state')
   if(w!=null&&s.value!==w)return stop('Handwriting contradicts bubbles')
   sources.push(w!=null?'both':'OMR');value+=s.value
  }else{
   const original=s.veto||s.reason||state
   if(![OMR.UNCERTAIN,OMR.UNAVAILABLE].includes(state)||s.veto==='unverified sample'||!['uncertain','missing'].includes(s.reason))return stop(original)
   if(h?.status==='conflict'||ev.conflict)return stop('Conflicting handwriting evidence')
   if(w==null||w===' ')return stop(original+(h?' · No qualified handwritten character':''))
   if(opposition(s,w==='.'?10:Number(w)))return stop('Competing bubble evidence')
   sources.push('OCR');value+=w
  }
 }
 if(value==='    ')return hold('Blank bubbles require confirmation')
 if(!valid(value))return hold('Invalid bubble format')
 const method=sources.includes('OCR')?(word===value?'handwriting':'fused'):q.recovered?'adaptive-spatial':'bubbles'
 return {value,method,sources}
}

// Diagnostic handwriting-only read: no bubble values or key enter this function.
// Alignment is independently established by the registered four-box geometry.
export function selectHandwritingNR(h,unordered=false){
 const review=reason=>({method:'review',reason})
 if(h?.aligned!==true)return review(h?.status==='no frame'?'No handwriting frame':'Handwriting frame not aligned')
 if(h.status==='conflict')return review('Conflicting handwriting evidence')
 const valid=v=>typeof v==='string'&&v.length===4&&
  (unordered?digits(v):/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))
 const evidence=h.slots?.length===4?h.slots.map(glyphEvidence):[]
 if(evidence.some(e=>e.conflict))return review('Conflicting handwriting evidence')
 const glyphs=evidence.map(e=>e.symbol)
 const word=h.status==='verified'&&valid(h.value)?h.value:null
 if(word&&glyphs.some((x,i)=>x!==null&&x!==word[i]))return review('Conflicting handwriting evidence')
 const value=word??(glyphs.length===4&&glyphs.every(v=>v!==null)?glyphs.join(''):null)
 if(!valid(value))return review('No qualified complete handwriting')
 return {method:'handwriting',value}
}
