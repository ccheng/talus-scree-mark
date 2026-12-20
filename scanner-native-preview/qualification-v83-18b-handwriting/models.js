// Use the same pinned immutable local models and installer as the assessment desk.
// Never touch the assessment database. A missing model is a diagnostic failure,
// not evidence that the frozen recognition policy declined a response.
import {releaseId} from '../v73/precache.generated.js'
import {startGlyphResearch} from '../v73/src/scanner-glyph-ocr-client-v19.js'
export async function ensureModelRelease(signal){
 signal.throwIfAborted()
 if(document.querySelector('meta[name="scree-release"]')?.content!==releaseId)throw Error('Paired diagnostic model release mismatch')
 const registration=await navigator.serviceWorker.register('../v73/sw.js',{type:'module'})
 const worker=registration.installing||registration.waiting||registration.active
 if(!worker)throw Error('Local handwriting model installer unavailable')
 if(worker.state!=='activated')await new Promise((ok,no)=>{
  const finish=err=>{clearTimeout(timer);worker.removeEventListener('statechange',check);signal.removeEventListener('abort',abort);err?no(err):ok()}
  const check=()=>{if(worker.state==='activated')finish();else if(worker.state==='redundant')finish(Error('Local model installation failed'))}
  const abort=()=>finish(signal.reason||Error('Cancelled'))
  const timer=setTimeout(()=>finish(Error('Local model installation timed out')),180000)
  worker.addEventListener('statechange',check);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else check()
 })
 signal.throwIfAborted()
 // Real inference, not just a file-existence check. No student pixels used.
 const job=startGlyphResearch(signal)
 try {
  const pixels=new Uint8Array(38*38).fill(255)
  const reads=await job.readRaw([{pixels,width:38,height:38}])
  if(reads.length!==1)throw Error('Local handwriting model preflight failed')
 }finally{job.close()}
}
