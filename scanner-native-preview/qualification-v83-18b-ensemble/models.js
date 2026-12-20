// All models remain pinned to V73. Never mutate saved assessment data.
import {releaseId,shellAssets} from '../v73/precache.generated.js'
import {prepareGlyphRuntime} from './glyph-runtime.js'
const base=new URL('../v73/',import.meta.url)
const name='scree-mark-shell:'+base.href+':'+releaseId
async function verifiedCache(signal){
 if(!await caches.has(name))return false
 const cache=await caches.open(name)
 for(const [file,expected] of Object.entries(shellAssets)){
  signal.throwIfAborted()
  const r=await cache.match(new URL(file,base).href)
  if(!r?.ok||r.redirected)return false
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
  if(digest!==expected)return false
 }
 return true
}
async function active(reg,signal){
 const worker=reg.installing||reg.waiting||reg.active
 if(!worker)throw Error('Local cache installer unavailable')
 if(worker.state==='activated')return worker
 await new Promise((ok,no)=>{
  const finish=err=>{clearTimeout(timer);worker.removeEventListener('statechange',check);signal.removeEventListener('abort',abort);err?no(err):ok()}
  const check=()=>{if(worker.state==='activated')finish();else if(worker.state==='redundant')finish(Error('Local cache installation failed'))}
  const abort=()=>finish(signal.reason||Error('Cancelled'))
  const timer=setTimeout(()=>finish(Error('Local cache installation timed out')),180000)
  worker.addEventListener('statechange',check);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else check()
 })
 return worker
}
async function repair(worker,signal){
 const channel=new MessageChannel()
 await new Promise((ok,no)=>{
  const finish=e=>{clearTimeout(timer);channel.port1.close();signal.removeEventListener('abort',abort);e?no(e):ok()}
  const abort=()=>finish(signal.reason||Error('Cancelled'))
  const timer=setTimeout(()=>finish(Error('Local model cache repair timed out')),180000)
  channel.port1.onmessage=({data})=>finish(data?.releaseId===releaseId&&data.ready?null:Error('Local model cache repair failed; reconnect and retry'))
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else worker.postMessage({action:'repair-shell',releaseId},[channel.port2])
 })
}
export async function ensureModelRelease(signal){
 signal.throwIfAborted()
 if(document.querySelector('meta[name="scree-release"]')?.content!==releaseId)throw Error('Paired diagnostic model release mismatch')
 if(!await verifiedCache(signal)){
  const worker=await active(await navigator.serviceWorker.register('../v73/sw.js',{type:'module'}),signal)
  if(!await verifiedCache(signal))await repair(worker,signal)
  if(!await verifiedCache(signal))throw Error('Pinned model cache failed integrity verification')
 }
 // The qualification scope, not the production app, controls this page.
 const scope=new URL('./',import.meta.url)
 let registration=await navigator.serviceWorker.getRegistration(scope.href)
 if(!registration||registration.scope!==scope.href||!registration.active)registration=await navigator.serviceWorker.register('./sw.js',{type:'module'})
 await active(registration,signal)
 // Wait for claim before loading runtime files (including sibling assets).
 if(!navigator.serviceWorker.controller||!navigator.serviceWorker.controller.scriptURL.startsWith(scope.href)){
  await new Promise((ok,no)=>{
   const finish=e=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',check);signal.removeEventListener('abort',abort);e?no(e):ok()}
   const check=()=>{if(navigator.serviceWorker.controller?.scriptURL.startsWith(scope.href))finish()}
   const abort=()=>finish(signal.reason||Error('Cancelled'))
   const timer=setTimeout(()=>finish(Error('Qualification cache not controlling page; reopen preview')),15000)
   navigator.serviceWorker.addEventListener('controllerchange',check);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else check()
  })
 }
 return prepareGlyphRuntime(signal)
}
