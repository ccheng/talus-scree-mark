// Minimal independent service-worker control: no Talus code, photos, models or IDB.
// Diagnostic only. Does not replace or relax the CP29 acceptance gate.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium';
const folder=await mkdtemp(join(tmpdir(),'cp29-offline-control-'));
const html=`<!doctype html><title>Offline control</title><script type="module">
const scope=new URL('.',location.href);
if(!navigator.serviceWorker.controller)await navigator.serviceWorker.register(new URL('sw.js',scope),{type:'module',updateViaCache:'none'});
await navigator.serviceWorker.ready;
if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
document.body.dataset.ready='true';
</script><body>Minimal service-worker control</body>`;
const sw=`import {version} from './version.js';
const base=new URL(self.registration.scope);
const entry=new URL('index.html',base).href;
const cache='cp29-offline-control-'+version;
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.add(entry))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.mode==='navigate'&&new URL(e.request.url).pathname===base.pathname)e.respondWith(caches.open(cache).then(c=>c.match(entry)));});`;
await Promise.all([writeFile(join(folder,'index.html'),html),writeFile(join(folder,'sw.js'),sw),writeFile(join(folder,'version.js'),'export const version=1;\n')]);
const browser=await PW[name].launch({headless:true});
try{
 for(const mode of ['server-stopped','emulated']){
  const server=await openServer(folder);let stopped=false;
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
  try{
   const url=server.origin+projectPath+'?control=1';
   let page=await context.newPage();
   await page.goto(url);
   await page.waitForFunction(()=>document.body?.dataset.ready==='true');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.body?.dataset.ready==='true');
   const before=server.requests.length;
   if(mode==='emulated')await context.setOffline(true);
   else{await server.close();stopped=true;await assert.rejects(fetch(server.origin+projectPath+'uncached'));}
   await page.close();page=await context.newPage();
   let navigation=false,error=null;
   try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:15000});
    await page.waitForFunction(()=>document.body?.dataset.ready==='true',null,{timeout:15000});
    navigation=true;
    // Allow browser-driven script update checks to become observable.
    await page.waitForTimeout(4000);
   }catch(e){error=String(e);}
   const requests=server.requests.slice(before);
   console.log('CP29_OFFLINE_CONTROL '+JSON.stringify({browser:name,mode,navigation,requests,error,appCode:false}));
   if(mode==='server-stopped'){assert.equal(navigation,true,error);assert.deepEqual(requests,[]);}
  }finally{await context.close();if(!stopped)await server.close();}
 }
}finally{await browser.close();await rm(folder,{recursive:true,force:true});}
