import {closeGlyphRuntime,runtimeStats} from './glyph-runtime.js'
import {resetCnnRuntime,cnnStats} from './cnn-runtime.js'
import {ensureModelRelease} from './models.js'
import {rowsOf,summarize} from './modes.js'
const $=s=>document.getElementById(s),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const show=v=>v?.replaceAll(' ','□')??'—'
const download=(obj,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
let db,docs,ctl,rows=[];const refs=new Map()
async function init(){
 const r=indexedDB.open('scree-assessment-desk-83');r.onupgradeneeded=()=>r.transaction.abort();db=await req(r)
 docs=(await req(db.transaction('work','readonly').objectStore('work').getAll())).filter(d=>d.rows?.length||d.others?.some(v=>v.rows?.length))
 docs.forEach((d,i)=>$('pick').add(new Option(d.title||'Assessment '+(i+1),i)));$('run').disabled=!docs.length
 $('status').textContent=docs.length?'Select the saved assessment.':'No saved assessment on this origin.'
}
const labels={omr:'OMR only',hand:'Handwriting only',before:'V83.18a.2 combined',combined:'V83.18b combined'}
function update(){
 const s=summarize(rows,refs)
 $('counts').innerHTML=['all','nr'].map(k=>'<h3>'+ (k==='nr'?'Numerical responses':'All MC/NR responses (accuracy references are NR only)')+'</h3><table><tr><th>Mode</th><th>Automatic / total</th><th>Review</th><th>Held</th><th>Correct / visually verified automatic</th><th>Ambiguous automatic</th></tr>'+Object.entries(s[k]).map(([m,c])=>'<tr><th>'+labels[m]+'</th><td>'+c.automatic+' / '+c.total+'</td><td>'+c.review+'</td><td>'+c.held+'</td><td>'+c.correct+' / '+c.verifiedAutomatic+'</td><td>'+c.ambiguousAutomatic+'</td></tr>').join('')+'</table>').join('')+'<h3>Acquisition (NR)</h3><p>'+Object.entries(s.acquisition).map(([k,v])=>esc(k)+': '+esc(typeof v==='object'?JSON.stringify(v):v)).join(' · ')+'</p><h3>Combined compared with OMR-only</h3><p>'+Object.entries(s.changes).map(([k,v])=>esc(k)+': '+esc(typeof v==='object'?JSON.stringify(v):v)).join(' · ')+'</p><h3>Combined compared with previous combined</h3><p>'+Object.entries(s.changesFromPrior).map(([k,v])=>esc(k)+': '+esc(typeof v==='object'?JSON.stringify(v):v)).join(' · ')+'</p>'
}
function render(all=false){
 $('out').innerHTML='<div id="counts"></div><button id="summary">Save shareable counts only</button><button id="private">Save private NR ensemble audit</button><button id="toggle">'+(all?'Show changed NR only':'Show all NR responses')+'</button><p>Independently transcribe bubbles and handwriting before revealing predictions. For combined, enter the visually supported response. Use underscores for blank positions, or mark ambiguous. Accuracy is calculated only for visually verified automatic decisions.</p><div id="items"></div>'
 for(const r of rows.filter(r=>r.kind==='NR'&&(all||r.modes.omr.status!==r.modes.combined.status||r.modes.omr.value!==r.modes.combined.value||r.modes.before.status!==r.modes.combined.status||r.modes.before.value!==r.modes.combined.value))){
  const sec=document.createElement('section')
  sec.innerHTML='<b>Version '+r.version+' · Paper '+r.paper+' · Page '+r.page+' · '+esc(r.id)+'</b><p>Bubble crop</p>'+(r.visual?.crop?'<img alt="Bubble crop" src="'+esc(r.visual.crop)+'">':'No registered crop')+'<p>Handwriting boxes (registered acquisition)</p><div class="boxes">'+(r.visual?.boxes?.length?r.visual.boxes.map((x,i)=>x?'<img alt="Box '+(i+1)+'" src="'+esc(x)+'">':'Missing box').join(''):'No acquired boxes')+'</div><small>'+esc(JSON.stringify(r.acquisition))+'</small>'
  for(const k of ['omr','hand','combined']){
   const div=document.createElement('div')
   div.innerHTML='<label>'+labels[k]+' visual reference <input placeholder="e.g. 12__" maxlength="4"><button>Record</button><button>Ambiguous</button><small></small></label>'
   const [record,ambiguous]=div.querySelectorAll('button'),input=div.querySelector('input'),message=div.querySelector('small')
   const previous=refs.get(r.key)?.[k]
   if(previous!==undefined){input.value=previous===null?'':previous.replaceAll(' ','_');message.textContent=previous===null?'Ambiguous':'Recorded '+show(previous)}
   function set(v){refs.set(r.key,{...refs.get(r.key),[k]:v});message.textContent=v===null?'Ambiguous':'Recorded '+show(v);update()}
   record.onclick=()=>{const v=input.value.replaceAll('_',' ');if(!/^[0-9. ]{1,4}$/.test(v)){message.textContent='Use four slots, underscores for blanks.';return}set(v.padEnd(4))}
   ambiguous.onclick=()=>set(null);sec.append(div)
  }
  const details=document.createElement('details');details.innerHTML='<summary>Reveal machine decisions</summary>'+Object.entries(r.modes).map(([k,d])=>'<p>'+labels[k]+': '+esc(d.status)+' · '+esc(show(d.value))+' · '+esc(d.reason||d.sources?.join(' / ')||'')+'</p>').join('');sec.append(details);$('items').append(sec)
 }
 update()
 $('summary').onclick=()=>download(summarize(rows,refs),'handwriting-qualification-counts.json')
 $('private').onclick=()=>download({schema:'scree-v83-18b-ensemble-private-1',summary:summarize(rows,refs),rows:rows.filter(r=>r.kind==='NR').map(r=>({...r,reference:refs.get(r.key)||{}}))},'private-handwriting-ensemble-audit.json')
 $('toggle').onclick=()=>render(!all)
}
$('run').onclick=async()=>{
 if(ctl)return;ctl=new AbortController();$('run').disabled=true;$('cancel').disabled=false;$('out').replaceChildren();refs.clear();rows=[]
 try{
  const id=docs[Number($('pick').value)].id,tx=db.transaction(['work','files'],'readonly')
  const [doc,files]=await Promise.all([req(tx.objectStore('work').get(id)),req(tx.objectStore('files').get(id))])
  if(!files?.length)throw Error('Saved PDFs unavailable')
  $('status').textContent='Checking local handwriting models…';const route=await ensureModelRelease(ctl.signal);$('status').textContent='Local handwriting models ready ('+route+')'
  const {benchmark}=await import('./candidate/fresh83.js'),{openSource}=await import('./candidate/photo82.js')
  const open=bytes=>openSource(new Blob([bytes],{type:'application/pdf'}),ctl.signal)
  const run=await benchmark(structuredClone(doc),files,open,ctl.signal,(stage,n,total)=>$('status').textContent=stage+' '+n+' / '+total)
  ctl.signal.throwIfAborted();rows=rowsOf(run);render();$('status').textContent='Complete. No saved marking was changed. OCR worker recoveries: '+runtimeStats().fallbacks+'; CNN recoveries: '+cnnStats().fallbacks
 }catch(e){$('status').textContent=ctl.signal.aborted?'Cancelled.':'Stopped: '+e.message}
 finally{closeGlyphRuntime();resetCnnRuntime();ctl=null;$('run').disabled=false;$('cancel').disabled=true}
}
$('cancel').onclick=()=>ctl?.abort()
init().catch(()=>$('status').textContent='No existing local assessment database available.')
