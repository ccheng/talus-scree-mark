// Review location is scoped to each saved version. Stable row tokens survive
// sorting, removal of earlier papers, renaming, and backup/restore.
export function locateReview(version,list){
 const cursor=version.reviewCursor84
 if(!cursor||!list.length)return 0
 const exact=list.findIndex(([i,j])=>version.rows[i].reviewId84===cursor.row&&version.qs[j].id===cursor.question&&version.qs[j].part===cursor.part)
 return exact>=0?exact:Math.max(0,Math.min(cursor.index||0,list.length-1))
}
export function rememberReview(version,list,index,makeId){
 if(!list.length)return false
 const [i,j]=list[index],row=version.rows[i],q=version.qs[j]
 row.reviewId84??=makeId()
 const cursor={row:row.reviewId84,question:q.id,part:q.part,index}
 if(JSON.stringify(cursor)===JSON.stringify(version.reviewCursor84))return false
 version.reviewCursor84=cursor
 return true
}
