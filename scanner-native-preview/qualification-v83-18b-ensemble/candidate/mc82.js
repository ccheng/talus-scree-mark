const rules=Symbol('MC rules')
export const modes={single:'Single answer',all:'All selected',any:'Any selected'}
export function attach(answers,settings={}){
 Object.defineProperty(answers,rules,{value:settings})
 return answers
}
export const settings=(answers,id)=>answers[rules]?.[id]||{}
export function valid(value,choices){
 return typeof value==='string'&&value.length>0&&[...value].every(c=>choices.includes(c))&&new Set(value).size===value.length
}
export function validKey(key,mode,choices){
 return valid(key,choices)&&(mode==='single'?key.length===1:['all','any'].includes(mode)&&key.length>=2)
}
export function score(key,value,mode='single',choices='ABCDE'){
 if(!validKey(key,mode,choices))return null
 if(value===' '||value==='')return 0
 if(!valid(value,choices)||mode==='single'&&value.length!==1)return null
 return Number([...value].every(c=>key.includes(c))&&(mode==='any'||value.length===key.length))
}
// A second definite mark is usable only if every other option is also resolved.
export function multi(q){
 if(q?.qualification)return q.reason==='multiple'&&q.marks?.length>1?q.marks:''
 if(!q?.scores||!q.reason)return ''
 const [low,high]=q.printed?[.28,.56]:[.13,.52]
 if(q.scores.some(s=>!Number.isFinite(s)||s>low&&s<high))return ''
 const value=q.scores.map((s,i)=>s>=high?'ABCDE'[i]:'').join('')
 return value.length>1?value:''
}
export function regrade(c,q){
 if(!c)return
 if(c.before)regrade(c.before,q)
 if(c.held||c.method==='Teacher override')return
 const v=c.edit??c.value
 if(!v&&c.score===null)return
 if(c.unresolved&&!c.mcClear&&!c.edit)return
 c.score=score(q.key,v,q.mcMode,q.options)
 c.unresolved=c.score===null
}
export function selector(id,mode='single'){
 const select=document.createElement('select')
 select.setAttribute('aria-label',id+' marking rule')
 for(const [value,label] of Object.entries(modes))select.add(new Option(label,value))
 select.value=mode
 return select
}
