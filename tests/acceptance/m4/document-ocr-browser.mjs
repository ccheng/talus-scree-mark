import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const engine=process.env.CER_BROWSER||'chromium';
const folder=resolve('tests/acceptance/m4/fixtures');
const oracle=JSON.parse(await readFile(resolve(folder,'cer-oracle.json'),'utf8'));
const server=await openServer(resolve('app')),browser=await PW[engine].launch({headless:true});
try{
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const external=[];await context.route(url=>['http:','https:'].includes(url.protocol)&&url.origin!==server.origin,r=>{external.push(r.request().url());return r.abort();});
 const page=await context.newPage();page.on('console',m=>console.log('browser',m.type(),m.text().slice(0,300)));page.on('pageerror',e=>console.log('pageerror',e.message));page.on('requestfailed',r=>console.log('requestfailed',r.url(),r.failure()));
 await page.goto(server.origin+projectPath+'?classroom=1');
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 const bytes=Array.from(await readFile(resolve(folder,oracle.blank.file)));
 // Decode using the real application importer before disabling connectivity.
 // WebKit's offline Blob bitmap decode can fail independently of OCR.
 await page.evaluate(async bytes=>{const {importWorkingImage}=await import('./src/image.js');window.ocrFixture=await importWorkingImage(new File([Uint8Array.from(bytes)],'fixture.jpg',{type:'image/jpeg'}),new AbortController().signal);},bytes);
 // WebKit's offline emulation rejects local blob: worker URLs too. Shut down
 // the actual HTTP origin instead, so neither engine can obtain a resource
 // from the network. Chromium additionally exercises its offline toggle.
 await server.close();
 if(engine==='chromium')await context.setOffline(true);
 let networkFailed=false;try{await page.evaluate(()=>fetch('/not-in-offline-cache',{cache:'no-store'}));}catch{networkFailed=true;}
 assert.equal(networkFailed,true,'uncached HTTP request must fail');
 const result=await page.evaluate(async({oracle})=>{
  const {startDocumentOcr}=await import('./src/document-ocr.js');
  const {pageTransform}=await import('./src/markerless-registration.js');
  const {reconcileDocumentSemantics}=await import('./src/document-semantics.js');
  const image=window.ocrFixture;delete window.ocrFixture;
  const frame={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
  const tokens=await startDocumentOcr(image,pageTransform(frame,oracle.blank.corners),frame,{timeout:45000,onDiagnostic:d=>console.log('OCR stage',JSON.stringify(d))}).result;
  const h=tokens.find(t=>t.key==='heading-mc');if(!h)return {tokens};
  const b=h.bounds, row={id:'false-heading',kind:'mc',bounds:b,choices:Array.from({length:4},(_,i)=>({x:b.x+(i+.5)*b.width/4,y:b.y+b.height/2,radius:2,symbol:'ABCD'[i]}))};
  const data=reconcileDocumentSemantics({page:frame,components:[...oracle.components,{id:'false-heading',kind:'mc',bounds:b,items:[row]}],diagnostics:[],conflictRegions:[],status:'proposed'},tokens);
  return {tokens,summary:data.documentSummary,retained:data.components.flatMap(b=>b.items).length,removed:!data.components.some(b=>b.id==='false-heading')};
 },{oracle});
 console.log('Offline OCR',engine,JSON.stringify(result));
 assert.ok(result.tokens.some(t=>t.key==='heading-mc'),'actual OCR must read MC heading');
 assert.ok(result.tokens.some(t=>t.key==='heading-nr'),'actual OCR must read NR heading');
 assert.equal(result.removed,true);assert.equal(result.retained,18);
 assert.deepEqual(external,[],'no non-local runtime resource requests');
 console.log('PASS offline OCR and real-heading reconciliation',engine);
}finally{await browser.close();await server.close().catch(()=>{});}
