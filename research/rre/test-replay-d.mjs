import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const [html,engine='chromium']=process.argv.slice(2),folder=resolve('tests/acceptance/m4/fixtures'),o=JSON.parse(readFileSync(resolve(folder,'cer-oracle.json')));
const browser=await pw[engine].launch({headless:true});
try{
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:900,height:800}}),page=await context.newPage(),network=[],errors=[];
 await context.route(/^https?:\/\//,async route=>{network.push(route.request().url());await route.abort()});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(resolve(html)).href);
 await page.locator('#profile-file').setInputFiles({name:'synthetic-profile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({name:'Mock profile',revision:1,page:{width:612,height:792},components:o.components}))});
 await page.locator('#truth-file').setInputFiles({name:'mock-key.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o.answers))});
 for(const [id,fixture] of [['blank',o.blank],['photo',o.shiftedKey]]){
  await page.locator('#'+id+'-file').setInputFiles(resolve(folder,fixture.file));
  await page.waitForFunction(id=>document.getElementById(id+'-canvas').width>1,id);
  const c=page.locator('#'+id+'-canvas');await c.scrollIntoViewIfNeeded();const box=await c.boundingBox();
  for(const p of fixture.corners)await c.click({position:{x:Math.max(2,Math.min(box.width-2,p.x/fixture.width*box.width)),y:Math.max(2,Math.min(box.height-2,p.y/fixture.height*box.height))}});
 }
 await page.locator('#run').click();
 await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Comparison completed'),null,{timeout:90000});
 assert.equal(await page.locator('#results tbody tr').count(),30);
 const dl=page.waitForEvent('download');await page.locator('#export').click();const download=await dl;
 const out=JSON.parse(readFileSync(await download.path(),'utf8'));
 assert.deepEqual(Object.keys(out),['format','version','researchOnly','engines']);assert.equal(out.researchOnly,true);assert.equal(out.version,2);assert.equal(out.engines.length,4);
 for(const e of out.engines){assert.deepEqual(Object.keys(e),['name','elapsedMs','matches','heldOut','identityGate','summary']);if(e.summary){assert.deepEqual(Object.keys(e.summary),['positions','single','blank','multiple','review','compared','correct','wrong','withheld','alternativeRowEvidence']);assert.equal(e.summary.compared,30)}}
 assert.ok(out.engines.slice(0,2).some(e=>e.summary?.correct>=29&&e.summary.wrong===0),'native comparator should read controlled shifted photo');assert.ok(['candidate','unknown'].includes(out.engines[3].identityGate));assert.ok(out.engines[3].summary?.compared===30);assert.ok(out.engines[3].name.includes('not qualified'));assert.ok(!JSON.stringify(out).includes('transforms'));assert.ok(!JSON.stringify(out).includes('scores'));
 assert.deepEqual(network,[]);assert.deepEqual(errors,[]);assert.ok(!JSON.stringify(out).includes('MC1'));assert.ok(!JSON.stringify(out).includes('Mock profile'));
 await page.locator('#clear').click();assert.equal(await page.locator('#results tbody tr').count(),0);assert.ok(await page.locator('#export').isDisabled());
 console.log('PASS',engine,'standalone replay, zero HTTP requests, aggregate-only export and clear',JSON.stringify(out));
}finally{await browser.close()}
