import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium';
const offlineMode=process.env.CP29_OFFLINE_MODE||'emulated';
assert.ok(['emulated','server-stopped'].includes(offlineMode));
const folder=resolve('tests/acceptance/m4/fixtures');
const manifests=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8'));
const fixture=manifests.find(m=>m.family==='fresh-2');
const valid=fixture.cases.find(c=>c.name==='match-dark'),invalid=fixture.cases.find(c=>c.name==='missing-header');
const file=async f=>({...f,base64:(await readFile(resolve(folder,f.file))).toString('base64')});
const input={blank:await file(fixture.blank),valid:await file(valid),invalid:await file(invalid),components:fixture.components};
const server=await openServer(resolve(process.argv[2]||'app'));
const browser=await PW[name].launch({headless:true});
let serverStopped=false;
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
 let page=await context.newPage();const errors=[];const watch=p=>p.on('pageerror',e=>errors.push(e.message));watch(page);
 const target=server.origin+projectPath+'?classroom=1&cp29=preview';
 await page.goto(target);
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 const profile=await page.evaluate(async ({blank,components})=>{
  const {createMarkerlessProfile}=await import('./src/profile-authoring.js');
  const {pageTransform}=await import('./src/markerless-registration.js');
  const {requestCandidate,putEnrollment}=await import('./src/cp29/local.js');
  const {saveProfile}=await import('./src/profile-store.js');
  const writingBoxes=Object.fromEntries(components.filter(b=>b.kind==='nr').flatMap(b=>b.items[0].slots.map((s,j)=>{const q=b.writingBoxes[j];return [s.id,{x:q.x+.35,y:q.y+.35,width:q.width-.7,height:q.height-.7}];})));
  const profile=createMarkerlessProfile({id:'cp29-smoke',revision:1,name:'CP29 synthetic smoke',page:{width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},components,writingBoxes});
  const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(blank.base64),c=>c.charCodeAt(0))],{type:'image/jpeg'}));const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const image={id:blank.file,width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
  const discovered=await requestCandidate('discover',{image,corners:blank.corners});
  if(discovered.status!=='review'||discovered.automaticAcceptance!==false||discovered.mc?.rows?.length!==8||discovered.nr?.proposals?.length!==4)throw Error('CP29 browser discovery mismatch');
  const envelope=await requestCandidate('enroll-profile',{profile,reference:{image,corners:blank.corners,matrix:pageTransform(profile.page,blank.corners)}});
  const saved=await saveProfile(profile);await putEnrollment(saved,envelope);
  return saved;
 },input);
 console.log('CP29_BROWSER_ENROLLED '+name);
 // Advanced-mode key management regression, using the same independently
 // enrolled fixture. The key is deliberately not saved in this subtest.
 await page.goto(server.origin+projectPath+'?classroom=0&cp29=preview');
 await page.waitForFunction(id=>[...document.querySelector('#profile-selector').options].some(o=>o.value===id+'@1'),profile.id);
 await page.locator('#profile-selector').selectOption(profile.id+'@1');
 assert.equal(await page.locator('#scan-completed').isEnabled(),false,'CP29 advanced mode must not begin marking without a key');
 await page.locator('#grading-edit-key').click();
 await page.locator('#classroom-key-import').waitFor({state:'visible'});
 const advancedFirst=page.locator('#grading-key-inputs [name=MC1]');
 const advancedSecond=page.locator('#grading-key-inputs [name=MC2]');
 await advancedFirst.selectOption('A');
 const payload={name:'conflicting-key.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({MC1:'B',MC2:valid.truth.MC2}))};
 // Dismiss a specific conflicting overwrite request; leave other dialogs
 // unaccepted. The non-conflicting answer can still be imported.
 const conflict=page.waitForEvent('dialog');
 const setFile=page.locator('#classroom-key-file').setInputFiles(payload);
 const prompt=await conflict;
 assert.match(prompt.message(),/Replace 1 existing answer/);
 await prompt.dismiss();await setFile;
 await page.waitForFunction(()=>document.querySelector('#key-draft-status').textContent.includes('conflicting existing answers preserved'));
 assert.equal(await advancedFirst.inputValue(),'A');
 assert.equal(await advancedSecond.inputValue(),valid.truth.MC2);
 // Inject a delayed File.text at the file-reader boundary, not app state.
 // A canceled file read must not populate the next key draft.
 await page.evaluate(()=>{const read=File.prototype.text;File.prototype.text=function(){const file=this;return new Promise(resolve=>{window.finishKeyJson=()=>resolve(read.call(file));});};});
 await page.locator('#classroom-key-file').setInputFiles({name:'delayed-key.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({MC1:'B'}))});
 await page.waitForFunction(()=>typeof window.finishKeyJson==='function');
 assert.equal(await page.locator('#grading-key-panel button[type=submit]').isEnabled(),false);
 await page.locator('#grading-key-cancel').click();
 await page.locator('#grading-edit-key').click();
 await page.evaluate(()=>window.finishKeyJson());
 await page.waitForFunction(()=>!document.querySelector('#grading-key-panel button[type=submit]').disabled);
 assert.equal(await advancedFirst.inputValue(),'');
 assert.equal(await advancedSecond.inputValue(),'');
 assert.equal(await page.locator('#scan-completed').isEnabled(),false);
 assert.equal(await page.evaluate(async()=> (await (await import('./src/grading-store.js')).loadGrading()).keys.length),0);
 console.log('CP29_ADVANCED_KEY '+JSON.stringify({browser:name,missingKeyBlocked:true,conflictPreserved:true,staleImportCanceled:true,noImplicitSave:true}));
 // Verify photographed-key UI separately before the offline navigation gate.
 await page.goto(target,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(id=>[...document.querySelector('#profile-selector').options].some(o=>o.value===id+'@1'),profile.id);
 await page.locator('#classroom-mark').click();
 await page.locator('#profile-selector').selectOption(profile.id+'@1');
 await page.locator('#classroom-mark-key').click();
 await page.locator('#grading-key-panel').waitFor();
 const keyCount=()=>page.evaluate(async id=>(await (await import('./src/grading-store.js')).loadGrading()).keys.filter(k=>k.template.id===id).length,profile.id);
 assert.equal(await keyCount(),0);
 const first=page.locator('#grading-key-inputs [name=MC1]');
 await first.selectOption('B');
 await page.locator('#classroom-key-photo').setInputFiles(resolve(folder,invalid.file));
 await page.waitForFunction(()=>document.querySelector('#grading-status').textContent.includes('Key not registered'),null,{timeout:75000});
 assert.equal(await first.inputValue(),'B');
 for(const field of await page.locator('#grading-key-inputs [name]').all())if(await field.getAttribute('name')!=='MC1')assert.equal(await field.inputValue(),'');
 assert.equal(await keyCount(),0);
 await page.locator('#classroom-key-photo').setInputFiles(resolve(folder,valid.file));
 await page.waitForFunction(()=>document.querySelector('#grading-status').textContent.includes('CP29 —')&&document.querySelector('#grading-status').textContent.includes('suggested answers'),null,{timeout:75000});
 for(const [id,answer] of Object.entries(valid.truth))if(answer&&answer.trim())assert.equal(await page.locator('#grading-key-inputs [name="'+id+'"]').inputValue(),answer.trimEnd(),id);
 assert.equal(await keyCount(),0,'Photo suggestions cannot save a key automatically');
 await page.locator('#grading-key-panel button[type=submit]').click();
 await page.waitForFunction(async id=>(await (await import('./src/grading-store.js')).loadGrading()).keys.some(k=>k.template.id===id),profile.id);
 console.log('CP29_KEY_SMOKE '+JSON.stringify({browser:name,wrongDocumentRejected:true,correctSuggestions:12,teacherConfirmationRequired:true}));
 // Use the existing M1 cold-reopen test pattern, rather than an offline browser reload.
 // Reload may bypass the SW in WebKit. No network emulation is relaxed.
 const beforeCold=server.requests.length;
 if(offlineMode==='emulated') await context.setOffline(true);
 else {await server.close();serverStopped=true;await assert.rejects(fetch(server.origin+projectPath+'cp29-network-probe'));}
 const checkpoint=label=>console.log('CP29_OFFLINE_TRACE '+JSON.stringify({browser:name,offlineMode,label,requests:server.requests.slice(beforeCold)}));
 checkpoint('offline-established');
 await page.close();
 checkpoint('old-page-closed');
 page=await context.newPage();watch(page);
 checkpoint('new-page-created');
 try{await page.goto(target,{waitUntil:'domcontentloaded'});}catch(error){console.log('CP29_OFFLINE_NAVIGATION_FAILED '+JSON.stringify({browser:name,offlineMode,url:target,requests:server.requests.slice(beforeCold),error:String(error)}));throw error;}
 console.log('CP29_OFFLINE_COLD_REOPEN '+name+' '+offlineMode);
 checkpoint('navigation-complete');
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 checkpoint('offline-ready');
 const result=await page.evaluate(async ({profile,valid,invalid})=>{
  const {getEnrollment,requestCandidate,closeCandidateWorker}=await import('./src/cp29/local.js');
  const {createRecognitionView}=await import('./src/recognition-view.js');
  const {gradeScan,templateSnapshot}=await import('./src/grading.js');
  const envelope=await getEnrollment(profile);if(!envelope)throw Error('Missing enrollment after reload');
  const img=async f=>{const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0))],{type:'image/jpeg'}));const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return {id:f.file,width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height)};};
  const good=await img(valid),bad=await img(invalid),batch={profileId:profile.id,revision:profile.revision};
  const payload={profile,envelope,image:{...good,pixels:good.pixels.data},options:{batch,corners:valid.corners}};
  const missing=await requestCandidate('read-profile',{...payload,envelope:null});
  const mismatch=await requestCandidate('read-profile',{...payload,options:{batch:{...batch,revision:2}}});
  const wrong=await requestCandidate('read-profile',{...payload,image:{...bad,pixels:bad.pixels.data},options:{batch,corners:invalid.corners}});
  closeCandidateWorker();
  const localPayload={profile,image:payload.image,options:payload.options};
  const beforeCold=performance.now(),cold=await requestCandidate('read-profile-local',localPayload),coldMs=performance.now()-beforeCold;
  const beforeWarm=performance.now(),warm=await requestCandidate('read-profile-local',localPayload),warmMs=performance.now()-beforeWarm;
  if(JSON.stringify(cold)!==JSON.stringify(warm)||cold.status!=='read')throw Error('Warm worker changed recognition decisions');
  const byId=id=>document.getElementById(id);let observed;
  const view=createRecognitionView({button:byId('read-bubbles'),status:byId('recognition-status'),results:byId('recognition-results'),table:byId('recognition-items'),overlay:byId('recognition-overlay'),diagnostics:byId('scan-diagnostics'),selectedProfile:()=>profile,onRead:r=>{observed=r;},onRegistration:()=>{}});
  view.setAvailable(true);await view.read(good,{profile,options:{batch,corners:valid.corners}});
  const stop=performance.now()+30000;while(!observed&&performance.now()<stop){if(['error','retake'].includes(byId('recognition-status').dataset.status))throw Error(byId('recognition-status').textContent);await new Promise(r=>setTimeout(r,50));}
  if(!observed)throw Error('Recognition view did not return');
  const template=templateSnapshot(profile),answers=Object.fromEntries(Object.entries(valid.truth).filter(([,v])=>typeof v==='string'&&v.trim()!=='').map(([k,v])=>[k,v.trimEnd()]));
  const grade=gradeScan({template,observation:observed,history:[]},{template,answers});
  return {timing:{coldMs,warmMs},grade:{score:grade.score,denominator:grade.denominator,pending:grade.pending},status:observed.status,strategy:observed.registration.strategy,items:observed.items.map(i=>({id:i.id,rawText:i.rawText,review:i.review,status:i.status})),missing:missing.registration.reasons,mismatch:mismatch.registration.reasons,wrong:wrong.status,wrongReason:wrong.registration.reasons,display:byId('recognition-status').textContent};
 },{profile,valid:input.valid,invalid:input.invalid});
 assert.equal(result.status,'read');assert.equal(result.strategy,'cp29');assert.equal(result.items.length,12);
 assert.deepEqual(result.missing,['cp29-reference-required']);assert.deepEqual(result.mismatch,['batch-not-confirmed']);
 assert.equal(result.wrong,'retake',JSON.stringify(result));assert.ok(result.items.some(i=>!i.review));
 for(const i of result.items)if(!i.review)assert.equal(i.rawText,valid.truth[i.id]??null,i.id);
 assert.ok(result.grade.denominator>0);assert.equal(result.grade.score+result.grade.pending,result.grade.denominator);
 assert.match(result.display,/CP29 candidate/);assert.deepEqual(errors,[]);
 console.log('CP29_RECOGNITION_MEASURED '+JSON.stringify({browser:name,offlineMode,...result}));
 checkpoint('recognition-complete');
 assert.equal(server.requests.length,beforeCold,'Offline reopen and recognition must not access the server: '+JSON.stringify(server.requests.slice(beforeCold)));
 console.log('CP29_BROWSER_SMOKE '+JSON.stringify({browser:name,offlineMode,offline:true,...result}));
}finally{await browser.close();if(!serverStopped)await server.close();}
