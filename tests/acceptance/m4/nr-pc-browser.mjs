import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../m1/server.mjs';
const {chromium}=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const folder=resolve('tests/acceptance/m4/fixtures');
const profile=JSON.parse(await readFile(resolve(folder,'akr-profile.json'),'utf8'));
const oracle=JSON.parse(await readFile(resolve(folder,'numerical-oracle.json'),'utf8'));
const bad=structuredClone(profile);
bad.id='pc-enrollment-invalid';bad.name='PC displaced NR';
delete bad.semanticReferences;delete bad.printedLandmarks;
const b=bad.components.find(b=>b.items.some(i=>i.id==='NR4'));
for(const item of b.items){item.bounds.x+=8;for(const slot of item.slots)for(const c of slot.choices){c.x+=8;c.provenance='inferred';}}
b.bounds.x+=8;
const server=await openServer(resolve('app')),target=server.origin+projectPath+'?classroom=1';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const Native=window.Worker;window.pcRequests=[];
  window.Worker=class extends Native{
   constructor(url,opts){super(url,opts);this.pcPath=String(url)}
   postMessage(m,...args){if(this.pcPath.endsWith('/psa-nr/semantic-worker.js')&&m.type==='discover')window.pcRequests.push({anchors:m.anchors??null,width:m.width,height:m.height});return super.postMessage(m,...args)}
  };
 });
 await page.goto(target);
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()));
 await page.evaluate(async p=>{await (await import('./src/profile-store.js')).saveProfile(p)},bad);
 await page.reload();
 await page.waitForFunction(id=>[...document.querySelector('#profile-selector').options].some(o=>o.value===id+'@1'),bad.id);
 await page.locator('#classroom-mark').click();
 await page.locator('#profile-selector').selectOption(bad.id+'@1');
 await page.locator('#profile-advanced summary').click();
 const chooser=page.waitForEvent('filechooser');await page.locator('#revise-profile').click();
 await (await chooser).setFiles(resolve(folder,oracle.blank.file));
 const save=page.locator('#enroll-profile'),status=page.locator('#template-save-status');
 await page.waitForFunction(()=>!document.querySelector('#enroll-profile').disabled&&!document.querySelector('#profile-editor').hidden);
 await save.click();
 await page.waitForFunction(()=>document.querySelector('#template-save-status').textContent.includes('does not yet match'));
 assert.match(await status.textContent(),/NR4/);
 // A subsequent status refresh must not hide the enrollment failure.
 await page.locator('#profile-name').fill('PC displaced NR renamed');
 assert.match(await status.textContent(),/NR4/);
 assert.equal(await page.locator('#profile-editor').isVisible(),true);
 const refit=page.locator('#refit-enrollment-nr');await refit.waitFor();await refit.click();
 await page.waitForFunction(()=>window.pcRequests.length===1,null,{timeout:30000});
 assert.equal((await page.evaluate(()=>window.pcRequests[0])).anchors,null);
 // Cancel the actual worker; no mapping is silently committed by the refit.
 await page.locator('#cancel-block-edit').click();
 assert.equal(await page.locator('#profile-editor').isVisible(),true);
 assert.match(await status.textContent(),/NR4/);
 assert.deepEqual(errors,[]);
 console.log('PASS enrollment failure persists, names failed NR, and refit invokes semantic bounded recovery; cancel preserves draft');
 await context.close();
}finally{await browser.close();await server.close();}
