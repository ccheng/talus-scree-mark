// Qualification-only transport. Both routes use the identical pinned Tiny engine.
import {releaseId} from '../v73/precache.generated.js'
let route,mainLoad,runSignal,shared,tail=Promise.resolve(),stats
export function runtimeStats(){return {...stats}}
export function closeGlyphRuntime(){shared?.close();shared=null;route=null;runSignal=null}
export function selectedRoute(){return route}
function workerJob(signal){
 const worker=new Worker(new URL('./glyph-worker.js',import.meta.url),{type:'module'})
 let pending,closed=false
 const stop=()=>{closed=true;worker.terminate();signal.removeEventListener('abort',stop);pending?.reject(Error('Glyph worker stopped'));pending=null}
 signal.addEventListener('abort',stop,{once:true})
 worker.onerror=()=>{pending?.reject(Error('Glyph worker initialization failed'));stop()}
 worker.onmessageerror=()=>stop()
 worker.onmessage=({data})=>{if(!pending)return;const p=pending;pending=null;data?.error?p.reject(Error('Glyph worker: '+data.error)):Array.isArray(data?.reads)&&data.reads.length===p.n?p.resolve(data.reads):p.reject(Error('Glyph worker returned invalid result'))}
 return {close:stop,async readRaw(crops,progress){
  const all=[]
  for(let i=0;i<crops.length;i+=12){
   signal.throwIfAborted();if(closed)throw Error('Glyph worker stopped')
   const part=crops.slice(i,i+12).map(c=>({...c,pixels:c.pixels.slice()}))
   const reads=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{stop();reject(Error('Glyph worker timed out'))},60000)
    pending={n:part.length,resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}}
    try{worker.postMessage({releaseId,crops:part},part.map(c=>c.pixels.buffer))}catch(e){pending.reject(Error('Glyph worker message failed'));pending=null;stop()}
   })
   all.push(...reads);progress?.(all.length,crops.length)
  }
  return all
 }}
}
function mainJob(signal){
 let closed=false
 return {close(){closed=true},async readRaw(crops,progress){
  signal.throwIfAborted()
  const engine=await (mainLoad??=import('./tiny-engine.js').then(async e=>{await e.loadTiny({scanner:true,releaseId,recognitionOnly:true});return e}).catch(e=>{mainLoad=null;throw e}))
  const all=[]
  for(let i=0;i<crops.length;i+=12){
   signal.throwIfAborted();if(closed)throw Error('Glyph reader stopped')
   all.push(...await engine.readTinyGlyphBatch(crops.slice(i,i+12)))
   signal.throwIfAborted();progress?.(all.length,crops.length)
   await new Promise(ok=>setTimeout(ok,0))
  }
  return all
 }}
}
// One serialized Tiny session per qualification run. A lease can close without
// terminating the shared model. A failed worker is discarded and the identical
// pinned main-thread model retries the ORIGINAL, undetached crops once.
export function startGlyphResearch(signal){
 if(!route||!runSignal)throw Error('Local OCR preflight required')
 let closed=false
 return {close(){closed=true},readRaw(crops,progress){
  const current=runSignal
  const task=tail.then(async()=>{
   signal.throwIfAborted();current.throwIfAborted()
   if(closed||current!==runSignal)throw Error('Glyph reader stopped')
   const read=async()=>{shared??=route==='worker'?workerJob(current):mainJob(current);return shared.readRaw(crops,progress)}
   try{return await read()}catch(e){
    signal.throwIfAborted();current.throwIfAborted()
    stats.failures++
    shared?.close();shared=null
    if(route!=='worker')throw e
    route='main-thread';stats.fallbacks++
    return await read()
   }
  })
  tail=task.catch(()=>{})
  return task
 }}
}
export async function prepareGlyphRuntime(signal){
 closeGlyphRuntime();runSignal=signal;stats={failures:0,fallbacks:0};tail=Promise.resolve()
 const probe=async job=>{const reads=await job.readRaw([{pixels:new Uint8Array(38*38).fill(255),width:38,height:38}]);if(reads.length!==1)throw Error('Glyph preflight result invalid')}
 let workerFailure
 try{shared=workerJob(signal);await probe(shared);route='worker'}catch(e){shared?.close();shared=null;signal.throwIfAborted();workerFailure=e.message}
 if(!route){
  try{shared=mainJob(signal);await probe(shared);route='main-thread'}catch(e){closeGlyphRuntime();signal.throwIfAborted();throw Error('Local glyph OCR unavailable ('+workerFailure+'; same-model browser fallback failed: '+(e instanceof Error?e.name:'error')+')')}
 }
 return route
}
