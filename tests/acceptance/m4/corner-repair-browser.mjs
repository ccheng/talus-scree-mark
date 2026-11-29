import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../m1/server.mjs';
const {chromium}=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const folder=resolve('tests/acceptance/m4/fixtures');
const oracle=JSON.parse(await readFile(resolve(folder,'numerical-oracle.json'),'utf8'));
const server=await openServer(resolve('app'));
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Deterministic worker-boundary fault injection; actual editor and UI.
 await page.addInitScript(({blank,mc})=>{
  const NativeWorker=window.Worker;let passes=0;
  window.cornerTest={calls:[],trace:[]};
  window.Worker=class extends EventTarget{
   constructor(url,opts){super();this.path=String(url);if(!/\/(omr-worker|psa-nr\/worker|psa-mc\/worker|psa-nr\/semantic-worker)\.js$/.test(this.path))return new NativeWorker(url,opts);}
   terminate(){this.closed=true;}
   postMessage(m){
    window.cornerTest.trace.push([this.path,m.type]);
    let data;
    if(this.path.endsWith('/omr-worker.js')&&m.type==='discover-layout'){
     passes++;window.cornerTest.calls.push({corners:m.corners??null});
     const corners=m.corners??blank.corners.map((p,i)=>i===3?{x:p.x+170,y:p.y-100}:p);
     data={jobId:m.jobId,result:{status:'review',corners,pagePose:'page-boundary',components:[mc],issues:[],diagnostics:[],conflictRegions:[]}};
    }else if(m.type==='init')data={id:m.id,type:'ready'};
    else if(this.path.endsWith('/psa-nr/semantic-worker.js'))data={id:m.id,type:'result',result:{status:'blocked-symbols',semantic:{sites:[{index:0,row:0,column:0,expected:0,state:'contradictory',center:[20,50],observations:[{hog:8,cnn:8}]}]}}};
    else if(this.path.endsWith('/psa-nr/worker.js'))data={id:m.id,type:'result',result:{status:'ok',proposals:passes===1?[{decision:'review',centers:[[300*2.4,140*2.4],[360*2.4,270*2.4]],completeOutlines:false}]:[]}};
    else if(this.path.endsWith('/psa-mc/worker.js'))data={id:m.id,type:'result',result:{rows:[],outlines:[],observations:[]}};
    else throw Error('Unexpected mock worker operation '+this.path+' '+m.type);
    setTimeout(()=>{if(!this.closed){const event=new MessageEvent('message',{data});this.dispatchEvent(event);this.onmessage?.(event);}},10);
   }
  };
 },{blank:oracle.blank,mc:oracle.components.find(b=>b.kind==='mc')});
 await page.goto(server.origin+projectPath+'?classroom=1');
 await page.locator('#classroom-prepare').click();
 const chooser=page.waitForEvent('filechooser');
 await page.locator('#setup-profile').click();
 await (await chooser).setFiles(resolve(folder,oracle.blank.file));
 const lock=page.locator('#profile-discovery-conflicts').getByText('Printed NR digits require review',{exact:true});
 try{await lock.waitFor({timeout:15000});}catch(e){console.log(JSON.stringify(await page.evaluate(()=>({trace:window.cornerTest,editor:document.querySelector('#editor-status')?.textContent,discovery:document.querySelector('#discovery-status')?.textContent,conflicts:document.querySelector('#profile-discovery-conflicts')?.textContent,body:document.body.innerText.slice(0,2500)}))),errors);throw e;}
 const reset=page.locator('#reset-blank-corners'),apply=page.locator('#apply-blank-corners'),cancel=page.locator('#cancel-blank-corners');
 const canvas=page.locator('#profile-canvas'),pan=page.locator('#editor-pan');
 await pan.click();assert.equal(await pan.getAttribute('aria-pressed'),'true');
 await reset.click();assert.equal(await pan.getAttribute('aria-pressed'),'false');assert.equal(await apply.isEnabled(),true);assert.equal(await cancel.isVisible(),true);
 await cancel.click();await lock.waitFor();assert.equal(await pan.getAttribute('aria-pressed'),'true');
 await reset.click();await page.locator('#blank-corner-target-select').selectOption('3');
 const tap=async(p)=>{await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await canvas.tap({position:{x:Math.max(1,Math.min(box.width-1,p.x/oracle.blank.width*box.width)),y:Math.max(1,Math.min(box.height-1,p.y/oracle.blank.height*box.height))}});};
 await tap(oracle.blank.corners[3]);
 await apply.click();
 await page.waitForFunction(()=>window.cornerTest.calls.length===2&&document.querySelector('#discovery-status').dataset.status!=='processing',null,{timeout:60000});
 const calls=await page.evaluate(()=>window.cornerTest.calls);
 assert.equal(calls[0].corners,null);assert.equal(calls[1].corners.length,4);
 assert.ok(Math.hypot(calls[1].corners[3].x-oracle.blank.corners[3].x,calls[1].corners[3].y-oracle.blank.corners[3].y)<12);
 // With no second-pass NR detections, this recovery row can only be the carried warning.
 try{await page.locator('#profile-discovery-conflicts').getByText('Numerical-response question needs a grid.',{exact:true}).waitFor({timeout:5000});}catch(e){console.log(JSON.stringify(await page.evaluate(()=>({trace:window.cornerTest,discovery:document.querySelector('#discovery-status')?.textContent,conflicts:document.querySelector('#profile-discovery-conflicts')?.textContent,save:document.querySelector('#template-save-status')?.textContent}))),errors);throw e;}
 const numberReview=page.locator('#profile-blocks').getByRole('button',{name:'Confirm displayed numbers',exact:true});
 if(await numberReview.count())await numberReview.first().click();
 assert.match(await page.locator('#template-save-status').textContent(),/unresolved discovery region/);
 assert.equal(await page.locator('#enroll-profile').isEnabled(),false);
 await reset.click();await page.locator('#replace-blank-corners').click();assert.equal(await apply.isEnabled(),false);
 for(const p of oracle.blank.corners)await tap(p);
 assert.equal(await apply.isEnabled(),true);await cancel.click();
 assert.equal(await page.locator('#enroll-profile').isEnabled(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS semantic lock does not block corner correction; cancel preserves lock and pan; single-corner replacement and four-point reset; fresh discovery and unresolved-region safety');
 await context.close();
}finally{await browser.close();await server.close();}
