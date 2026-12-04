// CP29 physical-workflow regression. No programmatic enrollment, key save,
// batch creation, corner injection or recognition invocation is allowed.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium';
const folder=resolve('tests/acceptance/m4/fixtures');
const manifest=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8'));
const fixture=manifest.find(m=>m.family==='fresh-2');
const blank=resolve(folder,fixture.blank.file);
const valid=fixture.cases.find(c=>c.name==='match-dark');
const filled=resolve(folder,valid.file);
const live=process.env.CP29_LIVE==='1';
const liveTarget='https://ccheng.github.io/talus-scree-mark/cp29-preview/';
const expectedRelease=process.env.CP29_LIVE_RELEASE;
if(live)assert.match(expectedRelease??'',/^[0-9a-f]{24}$/,'Pin the published release before live testing');
const server=live?null:await openServer(resolve(process.argv[2]||'app'));
const target=live?liveTarget:server.origin+projectPath;
const browser=await PW[name].launch({headless:true});
async function waitSaved(page,predicate,label,timeout=90000){
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){
   const records=await page.evaluate(async()=> (await (await import('./src/grading-store.js')).loadGrading()).scans);
   const match=records.find(predicate);
   if(match)return match;
   await new Promise(resolve=>setTimeout(resolve,100));
 }
 const state=await page.evaluate(()=>Object.fromEntries(['capture-status','recognition-status','grading-status','grading-pending-status','grading-result-status','profile-status'].map(id=>[id,document.getElementById(id)?.textContent])));
 throw Error(label+' did not persist: '+JSON.stringify(state));
}
let stopped=false;
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
 const page=await context.newPage();const errors=[],unexpectedRequests=[];
 // Observe requests exposed by the browser. This is a network-boundary
 // smoke check, not proof of all possible network behaviour.
 if(live)context.on('request',request=>{
   const url=new URL(request.url());
   if(!['https:','http:'].includes(url.protocol))return;
   if(url.origin!==new URL(liveTarget).origin||!url.pathname.startsWith(new URL(liveTarget).pathname)||!['GET','HEAD'].includes(request.method()))
     unexpectedRequests.push({method:request.method(),origin:url.origin,path:url.pathname});
 });
 async function verifyLiveIdentity(p){
   if(!live)return;
   assert.equal(new URL(p.url()).origin,new URL(liveTarget).origin);
   assert.equal(new URL(p.url()).pathname,new URL(liveTarget).pathname);
   assert.equal(await p.locator('meta[name="scree-release"]').getAttribute('content'),expectedRelease);
   const registration=await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(location.href);return {scope:r?.scope,worker:navigator.serviceWorker.controller?.scriptURL};});
   assert.equal(registration.scope,liveTarget);
   assert.equal(registration.worker,liveTarget+'sw.js');
   assert.equal(await p.locator('#build-id').textContent(),'Build '+expectedRelease.slice(0,8));
 }
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(60000);
 // Only accept the exact NR confirmation for the fixture question currently
 // being reviewed. Unexpected dialogs remain failures, not blanket acceptance.
 let expectedNr=null;
 const acceptedNr=[],unexpectedDialogs=[];
 page.on('dialog',async d=>{
  const message=d.message();
  const expected=expectedNr&&message.startsWith('Confirm '+expectedNr+': the printed question number, 0–9 row order, two decimals and writing boxes match.')&&message.includes('Bubble geometry passed the blank-sheet check.');
  console.log('CP29_GUI_DIALOG '+JSON.stringify({browser:name,expectedNr,message,accepted:Boolean(expected)}));
  if(expected){acceptedNr.push(expectedNr);await d.accept();}
  else{unexpectedDialogs.push(message);await d.dismiss();}
 });
 const l=id=>page.locator('#'+id);
 const snapshot=()=>page.evaluate(async()=>{
  const {listProfiles}=await import('./src/profile-store.js');
  const {loadGrading}=await import('./src/grading-store.js');
  const {keys,scans}=await loadGrading();return {profiles:await listProfiles(),keys,scans};
 });
 const pick=async(button,id)=>{
  const event=page.waitForEvent('filechooser');
  await l(button).click();const chooser=await event;
  assert.equal(await chooser.element().getAttribute('id'),id);
  return chooser;
 };
 const noLegacy=async()=>{
  assert.equal(await l('recognition-status').getAttribute('data-status'),'idle');
  assert.equal(await l('read-bubbles').isEnabled(),false,'Recognition must be disabled without an active marking operation');
  assert.equal(await l('read-bubbles').isVisible(),false);
  // Even synthetic activation of the hidden control must not dispatch recognition.
  await l('read-bubbles').dispatchEvent('click');
  assert.equal(await l('recognition-status').getAttribute('data-status'),'idle');
  assert.equal((await snapshot()).scans.length,0);
 };
 await page.goto(target);
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status')?.textContent.trim()??''),null,{timeout:90000});
 await verifyLiveIdentity(page);
 assert.equal((await snapshot()).profiles.length,0);
 assert.equal((await snapshot()).keys.length,0);
 assert.equal((await snapshot()).scans.length,0);
 await l('classroom-prepare').click();
 // A canceled native selection must not open the editor or become a scan.
 await pick('setup-profile','blank-image-picker');
 await l('blank-image-picker').dispatchEvent('cancel');
 await l('profile-editor').waitFor({state:'hidden'});
 await noLegacy();
 // Late event from a canceled picker is ignored.
 await l('blank-image-picker').setInputFiles(blank);
 await l('profile-editor').waitFor({state:'hidden'});
 await noLegacy();
 // Open fresh blank selection and simulate focus/visibility churn while it is pending.
 const chooser=await pick('setup-profile','blank-image-picker');
 await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));});
 // A stale completed-scan input cannot steal the pending blank operation.
 await l('image-picker').setInputFiles(filled);
 await noLegacy();
 await chooser.setFiles(blank);
 await l('profile-editor').waitFor({state:'visible'});
 await l('profile-name').fill('CP29 GUI synthetic assessment');
 const legacyLive=live&&expectedRelease==='1f2bd71ab53b2e333b77aa0b';
 if(!legacyLive){
  const start=l('guided-find-responses');
  assert(await start.isVisible(),'Question counts must precede discovery');
  assert.equal(await start.isEnabled(),false);
  assert.equal(await l('discovery-status').getAttribute('data-status'),'idle');
  await l('mc-expected-count').fill('8');
  assert.equal(await start.isEnabled(),false,'NR count is required');
  await l('nr-expected-count').fill('4');
  assert(await start.isEnabled());
  await start.click();
 }
 await page.waitForFunction(()=>['proposed','review','needs-corners','manual-review'].includes(document.querySelector('#discovery-status').dataset.status),null,{timeout:120000}).catch(async error=>{
  throw Error('Classroom discovery failed: '+await l('discovery-status').textContent()+'; page errors: '+JSON.stringify(errors),{cause:error});
 });
 assert.deepEqual(errors,[],'No exceptions during classroom discovery');
 const discovery=await l('discovery-status').textContent();
 console.log('CP29_GUI_DISCOVERY '+JSON.stringify({browser:name,status:discovery,blocks:await l('profile-blocks').innerText(),saveStatus:await l('template-save-status').textContent()}));
 await noLegacy();
 assert.notEqual(await l('discovery-status').getAttribute('data-status'),'needs-corners','Fixture must be authorable via automatic corners');
 await l('mc-expected-count').fill('8');
 await l('nr-expected-count').fill('4');
 // The list is rebuilt after every confirmation. Reacquire by the printed
 // question identity, not a shifting nth() locator. No geometry checks skipped.
 const rows=l('profile-blocks').locator('[data-block-kind]');
 assert(await rows.count()>0,'Discovery must produce response blocks');
 for(const id of ['NR1','NR2','NR3','NR4']){
  const row=rows.filter({has:page.locator('strong').filter({hasText:new RegExp('^Provisional · '+id+' ·')})});
  assert.equal(await row.count(),1,'Expected one provisional grid for '+id);
  expectedNr=id;
  const review=row.getByRole('button',{name:'Review NR grid',exact:true});
  if(await review.count()){
   await review.click();
   const inline=l('guided-nr-review');
   await inline.waitFor({state:'visible'});
   assert(await inline.locator('canvas').isVisible());
   if(!legacyLive)assert.equal(await inline.getAttribute('data-frame-verified'),'true','All four writing boxes must pass before confirmation');
   assert.equal(await l('enroll-profile').isEnabled(),false,'Review is not yet confirmed');
   assert.equal(await l('confirm-block').isVisible(),false,'No competing confirmation');
   assert.equal(await l('accept-nr-fit').isVisible(),false,'No competing confirmation');
   await inline.getByRole('button',{name:'Looks correct — confirm '+id,exact:true}).click();
   assert.equal(await inline.isVisible(),false,id+' inline confirmation did not complete');
   acceptedNr.push(id);
  }else await row.getByRole('button',{name:'Confirm NR grid',exact:true}).click();
  expectedNr=null;
  const confirmed=rows.filter({has:page.locator('strong').filter({hasText:new RegExp('^'+id+' ·')})});
  assert.equal(await confirmed.count(),1,id+' not confirmed: '+await l('editor-status').textContent()+' / '+await l('block-confirm-status').textContent());
  assert.equal(await confirmed.getAttribute('data-provisional-nr'),'false');
  assert.equal(acceptedNr.at(-1),id,'Geometry and identity confirmation must occur for '+id);
 }
 assert.deepEqual(acceptedNr,['NR1','NR2','NR3','NR4']);
 const numberReviews=l('profile-blocks').getByRole('button',{name:'Review printed numbers',exact:true});
 for(let i=0;await numberReviews.count();i++){
  assert(i<8,'Printed number review did not converge');
  await numberReviews.first().click();
  const review=page.locator('.guided-number-review');
  assert(await review.locator('canvas').isVisible());
  await review.getByRole('button',{name:'Confirm displayed numbers',exact:true}).click();
 }
 const numberButtons=l('profile-blocks').getByRole('button',{name:'Confirm displayed numbers',exact:true});
 for(let i=0;await numberButtons.count();i++){
  assert(i<8,'Number review did not converge');
  await numberButtons.first().click();
 }
 if(await l('review-discovery').isVisible())await l('review-discovery').click();
 // The known fixture has all 12 questions. Resolve competing proposals only
 // via the UI's "Use confirmed mapping" action; never omit a region.
 const keepMapping=l('profile-discovery-conflicts').getByRole('button',{name:'Use confirmed mapping',exact:true});
 for(let i=0;await keepMapping.count();i++){
  assert(i<12,'Conflict resolution did not converge: '+await l('editor-status').textContent());
  await keepMapping.first().click();
 }
 assert.deepEqual(unexpectedDialogs,[],'Unexpected confirmation requests');
 console.log('CP29_GUI_BEFORE_SAVE '+JSON.stringify({browser:name,blocks:await l('profile-blocks').innerText(),saveStatus:await l('template-save-status').textContent()}));
 assert.equal(await l('enroll-profile').isEnabled(),true,'GUI authoring blocked: '+await l('template-save-status').textContent());
 await l('enroll-profile').click();
 await l('profile-editor').waitFor({state:'hidden',timeout:120000}).catch(async e=>{throw Error('GUI enrollment failed: '+await l('template-save-status').textContent(),{cause:e});});
 const {profiles}=await snapshot();assert.equal(profiles.length,1);
 const p=profiles[0];const expected=Object.keys(valid.truth).sort();
 // Writing areas are registration exclusions, not recognition answers.
 const expectedBoxes=fixture.components.filter(b=>b.kind==='nr').flatMap(b=>b.items[0].slots.map((s,j)=>({id:s.id,box:b.writingBoxes[j]})));
 assert.equal(Object.keys(p.writingBoxes??{}).length,expectedBoxes.length);
 for(const {id,box} of expectedBoxes){const actual=p.writingBoxes[id];assert(actual,id+' missing writing box');for(const axis of ['x','y','width','height'])assert(Math.abs(actual[axis]-box[axis])<=3,id+' '+axis+' geometry differs from printed fixture');}
 console.log('CP29_GUI_WRITING_BOXES '+JSON.stringify({browser:name,verified:expectedBoxes.length}));
 assert.deepEqual(p.components.flatMap(b=>b.items.map(i=>i.id)).sort(),expected);
 for(const item of p.components.filter(b=>b.kind==='mc').flatMap(b=>b.items)){
  const printed=fixture.components.filter(b=>b.kind==='mc').flatMap(b=>b.items).find(i=>i.id===item.id);
  assert(printed,item.id);
  assert.deepEqual(item.choices.map(c=>c.symbol),printed.choices.map(c=>c.symbol),item.id+' complete printed choice mapping');
  for(const [j,c] of item.choices.entries())assert(Math.hypot(c.x-printed.choices[j].x,c.y-printed.choices[j].y)<=3,item.id+' '+c.symbol+' location');
 }
 console.log('CP29_GUI_MC_CHOICES '+JSON.stringify({browser:name,verified:40}));
 assert.equal(await page.evaluate(async p=>Boolean(await (await import('./src/cp29/local.js')).getEnrollment(p)),p),true);
 await l('grading-key-panel').waitFor({state:'visible'});
 // A malformed JSON import must leave existing manually entered answers intact.
 const firstKey=page.locator('#grading-key-inputs [name=MC1]');
 await firstKey.selectOption(valid.truth.MC1);
 await l('classroom-key-file').setInputFiles({name:'invalid-key.json',mimeType:'application/json',buffer:Buffer.from('{invalid')});
 await page.waitForFunction(()=>!document.querySelector('#grading-key-panel button[type=submit]').disabled&&document.querySelector('#key-draft-status').textContent.length>0);
 assert.equal(await firstKey.inputValue(),valid.truth.MC1);
 assert.equal((await snapshot()).keys.length,0);
 // A sparse JSON import must preserve fields it does not contain.
 await l('classroom-key-file').setInputFiles({name:'partial-key.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({MC2:valid.truth.MC2}))});
 await page.waitForFunction(()=>document.querySelector('#key-draft-status').textContent.includes('answers loaded'));
 assert.equal(await firstKey.inputValue(),valid.truth.MC1);
 assert.equal(await page.locator('#grading-key-inputs [name=MC2]').inputValue(),valid.truth.MC2);
 assert.equal((await snapshot()).keys.length,0);
 await l('classroom-key-photo').setInputFiles(filled);
 await page.waitForFunction(()=>document.querySelector('#grading-status').textContent.includes('CP29 —')&&document.querySelector('#grading-status').textContent.includes('suggested answers'),null,{timeout:90000});
 for(const [id,answer] of Object.entries(valid.truth))if(answer?.trim())assert.equal(await page.locator('#grading-key-inputs [name="'+id+'"]').inputValue(),answer.trimEnd(),id);
 assert.equal((await snapshot()).keys.length,0);
 await l('grading-key-panel').locator('button[type=submit]').click();
 await l('scan-completed').waitFor({state:'visible'});
 await l('scan-completed').click();
 // The local qualification still uses a genuine server outage. A public
 // deployment cannot be stopped by the test runner: live mode is online.
 if(!live){await server.close();stopped=true;await assert.rejects(fetch(server.origin+projectPath+'uncached'));}
 const scan=await pick('choose-image','image-picker');
 await scan.setFiles(filled);
 await l('recognition-status').filter({hasText:/CP29 candidate/}).waitFor({timeout:90000});
 assert.equal(await l('recognition-status').getAttribute('data-status'),'read');
 await waitSaved(page,s=>Boolean(s.grade),'Initial offline scan',60000);
 const result=await snapshot();assert.equal(result.scans.length,1);const record=result.scans[0];
 assert.equal(record.observation.registration.strategy,'cp29');
 assert.equal(record.grade.score,12);assert.equal(record.grade.denominator,12);assert.equal(record.grade.pending,0);
 assert.deepEqual(errors,[]);
 console.log('CP29_GUI_JOURNEY '+JSON.stringify({browser:name,blankPicker:true,cancelAndLateEvent:true,focusVisibility:true,staleScanEvent:true,guiEnrollment:true,teacherConfirmedKey:true,offlineGuiScan:!live,liveGuiScan:live,score:record.grade.score,denominator:record.grade.denominator}));
 // Separate, explicitly synthetic failure-state fixtures derived from the
 // real saved observation. Do not call this recognition qualification.
 // Actual UI must preserve per-question drafts and isolate different results.
 const ids=await page.evaluate(async recordId=>{
   const store=await import('./src/grading-store.js'),{gradeScan}=await import('./src/grading.js');
   const {keys,scans}=await store.loadGrading(),source=scans.find(s=>s.id===recordId),key=keys.find(k=>k.id===source.keyId);
   const scope=new URL('.',location.href).pathname;
   const entry={id:'cp29-recovery-probe',scope,sessionId:source.batchId,batchId:source.batchId,profileId:source.template.id,revision:source.template.revision,templateName:source.template.name,label:'Synthetic pending recovery',capturedAt:new Date().toISOString(),keyId:key.id,rescanOf:null,history:[],reusedCorrections:false,photo:source.photo};
   await store.savePendingCapture(entry);
   const corners=[{x:10,y:10},{x:100,y:10},{x:100,y:150},{x:10,y:150}];
   const changed=await store.updatePendingCorners(entry,corners);
   if(JSON.stringify(changed.corners)!==JSON.stringify(corners)||changed.keyId!==key.id||changed.photo.size!==source.photo.size)throw Error('Pending corner update lost evidence');
   await store.updatePendingCorners(changed,undefined);
   let rejected=false;try{await store.restoreGrading({keys:[{...key,id:'cp29-restore-atomic-probe'}],scans:[{...source,id:entry.id}]});}
   catch(error){rejected=String(error.message).includes('pending capture');}
   if(!rejected)throw Error('Backup was not blocked by pending capture');
   if(!(await store.loadPendingCaptures(scope)).some(p=>p.id===entry.id)|| (await store.loadGrading()).keys.some(k=>k.id==='cp29-restore-atomic-probe'))throw Error('Backup rejection was not atomic');
   const reviewIds=['cp29-review-a','cp29-review-b'];
   for(const [index,id] of reviewIds.entries()){
     const observation=structuredClone(source.observation);observation.captureId=id;
     for(const item of observation.items)if(['MC1','MC2'].includes(item.id)){item.review=true;item.status='multiple';}
     const next={...source,id,label:'Synthetic review '+(index+1),observation,history:[],createdAt:new Date(Date.now()+1000*(index+1)).toISOString(),updatedAt:crypto.randomUUID()};
     next.grade=gradeScan(next,key);
     if(next.grade.pending!==2)throw Error('Incorrect injected review stimulus');
     await store.saveScan(next,{create:true});
   }
   return {pending:entry.id,reviewIds,keyId:key.id,batchId:source.batchId};
 },record.id);
 const reopened=await context.newPage();reopened.on('pageerror',e=>errors.push(e.message));
 reopened.setDefaultTimeout(60000);
 reopened.on('dialog',async dialog=>{
   const message=dialog.message();
   if(message.startsWith('Resume Synthetic pending recovery in its original assessment session and saved answer key?')||message==='Confirm the next scan is the same physical sheet as Synthetic review 2.')await dialog.accept();
   else{unexpectedDialogs.push(message);await dialog.dismiss();}
 });
 const r=id=>reopened.locator('#'+id);
 const saved=()=>reopened.evaluate(async()=> (await (await import('./src/grading-store.js')).loadGrading()).scans);
 await reopened.goto(target,{waitUntil:'domcontentloaded'});
 await reopened.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 await verifyLiveIdentity(reopened);
 await r('classroom-session').waitFor({state:'visible'});
 // The latest saved unresolved result is available directly on resumed Mark.
 await reopened.waitForFunction(id=>document.querySelector('#grading-result').dataset.scanId===id,ids.reviewIds[1]);
 await r('grading-result').waitFor({state:'visible'});
 await r('classroom-results').click();
 await r('grading-saved').selectOption(ids.reviewIds[0]);
 const card=id=>r('classroom-review').locator('[data-review-question="'+id+'"]');
 await card('MC1').locator('input').fill(valid.truth.MC1);
 await card('MC2').locator('input').fill(valid.truth.MC2);
 await card('MC1').getByRole('button',{name:'Save correction',exact:true}).click();
 await reopened.waitForFunction(()=>document.querySelector('#grading-result-status').textContent.includes('MC1 review updated'));
 assert.equal(await card('MC2').locator('input').inputValue(),valid.truth.MC2);
 await r('grading-saved').selectOption(ids.reviewIds[1]);
 assert.equal(await card('MC2').locator('input').inputValue(),'');
 await r('grading-saved').selectOption(ids.reviewIds[0]);
 assert.equal(await card('MC2').locator('input').inputValue(),valid.truth.MC2);
 const after=await saved();
 assert.equal(after.find(s=>s.id===ids.reviewIds[0]).grade.pending,1);
 assert.equal(after.find(s=>s.id===ids.reviewIds[1]).grade.pending,2);
 // End the active batch, then recover the actual pending photo directly
 // from Results; no manual template or answer-key re-selection is needed.
 await r('classroom-mark').click();
 await r('classroom-switch-assessment').click();
 await r('classroom-results').click();
 await r('grading-pending-picker').selectOption(ids.pending);
 await r('grading-pending-open').click();
 const recovered=await waitSaved(reopened,s=>s.id===ids.pending,'Original-session recovered scan');
 console.log('CP29_RECOVERY_PERSISTED '+JSON.stringify({browser:name,id:recovered.id,keyId:recovered.keyId,batchId:recovered.batchId,score:recovered.grade.score}));
 assert.equal(recovered.keyId,ids.keyId);assert.equal(recovered.batchId,ids.batchId);
 assert.equal(recovered.grade.score,12);assert.equal(recovered.grade.pending,0);
 // Exercise rescan UI and a one-shot storage failure at the browser's
 // database-open boundary. The original saved result is never modified.
 await r('classroom-results').click();
 await r('grading-saved').selectOption(ids.reviewIds[1]);
 // Rescan is an immediate result action, not buried below a potentially
 // long review list. Use a genuine pointer click (never force or dispatch).
 await r('grading-repeat').waitFor({state:'visible'});
 assert.equal(await r('grading-repeat').isEnabled(),true);
 await r('grading-repeat').click();
 await r('choose-image').waitFor({state:'visible'});
 await reopened.evaluate(()=>{
   const original=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...args){
     if(String(name).startsWith('talus-scree-mark-classroom')){
       IDBFactory.prototype.open=original;
       throw new DOMException('Injected checkpoint failure','QuotaExceededError');
     }
     return original.call(this,name,...args);
   };
 });
 const chooserEvent=reopened.waitForEvent('filechooser');await r('choose-image').click();await (await chooserEvent).setFiles(filled);
 await r('retry-checkpoint').waitFor({state:'visible',timeout:60000});
 assert.match(await r('capture-status').textContent(),/Local storage is full/);
 assert.match(await r('grading-rescan-note').textContent(),/Synthetic review 2/);
 await r('retry-checkpoint').click();
 const rescan=await waitSaved(reopened,s=>s.rescanOf===ids.reviewIds[1],'Retried rescan');
 assert.equal(rescan.keyId,ids.keyId);assert.equal(rescan.grade.score,12);
 assert.equal((await saved()).find(s=>s.id===ids.reviewIds[1]).history.length,0);
 assert.equal((await saved()).find(s=>s.id===ids.reviewIds[1]).grade.pending,2);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpectedDialogs,[]);
 console.log('CP29_REVIEW_RECOVERY '+JSON.stringify({browser:name,reviewDraftPreserved:true,otherResultUnaffected:true,resumedReview:true,pendingCornersPersisted:true,backupConflictAtomic:true,originalSessionRecovered:true,rescanAfterCheckpointFailure:true,score:recovered.grade.score}));
 if(live){
   await verifyLiveIdentity(reopened);
   assert.deepEqual(unexpectedRequests,[],'Unexpected observed network requests');
   console.log('CP29_LIVE_GUI '+JSON.stringify({browser:name,release:expectedRelease,exactBuild:true,isolatedFreshContext:true,workerScopeVerified:true,onlineGuiJourney:true,recoveryPassed:true,observedUnexpectedRequests:unexpectedRequests.length,physicalDevice:false,offlineOutageTest:false}));
 }
}finally{await browser.close();if(server&&!stopped)await server.close();}
