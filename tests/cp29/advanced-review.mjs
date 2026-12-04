// Deterministic browser regression for the exact blocked-digit UI state.
 // Inject only the discovery boundary stimulus; the real editor, review handler,
 // crop rasterization and save guards are unchanged. Not a recognition test.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium',app=resolve(process.argv[2]||'app');
const folder=resolve('tests/acceptance/m4/fixtures');
const fixture=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8')).find(f=>f.family==='fresh-2');
const block=fixture.components.filter(b=>b.kind==='nr')[2],site=block.items[0].slots[0].choices.find(c=>c.symbol==='8');
const blocked={semanticBlocked:true,hard:true,reason:'blocked-uncertain',region:block.bounds,sites:[{column:0,row:8,expected:8,state:'uncertain',x:site.x,y:site.y,observations:[]}]};
const server=await openServer(app),browser=await PW[name].launch({headless:true});
try{
 const source=await readFile(resolve(app,'src/cp29/discovery.js'),'utf8');
 assert(source.includes('export function reconcileCandidateRegions('));
 server.override.set('src/cp29/discovery.js',source.replace('export function reconcileCandidateRegions(','function originalReconcile(')+
 '\nexport function reconcileCandidateRegions(initial,proposals,page,exclusions,onBlocked){const q=originalReconcile(initial,proposals,page,exclusions,onBlocked);onBlocked('+JSON.stringify(blocked)+');return q;}');
 for(const mode of ['advanced','classroom']){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(60000);
   await page.goto(server.origin+projectPath+(mode==='advanced'?'?classroom=0&cp29=preview':'?classroom=1&cp29=preview'));
   if(mode==='classroom')await page.locator('#classroom-prepare').click();
   const pending=page.waitForEvent('filechooser');await page.locator('#setup-profile').click();await (await pending).setFiles(resolve(folder,fixture.blank.file));
   if(mode==='classroom'){
    await page.locator('#mc-expected-count').fill('8');
    await page.locator('#nr-expected-count').fill('4');
    await page.locator('#guided-find-responses').click();
   }
   await page.waitForFunction(()=>['proposed','review','manual-review','needs-corners'].includes(document.querySelector('#discovery-status').dataset.status),null,{timeout:120000}).catch(async error=>{
    const status=await page.locator('#discovery-status').textContent();
    throw Error('Printed-review discovery failed in '+mode+': '+status+'; page errors: '+JSON.stringify(errors),{cause:error});
   });
   assert.deepEqual(errors,[],'No exceptions during '+mode+' discovery');
   const row=page.locator('#profile-discovery-conflicts li').filter({hasText:'Printed NR digits require review'}).first();
   await row.waitFor({state:'visible'});
   assert.equal(await page.locator('#enroll-profile').isEnabled(),false);
   await row.getByRole('button',{name:'Review printed digits',exact:true}).click();
   const panel=row.locator('.printed-nr-review');await panel.waitFor({state:'visible'});
   const crop=panel.locator('canvas');assert(await crop.isVisible());
   const size=await crop.evaluate(c=>({width:c.width,height:c.height,display:c.getBoundingClientRect().width,nonwhite:c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v<150)}));
   assert(size.width>100&&size.height>100&&size.display>100&&size.nonwhite);
   await panel.getByRole('button',{name:'Does not match / cancel',exact:true}).click();assert.equal(await panel.isVisible(),false);
   assert.equal(await page.locator('#enroll-profile').isEnabled(),false);
   await row.getByRole('button',{name:'Review printed digits',exact:true}).click();
   await panel.getByRole('button',{name:'Printed grid matches 0–9',exact:true}).click();
   await panel.waitFor({state:'hidden'});
   // Deliberately expect one more question than the fixture contains:
   // the UI must provide a recovery entry without fabricating a mapping.
   await page.locator('#nr-expected-count').fill('5');
   const locate=page.getByRole('button',{name:'Locate NR5',exact:true});
   await locate.waitFor({state:'visible'});await locate.click();
   assert.equal(await page.locator('#item-start').inputValue(),'5');
   assert.equal(await page.locator('#block-kind').inputValue(),'nr');
   assert.equal(await page.locator('#missing-nr-prompt').isVisible(),true);
   assert.equal(await page.locator('#enroll-profile').isEnabled(),false);
   await page.locator('#cancel-block-edit').click();
   assert.equal(await page.locator('#missing-nr-prompt').isVisible(),false);
   assert.equal(await locate.isEnabled(),true);
   // An unfinished edit may not be overwritten by a different block action.
   const mc=page.locator('#profile-blocks [data-block-kind=mc]').first();
   if(mode==='classroom')await mc.locator(':scope > details > summary').click();
   await mc.getByRole('button',{name:'Edit block',exact:true}).click();
   await mc.getByRole('button',{name:'Edit numbering and symbols',exact:true}).click();
   assert.equal(await page.locator('#block-mapping').isVisible(),false);
   assert.match(await mc.innerText(),/Finish or cancel the current edit first/);
   await page.locator('#cancel-block-edit').click();
   assert.deepEqual(errors,[]);
   console.log('CP29_PRINTED_REVIEW '+JSON.stringify({browser:name,mode,crop:size,opened:true,cancelPreservedLock:true,confirmed:true}));
  }finally{await context.close();}
 }
}finally{await browser.close();await server.close();}
