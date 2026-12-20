// Qualification-only transport. Both routes use the identical pinned Tiny engine.
import {releaseId} from '../v73/precache.generated.js'
let route,mainLoad
export function selectedRoute(){return route}
function workerJob(signal){
 const worker=new Worker(new URL('./glyph-worker.js',import.meta.url),{type:'module'})
 let pending,closed=false
 const stop=()=>{closed=true;worker.terminate();signal.removeEventListener('abort',stop);pending?.reject(Error('Glyph worker stopped'));pending=null}
 signal.addEventListener('abort',stop,{once:true})
 worker.onerror=()=>{pending?.reject(Error('Glyph worker initialization failed'));stop()}
 worker.onmessage=({data})=>{if(!pending)return;const p=pending;pending=null;data?.error?p.reject(Error('Glyph worker: '+data.error)):Array.isArray(data?.reads)&&data.reads.length===p.n?p.resolve(data.reads):p.reject(Error('Glyph worker returned invalid result'))}
 return {close:stop,async readRaw(crops,progress){
  const all=[]
  for(let i=0;i<crops.length;i+=12){
   signal.throwIfAborted();if(closed)throw Error('Glyph worker stopped')
   const part=crops.slice(i,i+12)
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
export function startGlyphResearch(signal){
 if(!route)throw Error('Local OCR preflight required')
 return route==='worker'?workerJob(signal):mainJob(signal)
}
export async function prepareGlyphRuntime(signal){
 route=null
 const probe=async job=>{try{const reads=await job.readRaw([{pixels:new Uint8Array(38*38).fill(255),width:38,height:38}]);if(reads.length!==1)throw Error('Glyph preflight result invalid')}finally{job.close()}}
 let workerFailure
 try{await probe(workerJob(signal));route='worker'}catch(e){signal.throwIfAborted();workerFailure=e.message}
 if(!route){
  try{await probe(mainJob(signal));route='main-thread'}catch(e){signal.throwIfAborted();throw Error('Local glyph OCR unavailable ('+workerFailure+'; same-model browser fallback failed: '+(e instanceof Error?e.name:'error')+')')}
 }
 return route
}
