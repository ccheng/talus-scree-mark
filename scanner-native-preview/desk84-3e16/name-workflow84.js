// Name-only orchestration; no grading or identity adjudication.
import {sourceRef} from './reprocess83.js'
import {nameReadFrom} from './name84.js'
import {applyProvisionalName,validNameSuggestion} from './name-fusion84.js'

export const pairingPending=doc=>!!(doc.mapping&&!doc.paired&&!doc.next)
export function hasRegisteredName(doc){
 const profile=doc.profiles?.[0]
 return !!(doc.sample||(!pairingPending(doc)&&[78,80,81].includes(profile?.revision)&&profile.blocks?.some(b=>b.kind==='name')))
}
export function nameTargets(doc,indices=null,{manual=false,individual=false}={}){
 if(pairingPending(doc)&&manual&&!individual){
  const count=doc.mapping.flat().length,chosen=indices===null?Array.from({length:count},(_,i)=>i):[...new Set(indices)]
  return chosen.filter(i=>Number.isInteger(i)&&i>=0&&i<count).map(i=>({i,ref:[(doc.offset||0)+1,i+1],pairing:true}))
 }
 const chosen=indices===null?doc.rows.flatMap((r,i)=>r.check?[i]:[]):[...new Set(indices)]
 return chosen.filter(i=>doc.rows[i]).map(i=>({i,row:doc.rows[i],explicit:indices!==null}))
}
// Explicit opt-in to read confirmed rows; the default retains the unchecked-only policy.
export function bulkNameTargets(doc,scope='unchecked'){
 if(scope==='unchecked')return nameTargets(doc)
 if(scope==='all')return nameTargets(doc,doc.rows.map((_,i)=>i))
 throw Error('Unknown name reading scope.')
}
// Reset active identity state only; archived evidence is never a current suggestion.
export function resetNameIdentities(doc,date=Date.now()){
 if(!hasRegisteredName(doc)||!doc.rows.length)throw Error('No compatible registered name region.')
 const keys=['name','check','identityStatus','nameRead','nameResetHistory84']
 const snapshots=doc.rows.map(row=>({row,fields:Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]))}))
 const log=doc.log,logLength=log.length
 for(const [i,{row,fields}] of snapshots.entries()){
  row.nameResetHistory84=[...(fields.nameResetHistory84||[]),{date,name:fields.name,check:fields.check,identityStatus:fields.identityStatus,nameRead:fields.nameRead}]
  row.name='Paper '+(i+1);row.check=true;row.identityStatus='unresolved';delete row.nameRead
 }
 log.push({date,text:'Reset and reread all '+snapshots.length+' names · prior identity evidence archived; marks and paper associations retained'})
 // Restore exact field presence on failed reset persistence.
 return ()=>{for(const {row,fields} of snapshots){for(const k of keys)delete row[k];Object.assign(row,fields)}log.length=logLength}
}
// Compare fresh combined evidence with the confirmed name; never adjudicate or rank identities.
export function confirmedNameComparisons(doc,completed){
 const normalize=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase().replace(/[\s.'’,-]/g,'')
 return completed.flatMap(i=>{
  const row=doc.rows[i]
  if(!row||row.check)return []
  const reading=row.nameRead?.text||'',confirmed=row.name||''
  const status=!validNameSuggestion(reading)||!validNameSuggestion(confirmed)?'inconclusive':normalize(reading)===normalize(confirmed)?'match':'different'
  return [{i,confirmed,reading,status}]
 })
}
export function currentTarget(doc,target){
 return target.pairing?pairingPending(doc):doc.rows[target.i]===target.row&&(target.explicit||target.row.check)
}
export function sourceForName(doc,target){
 return target.ref||sourceRef(doc,target.row,target.i,0)
}
export async function readRegisteredName(doc,target,{readPage,register,identify,ocr,fixture}){
 if(!hasRegisteredName(doc))throw Error('No compatible registered name region.')
 const {image,blocks}=doc.sample?await fixture(target):await (async()=>{
  const image=await readPage(sourceForName(doc,target))
  return {image,blocks:await register(image,doc.profiles[0])}
 })()
 if(!blocks.some(b=>b.kind==='name'))throw Error('No registered name crop.')
 const result=await identify(image,blocks,ocr)
 if(!result.nameImage)throw Error('No registered name crop.')
 return result
}
export function saveNameEvidence(doc,target,result){
 if(!currentTarget(doc,target))return false
 // Keep prior evidence in the history; retain exact latest evidence.
 const prior=target.pairing?doc.pageReads?.[target.i]:target.row.nameRead
 const read=nameReadFrom(result,prior)
 if(doc.sample)read.sample=true
 if(target.pairing){doc.pageReads??=[];doc.pageReads[target.i]=read}
 else {target.row.nameRead=read;applyProvisionalName(target.row,read)}
 return true
}
export async function runNameTargets(doc,targets,{read,active,progress=()=>{},store=saveNameEvidence,persist=async()=>{}}){
 const completed=[],failures=[],skipped=[]
 let stopped=false
 for(let k=0;k<targets.length;k++){
  if(!active()){stopped=true;break}
  const target=targets[k]
  if(!currentTarget(doc,target)){skipped.push(target.i);continue}
  progress(k+1,targets.length,target)
  let result
  try{result=await read(target)}catch(e){
   if(!active()){stopped=true;break}
   failures.push({i:target.i,reason:e.message});continue
  }
  if(!active()){stopped=true;break}
  if(!store(doc,target,result)){skipped.push(target.i);continue}
  await persist()
  completed.push(target.i)
 }
 return {completed,failures,skipped,stopped}
}
