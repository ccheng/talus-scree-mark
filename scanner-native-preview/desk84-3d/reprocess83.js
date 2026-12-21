// Reprocessing never creates rows, changes the key, changes source bytes, or rescans removed papers.
export function plan(doc,part){
 const versions=part===undefined?[doc,...(doc.others||[])]:[doc]
 return versions.flatMap((version,k)=>Array.from({length:version.parts},(_,p)=>p)
  .filter(p=>(part===undefined||part===p)&&p<version.next&&version.profiles?.[p]&&version.qs.some(q=>q.part===p))
  .map(p=>({k,p})))
}
export function sourceRef(v,r,i,p){
 if(r.refs?.[p])return r.refs[p]
 if(v.standalone)throw Error('Missing saved source reference')
 const n=r.original??i
 const page=v.mapping?v.mapping[n]?.[p]:n+1
 if(!Number.isInteger(page)||page<1)throw Error('Missing saved page reference')
 return [(v.offset||0)+(v.mapping?1:2*p+1),page]
}
export function protectedCell(c,q){
 return !c.held&&(q.disabled||c.manualEntry||/^teacher (transcription|override|correction|handwriting)$/i.test(c.method||'')||c.draft!==undefined||c.bubbleDraft!==undefined||c.adjudicationDraft84!==undefined)
}
export function mergePage(v,r,p,result,makeCell,i=0){
 const pairs=v.qs.flatMap((q,j)=>q.part===p?[[q,j]]:[])
 const items=result.items
 if(!Array.isArray(items)||items.length!==pairs.length||new Set(items.map(c=>c.id)).size!==items.length||
 pairs.some(([q])=>!items.some(c=>c.id===q.id)))throw Error('Saved question layout differs from reread')
 const cells=pairs.map(([q,j])=>{
  const old=r.cells[j],c=items.find(c=>c.id===q.id)
  const fresh=makeCell(c,q,result)
  if(protectedCell(old,q)){
   // Preserve the full decision/undo chain. Refresh missing proof only.
   return [j,{...fresh,...old,image:old.image||fresh.image,bubbleImage:old.bubbleImage||fresh.bubbleImage}]
  }
  return [j,fresh]
 })
 for(const [j,c] of cells)r.cells[j]=c
 // A verified identity is never renamed by the reader.
 if(r.check&&result.nameImage&&(!r.nameRead||result.name||p===0)){
  const text=result.name||''
  r.nameRead={text,fused:true,image:result.nameImage,writing:result.writtenName,glyphs:result.nameGlyphs,bubbles:result.bubbleName}
  r.name=text&&!text.includes('?')?text:'Paper '+((r.original??i)+1)
 }
}
