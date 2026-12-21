import {models} from './local-models.js'
import {inspectAssessment,counts} from './qualification-run.js'
import {openSource} from './photo82.js'
const $=id=>document.getElementById(id),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
let db,docs,ctl
function download(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('out').append(b)}
function render(run){
 const out=$('out'),pre=document.createElement('pre');out.replaceChildren();pre.textContent=JSON.stringify(counts(run),null,2);out.append(pre)
 button('Save counts only',()=>download(counts(run),'v83-19f-counts.json'))
 button('Save private qualification audit',()=>download(run,'private-v83-19f-audit.json'))

}
async function init(){
 const r=indexedDB.open('scree-assessment-desk-83');r.onupgradeneeded=()=>r.transaction.abort();db=await req(r)
 docs=(await req(db.transaction('work','readonly').objectStore('work').getAll())).filter(d=>d.rows?.length||d.others?.some(v=>v.rows?.length))
 docs.forEach((d,i)=>$('pick').add(new Option(d.title||'Assessment '+(i+1),i)))
 $('run').disabled=!docs.length;$('status').textContent=docs.length?'Select an assessment.':'No saved assessment on this origin.'
}
$('run').onclick=async()=>{
 if(ctl)return;ctl=new AbortController();$('run').disabled=true;$('cancel').disabled=false;$('out').replaceChildren()
 try{
  const id=docs[Number($('pick').value)].id,tx=db.transaction(['work','files'],'readonly')
  const [doc,files]=await Promise.all([req(tx.objectStore('work').get(id)),req(tx.objectStore('files').get(id))])
  if(!files?.length)throw Error('Saved source PDFs unavailable')
  $('status').textContent='Preparing pinned local V73 models…';await models();ctl.signal.throwIfAborted()
  const run=await inspectAssessment(doc,files,bytes=>openSource(new Blob([bytes],{type:'application/pdf'}),ctl.signal),ctl.signal,n=>$('status').textContent='Inspecting page '+n)
  render(run);$('status').textContent='Complete. No saved assessment changed.'
 }catch(e){$('status').textContent=ctl.signal.aborted?'Cancelled.':'Stopped: '+e.message}
 finally{ctl=null;$('run').disabled=false;$('cancel').disabled=true}
}
$('cancel').onclick=()=>ctl?.abort()
init().catch(()=>$('status').textContent='No existing local assessment database available.')
