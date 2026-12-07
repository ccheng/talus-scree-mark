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
const live=false;
const liveTarget='https://ccheng.github.io/talus-scree-mark/r8-preview/';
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
  const expected=message==='Exclude NR4 from this assessment? This area will be skipped on rediscovery.'&&expectedNr==='exclude'||expectedNr&&message.startsWith('Confirm '+expectedNr+': the printed question number, 0–9 row order, two decimals and writing boxes match.')&&message.includes('Bubble geometry passed the blank-sheet check.');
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

 const recovery=l('profile-discovery-conflicts').locator('[data-r8-alternative]');
 assert(await recovery.count()>0,'R8 recovery proposals must actually be shown');
 const rows=l('profile-blocks').locator('[data-block-kind]');
 const counts=async()=>[await l('mc-expected-count').inputValue(),await l('nr-expected-count').inputValue()];
 const layout=async()=>await l('layout-identity-summary').innerText();
 const before=await layout(),totals=await counts();
 const mc=l('profile-discovery-conflicts').locator('[data-r8-kind="mc"][data-r8-question="MC3"]');
 const mcRow=mc.first();
 assert.equal(await mc.count(),1,'Expected uniquely labelled recovery for MC3');
 if(process.argv.includes('--mirage')){
   const help=mcRow.getByRole('button',{name:'Help check this question',exact:true});assert(await help.isVisible());await help.click();
   const assist=l('mirage-assistance-panel');await assist.waitFor({state:'visible'});await assist.getByRole('button',{name:'Cancel local assistance'}).click();
   assert.match(await assist.innerText(),/Canceled/);assert.equal(await layout(),before);assert.deepEqual(await counts(),totals);
   await help.click();await page.waitForFunction(()=>document.querySelector('#mirage-assistance-panel button')?.hidden===true,null,{timeout:100000});
   assert.doesNotMatch(await assist.innerText(),/unavailable|timed out/i,'Actual assistance must finish');
   const assisted=page.locator('.r8-alternative-review');if(await assisted.count()){assert(await assisted.locator('canvas').isVisible());await assisted.getByRole('button',{name:'Cancel review'}).click();}else assert.match(await assist.innerText(),/existing mappings|several|change an existing/i);
   assert.equal(await layout(),before);assert.deepEqual(await counts(),totals);assert.equal((await snapshot()).profiles.length,0);
   console.log('MIRAGE_GUI_ASSISTANCE '+JSON.stringify({browser:name,cancelPreserved:true,localReadCompleted:true,layoutUnchanged:true}));
 }
 await mcRow.getByRole('button',{name:'Review measured alternative'}).click();
 const panel=page.locator('.r8-alternative-review');
 assert(await panel.locator('canvas').isVisible());
 assert.equal(await panel.locator('input[type=number]').inputValue(),'3');
 await panel.getByRole('button',{name:'Cancel review'}).click();
 assert.equal(await panel.count(),0);assert.equal(await layout(),before);
 await mcRow.getByRole('button',{name:'Review measured alternative'}).click();
 await panel.locator('input[type=number]').fill('1');
 await panel.getByRole('button',{name:'Check proposed mapping'}).click();
 assert(await panel.getByRole('status').filter({hasText:/already mapped/}).isVisible());
 assert.equal(await layout(),before);
 await panel.locator('input[type=number]').fill('3');
 await panel.getByRole('button',{name:'Check proposed mapping'}).click();
 assert(await panel.getByRole('button',{name:'Looks correct — confirm MC3',exact:true}).isVisible(),await panel.innerText());
 await panel.getByRole('button',{name:'Looks correct — confirm MC3',exact:true}).click();
 assert.equal(await panel.count(),0);assert.equal(await mc.count(),0);
 assert.deepEqual(await counts(),totals);
 const nr=l('profile-discovery-conflicts').locator('[data-r8-kind="nr"][data-r8-question="NR1"]');
 assert.equal(await nr.count(),1,'Expected uniquely labelled recovery for NR1');
 await nr.getByRole('button',{name:'Review measured alternative'}).click();
 assert(await panel.locator('canvas').isVisible());
 await panel.locator('input[type=number]').fill('1');
 await panel.getByRole('button',{name:'Check proposed mapping'}).click();
 assert(await panel.getByRole('button',{name:'Looks correct — confirm NR1',exact:true}).isVisible(),await panel.innerText());
 const printed=panel.locator('input[type=checkbox]');
 if(await printed.isVisible())await printed.check();
 await panel.getByRole('button',{name:'Looks correct — confirm NR1',exact:true}).click();
 assert.equal(await panel.count(),0);
 const nr1=rows.filter({has:page.locator('strong').filter({hasText:/^NR1 ·/})});
 assert.equal(await nr1.count(),1);assert.equal(await nr1.getAttribute('data-provisional-nr'),'false');
 const nr4=rows.filter({has:page.locator('strong').filter({hasText:/^Provisional · NR4 ·/})});
 assert.equal(await nr4.count(),1);
 const exclusions=l('profile-exclusions').locator('[data-exclusion]');
 const beforeExclude=await exclusions.count();
 // First cancel, then explicitly approve the actual exclusion.
 await nr4.getByRole('button',{name:'Exclude from assessment',exact:true}).click();
 assert.equal(await exclusions.count(),beforeExclude);
 assert.equal(await nr4.count(),1);
 expectedNr='exclude';
 await nr4.getByRole('button',{name:'Exclude from assessment',exact:true}).click();
 expectedNr=null;
 assert.equal(await exclusions.count(),beforeExclude+1);
 assert.equal(await nr4.count(),0);
 assert.deepEqual(await counts(),totals);
 assert.equal(await l('enroll-profile').isEnabled(),false,'An excluded keyed question cannot silently reduce expected coverage');
 assert(await l('guided-assessment-exclusions').isVisible(),'Exclusion must be accessible in normal guided review, not hidden under advanced tools');
 await exclusions.last().getByRole('button',{name:'Remove',exact:true}).click();
 assert(await l('discover-psa-page').isVisible(),'Rediscovery must be exposed after undoing exclusion');
 assert.equal(await exclusions.count(),beforeExclude);
 assert.deepEqual(await counts(),totals);
 assert.equal((await snapshot()).profiles.length,0,'Nothing is saved before explicit enrollment');
 assert.deepEqual(errors,[]);
 console.log('R8_GUI_REVIEW '+JSON.stringify({browser:name,labels:true,cancelPreserved:true,duplicateRejected:true,confirmedMC:true,confirmedNR:true,exclusionCanceled:true,exclusionExplicit:true,exclusionRemoved:true,countsPreserved:true}));
}finally{await browser.close();if(server&&!stopped)await server.close();}
