import {requestCandidate,closeCandidateWorker} from '../v73/src/cp29/local-d9jk2.js'
import {createBrowserEngine} from '../v73/src/cp29/engine.js'
let mainEngine,mainKey,mainPreferred=false,fallbacks=0
export function cnnStats(){return {fallbacks}}
export function resetCnnRuntime(){closeCandidateWorker();mainEngine=null;mainKey=null;mainPreferred=false;fallbacks=0}
async function request(page,crops,signal){
 const controller=new AbortController(),abort=()=>controller.abort(signal.reason)
 signal.addEventListener('abort',abort,{once:true})
 const timer=setTimeout(()=>controller.abort(),60000)
 try{signal.throwIfAborted();return await requestCandidate('read-key-handwriting',{nativePage:page,crops},controller.signal)}
 finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
}
export async function readCnn(page,crops,signal){
 signal.throwIfAborted()
 if(!mainPreferred)try{return await request(page,crops,signal)}catch{
  signal.throwIfAborted();closeCandidateWorker()
  // Bounded same-engine fallback, not a new recognition model.
  mainPreferred=true;fallbacks++
 }
 const key=JSON.stringify([page.width,page.height])
 if(!mainEngine||mainKey!==key){
  mainEngine=null;mainKey=key
  mainEngine=createBrowserEngine({page}).catch(e=>{mainEngine=null;throw e})
 }
 const engine=await mainEngine
 signal.throwIfAborted()
 const result=engine.readKeyHandwriting(crops)
 signal.throwIfAborted();return result
}
