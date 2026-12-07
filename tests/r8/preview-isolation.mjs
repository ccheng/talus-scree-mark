import assert from 'node:assert/strict';
import {cp,mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium';
const preview=process.argv[2];assert(preview,'Preview directory required');
const stage=await mkdtemp(join(tmpdir(),'cp29-dual-'));
const manifests=JSON.parse(await readFile('tests/acceptance/m4/fixtures/cp27b-registration-manifests.json','utf8'));
const components=manifests.find(m=>m.family==='fresh-2').components;
let server,browser,stopped=false;
try{
 await cp(resolve('app'),stage,{recursive:true});
 await cp(resolve(preview),join(stage,'r8-preview'),{recursive:true});
 server=await openServer(stage);
 browser=await PW[name].launch({headless:true});
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const root=server.origin+projectPath,child=root+'r8-preview/';
 const ready=async page=>page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status')?.textContent.trim()??''),null,{timeout:90000});
 const load=async(page,url)=>{
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});
  const evidence={url:page.url(),status:response?.status(),title:await page.title()};
  console.log('CP29_PREVIEW_NAVIGATION '+JSON.stringify(evidence));
  assert.equal(response?.status(),200,'Document not served: '+JSON.stringify(evidence));
  assert.equal(await page.locator('#offline-status').count(),1,'Application shell missing: '+JSON.stringify(evidence));
  await ready(page);
 };
 let production=await context.newPage();await load(production,root+'?classroom=1');
 const previewPage=await context.newPage();await load(previewPage,child);
 const info=async page=>page.evaluate(async()=>({scope:(await navigator.serviceWorker.getRegistration()).scope,controller:navigator.serviceWorker.controller.scriptURL,candidate:(await import('./src/cp29/adapter.js')).candidateMode(),classroom:(await import('./src/classroom.js')).classroomEnabled,manifest:document.querySelector('link[rel=manifest]').href,title:document.title}));
 const a=await info(production),b=await info(previewPage);
 assert.equal(a.scope,root);assert.equal(b.scope,child);
 assert.equal(a.controller,root+'sw.js');assert.equal(b.controller,child+'sw.js');
 assert.equal(a.candidate,false);assert.equal(b.candidate,true);assert.equal(b.classroom,true);
 assert.notEqual(a.manifest,b.manifest);assert.match(b.title,process.argv.includes('--ita')?/ITA Preview/:process.argv.includes('--tiny')?/Tiny OCR Preview/:/R8 Preview/);
 const mf=await (await context.request.get(b.manifest)).json();
 assert.equal(new URL(mf.start_url,b.manifest).href,child+'?classroom=1&cp29=preview');
 assert.equal(new URL(mf.id,b.manifest).href,child);
 const store=async(page,operation,tag)=>page.evaluate(async({operation,tag,components})=>{
  const p=await import('./src/profile-store.js'),g=await import('./src/grading-store.js'),r=await import('./src/cpas-recognition/reference-store.js');
  const id='cp29-isolation-same-id',key='cp29-isolation-same-ref';
  const scope=new URL('.',location.href).pathname;
  if(operation==='seed'){
   const profile=await p.saveProfile({id,revision:1,name:tag,page:{width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},components});
   const {templateSnapshot}=await import('./src/grading.js');
   const template=templateSnapshot(profile);
   await g.saveKey({id,tag,template,answers:{},createdAt:'2026-01-01T00:00:00Z'});await g.saveScan({id,tag,template,label:tag,keyId:id,photo:null},{create:true});
   await r.blankReference(key,'save',{tag});
   g.writeActiveBatch(localStorage,scope,{id:tag,profileId:id,revision:1});
  }
  if(operation==='delete'){await p.deleteProfile(id);await g.deleteScans([id]);await r.blankReference(key,'remove');g.writeActiveBatch(localStorage,scope,undefined,g.readActiveBatch(localStorage,scope));}
  return {profiles:(await p.listProfiles()).filter(x=>x.id===id).map(x=>x.name),keys:(await g.loadGrading()).keys.filter(x=>x.id===id).map(x=>x.tag),scans:(await g.loadGrading()).scans.filter(x=>x.id===id).map(x=>x.tag),reference:(await r.blankReference(key,'get'))?.tag??null,batch:g.readActiveBatch(localStorage,scope)?.id??null};
 },{operation,tag,components});
 const expected=tag=>({profiles:tag?[tag]:[],keys:tag?[tag]:[],scans:tag?[tag]:[],reference:tag??null,batch:tag??null});
 assert.deepEqual(await store(production,'seed','production'),expected('production'));
 assert.deepEqual(await store(previewPage,'read'),expected(null));
 assert.deepEqual(await store(previewPage,'seed','preview'),expected('preview'));
 assert.deepEqual(await store(production,'read'),expected('production'));
 const deleted=await store(previewPage,'delete');
 assert.deepEqual(deleted,{profiles:[],keys:['preview'],scans:[],reference:null,batch:null});
 assert.deepEqual(await store(production,'read'),expected('production'));
 const cacheNames=await previewPage.evaluate(()=>caches.keys());
 assert(cacheNames.some(n=>n.startsWith('scree-mark-shell:'+root+':')));
 assert(cacheNames.some(n=>n.startsWith('scree-mark-shell:'+child+':')));
 await server.close();stopped=true;
 // This probe is outside page CSP and proves the HTTP server is actually down.
 await assert.rejects(fetch(root+'cp29-network-probe'));
 await previewPage.close();
 const reopened=await context.newPage();await load(reopened,child+'?classroom=1&cp29=preview');
 assert.equal((await info(reopened)).candidate,true);
 assert.equal((await info(reopened)).scope,child);
 assert.deepEqual(await store(reopened,'read'),{profiles:[],keys:['preview'],scans:[],reference:null,batch:null});
 assert.deepEqual(await store(production,'read'),expected('production'));
 console.log('CP29_PREVIEW_ISOLATION '+JSON.stringify({browser:name,isolatedProfiles:true,isolatedKeys:true,isolatedScans:true,isolatedReferences:true,isolatedActiveBatch:true,separateCache:true,separateInstallIdentity:true,offlineReopen:true}));
}finally{await browser?.close();if(server&&!stopped)await server.close();await rm(stage,{recursive:true,force:true});}
