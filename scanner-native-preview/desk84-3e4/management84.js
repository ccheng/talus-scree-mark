// Assessment lifecycle only: no recognition, scoring or source-file mutation.
export const versions=v=>[v,...(v.others||[])]
export const label=v=>v.version||'A'
export function deletionSummary(v){
 return {papers:v.rows.length,removedPapers:(v.bin||[]).length,keyPages:v.blankOnly?0:v.parts,
  keyedQuestions:v.blankOnly?0:v.qs.length,recordedMarks:v.rows.reduce((n,r)=>n+r.cells.filter(c=>c.score!==null&&c.score!==undefined).length,0),
  pending:v.rows.reduce((n,r)=>n+r.cells.filter(c=>c.score===null).length,0)}
}
export function deleteVersion(root,index,now=Date.now()){
 const vs=versions(root)
 if(vs.length<=1)throw Error('Keep at least one assessment version. Delete the assessment from Library instead.')
 if(!Number.isInteger(index)||index<0||index>=vs.length)throw Error('Version no longer exists.')
 const target=vs[index],survivors=vs.filter((_,i)=>i!==index),active=survivors[0]
 const pack=v=>{const {others,roster,removed,archive,...rest}=v;return {...rest,version:label(v)}}
 // Retain assessment-wide identity and file index. Source references can cross versions.
 // Do not compact the append-only array; no survivor's refs, offsets, previous or bin are changed.
 const next={...pack(active),id:root.id,title:root.title,fileCount:root.fileCount,roster:root.roster,archive:root.archive,removed:root.removed,others:survivors.slice(1).map(pack),date:now}
 next.log=[...(active.log||[]),{date:now,text:'Deleted version '+label(target)+' · '+target.rows.length+' papers'}]
 return next
}
export function scorePreference(value){return ['Raw','Fraction','Percent'].includes(value)?value:'Raw'}
export function setArchived(root,archived,now=Date.now()){return {...root,archive:!!archived,date:now}}
