import {inspectAssessment,counts} from './geometry.js'
import {openSource} from '../qualification-v83-18b-ensemble/candidate/photo82.js'
const $=id=>document.getElementById(id),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
let db,docs,ctl
function download(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('out').append(b)}
function render(run){
 const out=$('out'),pre=document.createElement('pre');out.replaceChildren();pre.textContent=JSON.stringify(counts(run),null,2);out.append(pre)
 button('Save counts only',()=>download(counts(run),'v83-19-rotation-counts.json'))
 button('Save private geometry audit',()=>download(run,'private-v83-19-rotation-audit.json'))
 for(const r of run.records.filter(r=>r.status!=='registered'||r.registrationResult?.method==='template rotation'||r.stageError||r.frames?.some(f=>!f.complete))){
  const s=document.createElement('section'),title=document.createElement('h3');title.textContent='Version '+r.version+' · Paper '+r.paper+' · Page '+r.page;s.append(title);out.append(s)
  const text=document.createElement('p');text.textContent=r.status+' · '+r.stage+(r.registrationResult?.method==='template rotation'?' · experimental rotation recovery':'')+(r.stop?' · '+r.stop:'');s.append(text)
  for(const f of [r,...(r.frames||[]).filter(f=>!f.complete)]){
   if(f.id){const p=document.createElement('p');p.textContent=f.id+' · '+f.direct?.detector?.reason+' · geometry history: '+f.shadow.reason;s.append(p)}
   if(f.rasterCrop){
    const img=new Image(),box=f.rasterCrop
    img.alt='Private local geometry evidence';img.src=box.png;s.append(img)
    const cv=document.createElement('canvas');cv.width=box.width;cv.height=box.height;cv.style.maxWidth='100%';cv.setAttribute('aria-label','Geometry overlay');s.append(cv)
    img.onload=()=>{
     const ctx=cv.getContext('2d');ctx.drawImage(img,0,0)
     const circles=(points,colour)=>{ctx.strokeStyle=colour;ctx.lineWidth=2;for(const q of points){ctx.beginPath();ctx.arc(q.x-box.x,q.y-box.y,q.radius,0,2*Math.PI);ctx.stroke()}}
     if(f.registration?.geometry){circles(f.registration.geometry.reference.flat(),'#b21c26');circles(f.registration.geometry.landmarks,'#086ab8')}
     if(f.grid)circles(f.grid,'#086ab8')
     ctx.strokeStyle='#157343';ctx.lineWidth=2;for(const q of f.shadow?.boxes??[])ctx.strokeRect(q.x-box.x,q.y-box.y,q.width,q.height)
    }
    const legend=document.createElement('p');legend.textContent='Overlay: red = reference; blue = detected/registered geometry; green = shadow recovered frame. Original crop above.';s.append(legend)
   }
  }
 }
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
  const run=await inspectAssessment(doc,files,bytes=>openSource(new Blob([bytes],{type:'application/pdf'}),ctl.signal),ctl.signal,n=>$('status').textContent='Inspecting page '+n)
  render(run);$('status').textContent='Complete. No saved assessment changed.'
 }catch(e){$('status').textContent=ctl.signal.aborted?'Cancelled.':'Stopped: '+e.message}
 finally{ctl=null;$('run').disabled=false;$('cancel').disabled=true}
}
$('cancel').onclick=()=>ctl?.abort()
init().catch(()=>$('status').textContent='No existing local assessment database available.')
