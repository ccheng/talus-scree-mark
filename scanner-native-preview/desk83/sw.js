// Confine offline support to this preview. V73 verifies and owns its model cache.
const shell='assessment-desk-83-r6:'+self.registration.scope,entry=new URL('./',self.location).href
const scanner=new URL('../v73/',entry).href
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shell);const page=await fetch(entry+"index.html",{cache:"reload"});if(!page.ok)throw Error("Preview unavailable");await c.put(entry,page);await c.add(new Request(entry+"batch76.js",{cache:"reload"}));await c.add(new Request(entry+"printed77.js",{cache:"reload"}));await c.add(new Request(entry+"regions78.js",{cache:"reload"}));await c.add(new Request(entry+"regions78.js?v=80",{cache:"reload"}));await c.add(new Request(entry+"unified80.js",{cache:"reload"}));for(const path of ['held83.js','holdText.js','mc82.js','nr-order.js','key82.js','evidence83.js','reprocess83.js','regions78.js?v=81','profile81.js','photo82.js'])await c.add(new Request(entry+path,{cache:"reload"}));await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET')return
 if(url.href===entry+"held83.js"||url.href===entry+"holdText.js"||url.href===entry+"mc82.js"||url.href===entry+"nr-order.js"||url.href===entry+"key82.js"||url.href===entry+"evidence83.js"||url.href===entry+"reprocess83.js"||url.href===entry+"photo82.js"||url.href===entry+"profile81.js"||url.href===entry+"regions78.js?v=81"||url.href===entry+"regions78.js?v=80"||url.href===entry+"unified80.js"||url.href===entry+"regions78.js"||url.href===entry+"batch76.js"||url.href===entry+"printed77.js"){e.respondWith(caches.open(shell).then(async c=>await c.match(url.href)||fetch(e.request)));return}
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
