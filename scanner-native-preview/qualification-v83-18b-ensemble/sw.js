import {assets,build} from './offline-manifest.js'
import {releaseId,shellAssets} from '../v73/precache.generated.js'
const scope=new URL(self.registration.scope),modelBase=new URL('../v73/',scope)
const cacheName='scree-qualification:'+scope.href+':'+build,modelCache='scree-mark-shell:'+modelBase.href+':'+releaseId
const expected=new Map(Object.entries(assets).map(([k,v])=>[new URL(k,scope).href,v]))
const pinned=new Map(Object.entries(shellAssets).map(([k,v])=>[new URL(k,modelBase).href,v]))
async function valid(r,d){if(!r?.ok||r.redirected)return false;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')===d}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 for(const [url,d] of expected){
  const r=await fetch(url,{cache:'reload',credentials:'same-origin',redirect:'error'})
  if(!await valid(r,d))throw Error('Qualification shell integrity failure')
  await c.put(url,r)
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 let url=e.request.url
 if(e.request.mode==='navigate'&&new URL(url).pathname===scope.pathname)url=new URL('index.html',scope).href
 const digest=expected.get(url)||pinned.get(url)
 if(!digest)return
 e.respondWith((async()=>{
  const c=await caches.open(expected.has(url)?cacheName:modelCache),r=await c.match(url)
  if(await valid(r,digest))return r
  // No unverified bytes, no network fallback for model requests.
  return new Response('Verified local resource unavailable. Reconnect and run comparison again.',{status:503})
 })())
})
