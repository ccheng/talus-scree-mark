// Read-only, diagnostic only: compare exact benchmark decisions, not scores alone.
// All response values, images and teacher references remain in this page's memory.
const id=(p,q)=>JSON.stringify([p.k,p.i,p.p,q])
// Compare MC as a set of marks; a clear blank has one canonical representation.
const canonical=(q,v)=>typeof v==='string'&&q.startsWith('MC')?(v.trim()?[...v.trim()].sort().join(''):' '):v
function index(run){
 const out=new Map()
 for(const p of run.pages){
  if(!Array.isArray(p.pairIds)||p.pairIds.length!==p.count)throw Error('Incomplete response inventory')
  const items=new Map((p.pairItems||[]).map(t=>[t.id,t]))
  if(items.size!==(p.pairItems||[]).length)throw Error('Duplicate response observation')
  if([...items.keys()].some(q=>!p.pairIds.includes(q)))throw Error('Unexpected response observation')
  if(p.status==='automatic'&&items.size!==p.count)throw Error('Incomplete accepted page')
  for(const q of p.pairIds){
   const k=id(p,q)
   if(out.has(k))throw Error('Duplicate response identity')
   const item=items.get(q)
   const status=p.status!=='automatic'?'held':!item||item.pending?'review':'automatic'
   if(status==='automatic'&&typeof item.value!=='string')throw Error('Missing accepted reading')
   out.set(k,{version:p.k,paper:p.i,page:p.p,question:q,status,pageStatus:p.status,
    ref:p.ref??null,value:canonical(q,item?.value??null),points:item?.points??null,
    reason:p.status!=='automatic'?p.reason:item?.reason,audit:item?.audit??null,auditError:item?.auditError??null})
  }
 }
 return out
}
export function compareRuns(before,after){
 if(before.evidenceMode!==after.evidenceMode)throw Error('Cannot compare different evidence modes')
 const a=index(before),b=index(after)
 if(a.size!==b.size||[...a.keys()].some(k=>!b.has(k)))throw Error('Response inventories differ')
 const counts={total:a.size,automaticBefore:0,automaticAfter:0,newlyAccepted:0,newlyWithheld:0,changedReading:0,changedScoreOnly:0,heldStatusChanged:0,changedWithheldProposal:0,unchanged:0}
 const rows=[]
 for(const [key,old] of a){
  const now=b.get(key)
  if(JSON.stringify(old.ref)!==JSON.stringify(now.ref)&&old.ref&&now.ref)throw Error('Source page identity differs')
  const was=old.status==='automatic',is=now.status==='automatic'
  counts.automaticBefore+=Number(was);counts.automaticAfter+=Number(is)
  const type=was&&!is?'newlyWithheld':!was&&is?'newlyAccepted':was&&is&&old.value!==now.value?'changedReading':was&&is&&old.points!==now.points?'changedScoreOnly':old.status!==now.status||old.pageStatus!==now.pageStatus?'heldStatusChanged':!was&&!is&&old.value!==now.value?'changedWithheldProposal':'unchanged'
  counts[type]++
  rows.push({key,type,old,now})
 }
 if(counts.automaticBefore-counts.newlyWithheld+counts.newlyAccepted!==counts.automaticAfter)throw Error('Unreconciled totals')
 const handwriting=Object.fromEntries([['before',before],['after',after]].map(([label,run])=>[label,run.pages.reduce((tot,p)=>{for(const [k,n] of Object.entries(p.hand||{}))tot[k]=(tot[k]||0)+n;return tot},{})]))
 const labels={baseline17:'83.17',candidate181:'83.18a.1',candidate182:'83.18a.2 final candidate'}
 return {counts,rows,handwriting,baseline:labels[before.version]||'83.17',candidate:labels[after.version]||'83.18a.1',...(before.evidenceMode?{evidenceMode:before.evidenceMode}:{})}
}
export const privateReport=(comparison,reference)=>({schema:'scree-paired-private-1',...(comparison.evidenceMode?{evidenceMode:comparison.evidenceMode}:{}),counts:comparison.counts,
 rows:comparison.rows.filter(r=>r.type!=='unchanged').map(r=>({...r,referenceStatus:!reference.has(r.key)?'unverified':reference.get(r.key)===null?'ambiguous':'readable',reference:reference.get(r.key)??null}))})
export function verification(comparison,reference){
 const c={checked:0,beforeCorrect:0,beforeAccepted:0,afterCorrect:0,afterAccepted:0,unreadable:0}
 for(const r of comparison.rows){
  if(!reference.has(r.key))continue
  const v=reference.get(r.key)
  if(v===null){c.unreadable++;continue}
  c.checked++
  for(const [label,t] of [['before',r.old],['after',r.now]])if(t.status==='automatic'){
   c[label+'Accepted']++;c[label+'Correct']+=Number(t.value===canonical(t.question,v))
  }
 }
 return c
}

// Allowlist only aggregate counts. No response identity, grade, crop, text or filenames.
export function safeSummary(comparison,reference){
 const changed={rows:comparison.rows.filter(r=>r.type!=='unchanged')}
 return {schema:'scree-paired-summary-1',baseline:comparison.baseline,candidate:comparison.candidate,
  counts:{...comparison.counts},...(comparison.evidenceMode?{evidenceMode:comparison.evidenceMode}:{handwriting:comparison.handwriting}),verification:verification(comparison,reference),
  changedResponseVerification:verification(changed,reference)}
}
