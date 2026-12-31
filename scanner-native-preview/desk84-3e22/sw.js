// Confine offline support to this preview. V73 verifies and owns its model cache.
const shell='assessment-desk-84-3e22r1:'+self.registration.scope,entry=new URL('./',self.location).href
const scanner=new URL('../v73/',entry).href
const modules=['row-share17.js','recognition15.js','omr-state.js','audit14.js','fresh83.js','batch76.js','printed77.js','regions78.js','regions78.js?v=80','regions78.js?v=81','unified80.js','rotation-recovery.js','local-models.js','held83.js','diagnostic84.js','registration-trace85.js','pose-evidence85.js','holdText.js','mc82.js','nr-order.js','nr-editor84.js','adjudication84.js','management84.js','name84.js','name-bubbles84.js','name-workflow84.js','name-fusion84.js','review-position84.js','key82.js','evidence83.js','reprocess83.js','profile81.js','photo82.js']
const resources=new Set(modules.map(path=>entry+path))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shell)
 await Promise.all(['index.html',...modules].map(async path=>{
  const url=new URL(path,entry)
  url.searchParams.set('release','843e22r1')
  const response=await fetch(url,{cache:'reload'})
  if(!response.ok)throw Error('Incomplete reader update')
  if(path==='index.html'&&!(await response.clone().text()).includes('sw.js?release=843e22r1'))throw Error('Unexpected release')
  await c.put(path==='index.html'?entry:entry+path,response)
 }))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET')return
 if(resources.has(url.href)){e.respondWith(caches.open(shell).then(async c=>await c.match(url.href)||fetch(e.request)));return}
 if(url.href.startsWith(scanner)){
  e.respondWith((async()=>await caches.match(url.href,{cacheName:'scree-mark-shell:'+scanner+':cd7bd71671cdd47afe878712'})||fetch(e.request))())
 }else if(e.request.mode==='navigate'&&[entry,entry+'index.html'].includes(url.origin+url.pathname)){
  e.respondWith((async()=>{
   const c=await caches.open(shell)
   try{let r=await fetch(e.request);if(r.ok)await c.put(entry,r.clone());return r.ok?r:await c.match(entry)||r}
   catch{return c.match(entry)}
  })())
 }
})
