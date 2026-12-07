// Actual GUI paired authoring discovery, no injected discovery decisions.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright'),browser=await PW[process.env.CP29_BROWSER].launch({headless:true});
const folder=resolve('tests/acceptance/m4/fixtures'),manifest=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8')),fixture=manifest.find(m=>m.family==='fresh-2');
async function arm(dir,ita){
 const server=await openServer(resolve(dir)),context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow',acceptDownloads:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(120000);
 const l=id=>page.locator('#'+id);
 try{
  await page.goto(server.origin+projectPath);await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent));
  await l('classroom-prepare').click();const picker=page.waitForEvent('filechooser');await l('setup-profile').click();await (await picker).setFiles(resolve(folder,fixture.blank.file));
  await l('profile-editor').waitFor({state:'visible'});await l('profile-name').fill('ITA workload');await l('mc-expected-count').fill('8');await l('nr-expected-count').fill('4');
  const start=Date.now();await l('guided-find-responses').click();
  await page.waitForFunction(()=>['proposed','review','manual-review'].includes(document.querySelector('#discovery-status').dataset.status),null,{timeout:180000});
  const elapsed=Date.now()-start;
  const queue=l('profile-discovery-conflicts'),all=queue.locator('[data-r8-alternative]');
  const snapshot=async()=>({alternatives:await all.count(),mc:await queue.locator('[data-r8-kind=mc]').count(),nr:await queue.locator('[data-r8-kind=nr]').count(),numberReviews:await l('profile-blocks').getByRole('button',{name:'Review printed numbers'}).count(),nrReviews:await l('profile-blocks').getByRole('button',{name:'Review NR grid'}).count(),coverage:await l('layout-identity-summary').innerText()});
  const before=await snapshot();
  const dl=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');const download=await dl,diagnostic=JSON.parse(await readFile(await download.path(),'utf8'));
  if(ita){assert(diagnostic.discovery?.r8?.ita?.readCount>0,JSON.stringify(diagnostic.discovery?.r8));assert(!diagnostic.discovery.r8.ita.ocrFailure);assert.equal(diagnostic.discovery.r8.ita.remainingAlternatives,before.alternatives);}
  const candidate=queue.locator('[data-r8-kind=mc][data-r8-question=MC3]');
  assert.equal(await candidate.count(),1,'Nonvacuous comparison test requires existing MC3 alternative');
  const action=ita?/Compare bubble positions|Check missing bubble/:/Review measured alternative/;
  await candidate.getByRole('button',{name:action}).click();const panel=page.locator('.r8-alternative-review');
  assert(await panel.getByRole('button',{name:'Looks correct — confirm MC3'}).isVisible(),await panel.innerText());
  if(ita){assert.equal(await panel.locator('canvas').count(),2);assert(await panel.getByText('Current bubble positions',{exact:true}).isVisible());assert(await panel.getByText('Proposed bubble positions',{exact:true}).isVisible());}
  await panel.getByRole('button',{name:'Cancel review'}).click();assert.deepEqual(await snapshot(),before);
  await candidate.getByRole('button',{name:action}).click();
  await panel.locator('input[type=number]').fill('1');
  if(!ita)await panel.getByRole('button',{name:'Check proposed mapping'}).click();
  assert(await panel.getByRole('status').filter({hasText:/already mapped/}).isVisible());
  await panel.locator('input[type=number]').fill('3');
  if(!ita)await panel.getByRole('button',{name:'Check proposed mapping'}).click();
  assert(await panel.getByRole('button',{name:'Looks correct — confirm MC3'}).isVisible(),await panel.innerText());
  await panel.getByRole('button',{name:'Looks correct — confirm MC3'}).click();
  assert.equal(await panel.count(),0);assert.deepEqual(errors,[]);
  assert.equal(await l('mc-expected-count').inputValue(),'8');assert.equal(await l('nr-expected-count').inputValue(),'4');
  return {before,after:await snapshot(),elapsed,diagnostic:ita?diagnostic.discovery.r8.ita:null,comparisonTested:true};
 }finally{await context.close();await server.close();}
}
try{const baseline=await arm(process.argv[2],false),ita=await arm(process.argv[3],true);console.log('ITA_WORKLOAD '+JSON.stringify({browser:process.env.CP29_BROWSER,baseline,ita,delta:{alternatives:ita.before.alternatives-baseline.before.alternatives,numberReviews:ita.before.numberReviews-baseline.before.numberReviews},scope:'one frozen mixed synthetic GUI fixture; initial review opportunities and explicit correction path, not teacher time'}));assert(ita.before.alternatives<=baseline.before.alternatives);assert.equal(ita.before.coverage,baseline.before.coverage);}finally{await browser.close();}
