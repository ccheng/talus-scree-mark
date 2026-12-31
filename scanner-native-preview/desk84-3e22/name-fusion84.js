// Name-only evidence fusion. Model scores are rankings, not calibrated probabilities.
// Bubble decisions come from the existing name sampler, never from MC/NR policy changes.
const alpha=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase()
const letter=s=>/^[A-Z]$/.test(s||'')
const sequence=s=>alpha(s).replace(/[^A-Z?]/g,'')
const clean=s=>alpha(s).replace(/[^A-Z?' -]/g,'').trim()
const usableGlyph=g=>letter(g?.letter)&&Number.isFinite(g.score)&&g.score>=.5

// Align the whole OCR sequence against physical slots, using both independent bubble evidence
// and the glyph read. Skipping a known slot is more expensive than skipping an empty slot.
// Sequence and glyph OCR are correlated; do not treat agreement as independent confirmation.
export function alignSequence(slots,writing){
 const seq=sequence(writing),n=slots.length,m=seq.length
 const a=Array.from({length:n+1},()=>Array(m+1).fill(Infinity)),back=Array.from({length:n+1},()=>Array(m+1))
 a[0][0]=0
 const put=(i,j,v,op)=>{if(v<a[i][j]-1e-9){a[i][j]=v;back[i][j]=op}}
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const s=slots[i],known=letter(s?.bubble?.letter)||usableGlyph(s?.glyph)
  if(i<n&&j<m){
   const ch=seq[j],b=s.bubble,h=s.glyph
   const cost=ch==='?'?.8:ch===b?.letter||usableGlyph(h)&&ch===h.letter?0:known?1.25:b?.state==='blank'?.85:.6
   put(i+1,j+1,a[i][j]+cost,'match')
  }
  if(i<n)put(i+1,j,a[i][j]+(known?1.8:.12),'slot')
  if(j<m)put(i,j+1,a[i][j]+1.05,'sequence')
 }
 const aligned=Array(n).fill(null),unplaced=[]
 for(let i=n,j=m;i||j;){
  const op=back[i][j]
  if(op==='match'){aligned[--i]=seq[--j]}
  else if(op==='slot')i--
  else if(op==='sequence'){unplaced.unshift({after:i,letter:seq[--j]})}
  else break
 }
 return {aligned,unplaced}
}
export function fuseName(bubbleSlots=[],writing='',glyphs=[],score=null){
 const n=Math.max(bubbleSlots.length,glyphs.length)
 if(!n)return {text:clean(writing),writing,score,slots:[],unplaced:[],kind:'sequence-only'}
 const physical=Array.from({length:n},(_,i)=>({bubble:bubbleSlots[i]||{state:'missing'},glyph:glyphs[i]||null}))
 const {aligned,unplaced}=alignSequence(physical,writing)
 const slots=physical.map(({bubble,glyph},i)=>{
  const b=letter(bubble.letter)?bubble.letter:null,h=usableGlyph(glyph)?glyph.letter:null,q=letter(aligned[i])?aligned[i]:null
  let value=' ',reason='empty'
  if(b&&h===b){value=b;reason='bubble and glyph agree'}
  else if(b&&bubble.state==='clear'){value=b;reason=h&&h!==b||q&&q!==b?'clear bubble; handwriting differs':'clear bubble'}
  else if(h&&(q===h||!b&&(bubble.state!=='blank'||glyph.score>=.8))){value=h;reason=b?'weak bubble; handwriting agrees':'glyph'}
  else if(b){value=b;reason=h&&h!==b?'weak bubble; handwriting differs':'weak bubble'}
  else if(q){value=q;reason='aligned sequence'}
  else if(bubble.state==='blank'){value=' ';reason='blank bubble; no letter evidence'}
  else if(bubble.state==='ambiguous'||aligned[i]==='?'){value='?';reason='unresolved'}
  const alternatives=[...new Set([b,h,q,...(bubble.candidates||[])].filter(letter))].filter(x=>x!==value)
  return {slot:i+1,value,reason,bubble,glyph,sequence:aligned[i],alternatives}
 })
 // Unknown interior cells remain visible; trailing empty slots do not become letters.
 const last=slots.findLastIndex(s=>s.value!==' '),first=slots.findIndex(s=>s.value!==' ')
 const text=last<0?(slots.every(s=>s.bubble.state==='blank')?'':clean(writing)):slots.slice(first,last+1).map(s=>s.value===' '&&s.bubble.state!=='blank'?'?':s.value).join('')
 return {text,writing,score,slots,unplaced,kind:'physical'}
}
// Raw OCR with symbols remains visible in diagnostics, not an actionable identity.
export function validNameSuggestion(s){return typeof s==='string'&&/^[\p{L}\p{M} .\x27’,-]+$/u.test(s.trim())&&!!provisionalName(s)}
export function provisionalName(text){
 if(/^\s*(paper|student)\s+\d+$/i.test(text||''))return ''
 const s=clean(text),count=(s.match(/[A-Z]/g)||[]).length
 return count>=2&&count>=s.replace(/[ '-]/g,'').length/2?s:''
}
export function applyProvisionalName(row,read){
 if(!row.check)return false
 const value=provisionalName(read?.text)
 if(value){row.name=value;row.identityStatus='suggested';return true}
 // An inconclusive reread may not replace an earlier useful suggestion.
 if(row.identityStatus!=='suggested')row.identityStatus=provisionalName(row.name)&&!/^\s*(paper|student)\s+\d+$/i.test(row.name)?'suggested':'unresolved'
 return false
}
export function identityLabel(row){
 return row.check?(row.identityStatus==='suggested'||row.nameRead?.text&&provisionalName(row.name)?'Suggested · not confirmed':'Name not confirmed'):'Confirmed'
}
export function nextIdentity(rows,after=-1){
 for(let k=1;k<=rows.length;k++){const i=(after+k)%rows.length;if(rows[i].check)return i}
 return -1
}
export function confirmIdentity(row,name){
 if(!String(name||'').trim())return false
 row.name=name.trim();row.check=false;row.identityStatus='teacher-confirmed';return true
}
const variants=s=>{
 const words=alpha(s).trim().split(/[\s,]+/).filter(Boolean)
 const norm=t=>t.replace(/[^A-Z0-9?]/g,'')
 return [...new Set([norm(words.join('')),norm([...words].reverse().join(''))])].filter(Boolean)
}
// Weighted Levenshtein: alternative physical evidence is cheaper than unsupported substitution.
function distance(source,target,alternative=[]){
 let prev=Array.from({length:target.length+1},(_,i)=>i)
 for(let i=0;i<source.length;i++){
  const curr=[i+1]
  for(let j=0;j<target.length;j++){
   const cost=source[i]===target[j]?0:alternative[i]?.includes(target[j])?.25:source[i]==='?'?.55:1
   curr.push(Math.min(prev[j+1]+1,curr[j]+1,prev[j]+cost))
  }
  prev=curr
 }
 return prev[target.length]/Math.max(source.length,target.length,1)
}
export function rosterScore(read,target){
 const dst=variants(target)
 if(!dst.length)return 0
 const f=read?.fusion||[],physical=f.flatMap(r=>r.slots||[]).filter(s=>s.value!==' ')
 const text=sequence(read?.text),alt=physical.map(s=>s.alternatives||[])
 const weighted=text&&physical.map(s=>s.value).join('')===text?Math.max(...dst.map(y=>1-distance(text,y,alt))):null
 const sim=s=>{if(!/[A-Za-z]/.test(s||''))return null;const v=variants(s);return v.length?Math.max(...v.flatMap(x=>dst.map(y=>1-distance(x,y)))):null}
 const fused=Math.max(weighted??0,sim(read?.text)??0)
 const independent=[sim(read?.bubbles),sim(read?.writing)].filter(x=>x!==null)
 if(!text&&!independent.length)return 0
 // The independent readings can support or reduce the fused match, not silently replace it.
 return independent.length?.75*fused+.25*independent.reduce((a,b)=>a+b,0)/independent.length:fused
}
export function rankRoster(read,roster){
 return roster.map((name,index)=>({name,index,score:rosterScore(read,name)})).sort((a,b)=>b.score-a.score||a.index-b.index)
}
// Ranking is advisory even when the qualification gates decline a preselection.
// A placeholder or unknown-only scan is not evidence for choosing a roster identity.
export function hasRosterEvidence(read){
 return [read?.text,read?.bubbles,read?.writing].some(s=>typeof s==='string'&&!/^\s*(paper|student)\s+\d+$/i.test(s)&&/[A-Z]/.test(sequence(s)))
}
export function sameRosterIdentity(a,b){
 const target=variants(b)
 return variants(a).some(v=>target.includes(v))
}
export function rosterSuggestions(rows,roster){
 const ranks=rows.map(r=>r.check?rankRoster(r.nameRead,roster):[])
 const reserved=new Set(rows.filter(r=>!r.check).flatMap(r=>roster.flatMap((n,i)=>sameRosterIdentity(n,r.name)?[i]:[])))
 const suggestions=ranks.map((rank,i)=>{
  const best=rank[0]
  if(!best||!hasRosterEvidence(rows[i].nameRead))return null
  const reasons=[]
  if(best.score<.8)reasons.push('Low similarity')
  if(best.score-(rank[1]?.score??0)<.12)reasons.push('Similar roster candidates')
  if(reserved.has(best.index))reasons.push('Already confirmed on another paper')
  if(ranks.some((other,j)=>j!==i&&best.score-(other.find(r=>r.index===best.index)?.score??0)<.12))reasons.push('Competing paper')
  return {...best,qualified:!reasons.length,reasons}
 })
 const picks=suggestions.map(s=>s?.qualified?s.index:-1)
 return {picks,ranks,suggestions}
}
