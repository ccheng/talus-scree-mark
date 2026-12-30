// Only pass the selected, allowlisted row report. Keep manual selection
// available inside the active dialog when the clipboard is unavailable.
export async function shareRow(report,mode,output,env=window){
 output.replaceChildren()
 const status=env.document.createElement('span')
 status.setAttribute('role','status')
 output.append(status)
 if(!report){status.textContent='Reread this name to refresh the report.';return}
 const text=JSON.stringify(report,null,2)
 if(mode==='copy'){
  try{await env.navigator.clipboard.writeText(text);status.textContent='Diagnostic copied.';return}catch{}
 }else{
  try{
   const link=env.document.createElement('a')
   const url=env.URL.createObjectURL(new Blob([text],{type:'application/json'}))
   link.href=url
   link.download='name-blank-row-v84-3e-19.json'
   link.hidden=true
   output.append(link)
   try{link.click()}finally{link.remove();env.setTimeout(()=>env.URL.revokeObjectURL(url),30000)}
   status.textContent='If the download didn’t start, use Copy diagnostic.'
   return
  }catch{}
 }
 status.textContent='Select and copy the diagnostic below.'
 const area=env.document.createElement('textarea')
 area.readOnly=true
 area.rows=5
 area.setAttribute('aria-label','Selected row diagnostic')
 area.value=text
 output.append(area)
 area.focus()
 area.select()
}
