import {compareRuns,privateReport,verification,safeSummary} from './pair83.js'
const $=id=>document.getElementById(id), esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
let db,docs,ctl,comparison,comparisons
const reference=new Map(),word=v=>v==null?'—':v.replaceAll(' ','□')
async function init(){
 const r=indexedDB.open('scree-assessment-desk-83')
 // Abort creation of a new database. Never write to existing stores.
 r.onupgradeneeded=()=>r.transaction.abort()
 db=await req(r)
 docs=(await req(db.transaction('work','readonly').objectStore('work').getAll())).filter(d=>d.rows?.length||d.others?.some(v=>v.rows?.length))
 for(const [i,d] of docs.entries())$('pick').add(new Option(d.title||'Assessment '+(i+1),i))
 $('run').disabled=!docs.length
 $('status').textContent=docs.length?'Select the saved assessment.':'No saved assessment found on this origin.'
}
const download=(obj,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const modal=(title,html)=>{const m=$('modal');m.innerHTML='<h2>'+esc(title)+'</h2>'+html;if(!m.open)m.showModal()}
function render(all=false){
 const {counts,rows}=comparison,changed=rows.filter(r=>r.type!=='unchanged')
 $('out').innerHTML='<section><h2>Paired results</h2><label>Comparison <select id="which"><option value="0">V83.17 → V83.18a.1</option><option value="1">V83.18a.1 → final candidate</option><option value="2">V83.17 → final candidate</option></select></label><table>'+Object.entries(counts).map(([k,v])=>'<tr><th>'+esc(k)+'</th><td>'+v+'</td></tr>').join('')+'</table><h3>OMR-only comparison</h3><p>No handwriting acquisition or evidence in either run.</p><p id="verified"></p><button id="summary">Save shareable counts only</button><button id="export">Save private changed-response JSON</button><button id="all">Save private all-response JSON</button><button id="audit">Visual changed-response audit</button><button id="verifyAll">'+(all?'Show changed only':'Verify all responses')+'</button><button id="clear">Clear results</button></section><h2>Independent reading of changed responses</h2><p>Read each crop before revealing the two machine readings. Use an underscore for an empty NR position. Mark ambiguous if the paper does not establish an answer.</p><div id="changes"></div>'
 const which=$('which');which.value=String(comparisons.indexOf(comparison));which.onchange=()=>{comparison=comparisons[Number(which.value)];render(all)}
 const target=$('changes')
 for(const r of all?rows:changed){
  const sec=document.createElement('section'),a=r.now.audit||r.old.audit
  sec.innerHTML='<b>Version '+(r.now.version+1)+' · Paper '+(r.now.paper+1)+' · Page '+(r.now.page+1)+' · '+esc(r.now.question)+'</b><p>'+esc(r.type)+'</p>'+
   (a?'<img alt="Original response crop" src="'+esc(a.crop)+'">'+(a.writing?'<img alt="Handwritten response" src="'+esc(a.writing)+'">':''):'<p>Crop unavailable. Check the original paper.</p>')+
   '<p><input aria-label="Independent response" placeholder="Independent reading"><button class="verify">Record reading</button><button class="ambiguous">Ambiguous / unreadable</button></p><details><summary>Reveal machine readings</summary><table>'+[[comparison.baseline,r.old],[comparison.candidate,r.now]].map(([label,t])=>'<tr><th>'+label+'</th><td>'+esc(t.status)+' · '+esc(word(t.value))+'<br>'+esc(t.reason||'')+'</td></tr>').join('')+'</table></details><small class="result"></small>'
  const box=sec.querySelector('input'),status=sec.querySelector('.result')
  if(reference.has(r.key)){const v=reference.get(r.key);box.value=v==null?'':v.replaceAll(' ','_');status.textContent=v==null?'Marked ambiguous':'Independent reading: '+word(v)}
  sec.querySelector('.verify').onclick=()=>{let v=box.value.toUpperCase().replaceAll('_',' ');if(r.now.question.startsWith('NR')){if(!/^[0-9. ]{1,4}$/.test(v)){status.textContent='Use digits, a decimal or underscores for empty positions.';return;}v=v.padEnd(4)}else if(!v.trim()&&!r.now.question.startsWith('MC'))return;else if(r.now.question.startsWith('MC')){v=v.trim()||' ';if(!/^(?:[A-E]{1,5}| )$/.test(v)){status.textContent='Use A–E or leave blank.';return;}v=[...new Set(v)].sort().join('')}reference.set(r.key,v);status.textContent='Independent reading: '+word(v);update()}
  sec.querySelector('.ambiguous').onclick=()=>{reference.set(r.key,null);status.textContent='Marked ambiguous';update()}
  target.append(sec)
 }
 function update(){const v=verification(comparison,reference);$('verified').textContent='Independent readable references: '+v.checked+' · baseline correct '+v.beforeCorrect+'/'+v.beforeAccepted+' · candidate correct '+v.afterCorrect+'/'+v.afterAccepted+' · ambiguous '+v.unreadable}
 update()
 $('summary').onclick=()=>download({schema:'scree-omr-qualification-1',evidenceMode:'omr-only',comparisons:comparisons.map(c=>safeSummary(c,reference))},'omr-qualification-counts.json')
 $('export').onclick=()=>download(privateReport(comparison,reference),'private-paired-changes.json')
 $('all').onclick=()=>download({...privateReport(comparison,reference),rows:comparison.rows.map(r=>({...r,referenceStatus:!reference.has(r.key)?'unverified':reference.get(r.key)===null?'ambiguous':'readable',reference:reference.get(r.key)??null}))},'private-paired-all.json')
 $('verifyAll').onclick=()=>render(!all)
 $('clear').onclick=()=>{comparison=null;reference.clear();$('out').replaceChildren()}
 $('audit').onclick=async()=>{
  const {showAudit}=await import('./candidate181/audit14.js')
  const pages=changed.flatMap(r=>[[comparison.baseline,r.old],[comparison.candidate,r.now]].filter(([,t])=>t.audit).map(([version,t])=>({version,i:t.paper,p:t.page,audit:[{...t.audit,decision:t.status+' · '+word(t.value)}]})))
  showAudit(pages,modal,()=>$('modal').close())
 }
}
$('run').onclick=async()=>{
 if(ctl)return
 ctl=new AbortController();$('cancel').disabled=false;$('run').disabled=true;$('out').replaceChildren();comparison=null;reference.clear()
 try{
  const id=docs[Number($('pick').value)].id
  const tx=db.transaction(['work','files'],'readonly')
  const [doc,files]=await Promise.all([req(tx.objectStore('work').get(id)),req(tx.objectStore('files').get(id))])
  if(!doc)throw Error('Assessment no longer exists.')
  if(!files?.length)throw Error('No saved source files.')
  const {openSource}=await import('./candidate181/photo82.js')
  const open=bytes=>openSource(new Blob([bytes],{type:'application/pdf'}),ctl.signal)
  const old=await import('./baseline17/fresh83.js'),next=await import('./candidate181/fresh83.js')
  const progress=label=>(stage,n,total)=>$('status').textContent=label+' · '+stage+' '+n+' of '+total
  const before=await old.benchmark(structuredClone(doc),files,open,ctl.signal,progress('V83.17'))
  const after=await next.benchmark(structuredClone(doc),files,open,ctl.signal,progress('V83.18a.1'))
  ctl.signal.throwIfAborted();if(before.evidenceMode!=='omr-only'||after.evidenceMode!=='omr-only')throw Error('OMR-only isolation missing');const trial=await import('./candidate182/fresh83.js');const third=await trial.benchmark(structuredClone(doc),files,open,ctl.signal,progress('V83.18a.2 final candidate'));ctl.signal.throwIfAborted();comparisons=[compareRuns(before,after),compareRuns(after,third),compareRuns(before,third)];comparison=comparisons[0];render()
  $('status').textContent='Complete. No saved marking was changed.'
 }catch(e){$('status').textContent=ctl.signal.aborted?'Cancelled.':'Stopped: '+e.message}
 finally{ctl=null;$('run').disabled=false;$('cancel').disabled=true}
}
$('cancel').onclick=()=>ctl?.abort()
init().catch(()=>{$('status').textContent='No existing local Scree Mark database is available on this origin.'})
