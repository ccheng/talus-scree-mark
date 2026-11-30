import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const browserName=process.env.CER_BROWSER||'chromium';
const folder=resolve('tests/acceptance/m4/fixtures');
const oracle=JSON.parse(await readFile(resolve(folder,'cer-oracle.json'),'utf8'));
const server=await openServer(resolve('app'));
const browser=await PW[browserName].launch({headless:true});
const target=server.origin+projectPath+'?classroom=1';
const check=(cond,msg)=>assert.ok(cond,msg);
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Teacher verification of known synthetic printed symbols, not automatic acceptance.
 let digitPrompts=0,visualReviews=0;
 page.on('dialog',async d=>{if(d.type()==='prompt'){digitPrompts++;await d.dismiss();}else await d.accept();});
 // Fault injection only at initial WHOLE-PAGE discovery. No saved profile is seeded.
 // The actual local semantic worker, image metrology, enrollment, key reader and
 // completed-sheet reader are not replaced. This deterministically exercises
 // two missed blocks and one geometrically inaccurate proposed block.
 const initial=structuredClone(oracle.components.filter(b=>!['numeric-1','numeric-2'].includes(b.id)));
 // Reproduce a confidently wrong printed-number claim from the PO's screenshot.
 const bad=initial.find(b=>b.id==='numeric-4');bad.bounds.x+=7;
 for(const item of bad.items){item.bounds.x+=7;for(const slot of item.slots)for(const c of slot.choices){c.x+=7;c.provenance='inferred';}}
 await page.addInitScript(({initial,blank})=>{
  const Native=window.Worker;window.cer={requests:[],results:[],reads:0,discovery:0};
  window.Worker=class extends EventTarget{
   constructor(url,opts){super();this.path=String(url);this.native=new Native(url,opts);this.native.addEventListener('message',e=>this.deliver(e.data));this.native.addEventListener('error',e=>{this.dispatchEvent(new Event('error'));this.onerror?.(e);});}
   deliver(data){if(this.closed)return;if(this.path.endsWith('/omr-worker.js')&&data?.result?.registration)window.cer.readResult={status:data.result.status,reasons:data.result.registration.reasons,geometry:data.result.registration.geometry?.blocks?.map(b=>({id:b.id,verified:b.verified,supported:b.supported,checked:b.checked})),guided:data.result.registration.diagnostics?.guidedRecovery,content:data.result.registration.diagnostics?.contentRecovery?.map(c=>({supported:c.supported,witnesses:c.witnesses,parameters:c.parameters})),items:data.result.items?.map(i=>({id:i.id,status:i.status,rawText:i.rawText,review:i.review}))};if(this.path.endsWith('/psa-nr/semantic-worker.js')&&data.type==='result')window.cer.results.push({status:data.result?.status,draft:!!data.result?.structuralDraft,geometry:data.result?.geometry?.status});const e=new MessageEvent('message',{data});this.dispatchEvent(e);this.onmessage?.(e);}
   terminate(){this.closed=true;this.native.terminate();}
   postMessage(m,...args){
    const path=this.path;
    if(path.endsWith('/omr-worker.js')&&m.type==='discover-layout'){
     window.cer.discovery++;
     const diagnostics=initial.flatMap(b=>b.kind==='mc'?b.items.map(i=>({id:b.id,row:i.id,decision:'confirmed',number:i.id==='MC2'?15:Number(i.id.slice(2))})):[{id:b.id,numberSuggestion:Number(b.items[0].id.slice(2))}]);
     setTimeout(()=>this.deliver({jobId:m.jobId,result:{status:'proposed',pagePose:'page-boundary',corners:blank.corners,components:initial,issues:[],diagnostics,conflictRegions:[]}}),0);return;
    }
    if(/\/psa-(mc|nr)\/worker\.js$/.test(path)&&m.type==='init'){setTimeout(()=>this.deliver({id:m.id,type:'ready'}),0);return;}
    if(/\/psa-(mc|nr)\/worker\.js$/.test(path)&&m.type==='discover'&&m.width>1000){setTimeout(()=>this.deliver({id:m.id,type:'result',result:{status:'ok',proposals:[],rows:[],observations:[],outlines:[]}}),0);return;}
    if(path.endsWith('/psa-nr/semantic-worker.js')&&m.type==='discover')window.cer.requests.push({anchors:m.anchors??null,width:m.width,height:m.height,peerCount:m.peers?.length??0});
    if(path.endsWith('/omr-worker.js')&&m.type==='read-profile')window.cer.reads++;
    return this.native.postMessage(m,...args);
   }
  };
 },{initial,blank:oracle.blank});
 await page.goto(target);
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:60000});
 await page.locator('#classroom-prepare').click();
 const chooser=page.waitForEvent('filechooser');await page.locator('#setup-profile').click();await (await chooser).setFiles(resolve(folder,oracle.blank.file));
 await page.waitForFunction(()=>document.querySelector('#discovery-status').dataset.status!=='processing'&&document.querySelectorAll('#profile-blocks > li').length===4,null,{timeout:60000});
 const save=page.locator('#enroll-profile'),status=page.locator('#template-save-status'),canvas=page.locator('#profile-canvas');
 const rows=page.locator('#profile-blocks > li');
 const log=async msg=>console.log(browserName,msg,await status.textContent(),await page.locator('#nr-fit-status').textContent());
 const confirmNumbers=async()=>{const batch=page.locator('#review-all-numbers');if(await batch.isVisible())await batch.click();const buttons=page.locator('#profile-blocks').getByRole('button',{name:'Confirm displayed numbers',exact:true});while(await buttons.count())await buttons.first().click();};
 await page.locator('#profile-name').fill('CER fresh classroom assessment');
 await page.locator('#mc-expected-count').fill('14');
 await page.locator('#nr-expected-count').fill('4');
 assert.match(await page.locator('#layout-identity-summary').textContent(),/NR: 2\/4 mapped/);
 assert.match(await page.locator('#layout-identity-summary').textContent(),/Missing NR1, NR2/);
 const summary=page.locator('#layout-identity-summary');
 assert.equal(await save.isEnabled(),false);
 assert.equal(await page.locator('#profile-blocks').getByRole('button',{name:'Renumber block',exact:true}).count(),0);
 if(/Missing MC2/.test(await summary.textContent())){
  assert.match(await summary.textContent(),/Unexpected MC15/);
  const suggestion=page.locator('#suggest-question-number');await suggestion.waitFor();await suggestion.click();
 }else{
  assert.match(await summary.textContent(),/MC: 14\/14 mapped/);
  assert.ok(await page.getByRole('button',{name:'Confirm displayed numbers',exact:true}).count() || await page.locator('#review-all-numbers').isVisible(),'OCR conflict must remain a teacher review');
 }
 assert.doesNotMatch(await summary.textContent(),/Missing MC2|Unexpected MC15/);
 console.log('PASS 14 mapped but wrong question identity detected and explicitly corrected');
 if(await page.locator('#review-discovery').isVisible())await page.locator('#review-discovery').click();
 await confirmNumbers();
 // Correct NR3 was allocated by printed suggestion; NR4's initial mapping is deliberately shifted.
 const details=page.locator('#profile-block-options').locator('..');
 await details.evaluate(el=>{el.open=true});
 const setBox=async(b)=>{
  await details.evaluate(el=>{el.open=true;const a=el.querySelector('#advanced-layout-options');if(a)a.open=true;const d=el.querySelector('#region-coordinate-details');if(d)d.open=true});
  for(const [k,v] of Object.entries(b))await page.locator('#region-'+k).fill(String(v));
  await page.locator('#preview-region').click();
 };
 const bbox=b=>{const x=b.bounds.x-1,y=b.writingBoxes[0].y-13,right=b.bounds.x+b.bounds.width+1,bottom=b.bounds.y+b.bounds.height+1;return{x,y,width:right-x,height:bottom-y};};
 const waitFit=async()=>{await page.waitForFunction(()=>!document.querySelector('#nr-fit-status').textContent.includes('Searching for the printed grid'),null,{timeout:60000});};
 const confirmGrid=async(expected)=>{
  await waitFit();
  const localRows=async(name)=>{const rows=page.locator('#profile-discovery-conflicts > li').filter({has:page.getByRole('button',{name,exact:true})});for(const row of await rows.all()){const x=Number(await row.getAttribute('data-region-x')),w=Number(await row.getAttribute('data-region-width'));if(expected&&Math.abs(x+w/2-(expected.bounds.x+expected.bounds.width/2))<expected.bounds.width*.5)return row;}return null;};
  const lockRow=await localRows('Review printed digits');
  const locks=lockRow?.getByRole('button',{name:'Review printed digits',exact:true});
  if(locks&&await locks.count()){
   visualReviews++;assert.equal(await page.getByRole('button',{name:'Show conflicting digits',exact:true}).count(),0);
   await locks.first().click();
   const panel=page.locator('.printed-nr-review:visible');assert.equal(await panel.count(),1);assert.ok(await panel.locator('canvas').isVisible());
   await panel.getByRole('button',{name:'Does not match / cancel'}).click();assert.ok(await locks.first().isVisible());
   await locks.first().click();await panel.getByRole('button',{name:'Printed grid matches 0–9',exact:true}).click();
   const target=await localRows('Review recovered NR grid');
   if(target)await target.getByRole('button',{name:'Review recovered NR grid',exact:true}).click();
   else if(!(await page.locator('#accept-nr-fit').isVisible())&&!(await page.locator('#nr-fit-status').textContent()).includes('42'))throw Error('Real semantic review did not retain a recoverable grid: '+JSON.stringify(await page.evaluate(()=>window.cer)));
  }
  const accept=page.locator('#accept-nr-fit'),confirm=page.locator('#confirm-block');
  assert.equal(Number(await accept.isVisible())+Number(await confirm.isVisible()),1,'exactly one confirmation action while reviewing NR');
  if(await accept.isVisible())await accept.click();else await confirm.click();
  assert.equal(await page.locator('#cell-selector option').count(),0,'one confirmation commits grid and closes edit: '+await page.locator('#block-confirm-status').textContent());
  assert.equal(await accept.isVisible(),false);assert.equal(await confirm.isVisible(),false);
  await confirmNumbers();
 };
 // OCR may find missing labels and surface genuine hard printed-digit locks
 // earlier than the baseline. Resolve them explicitly before the manual
 // rectangle and four-tap fallback exercises. No lock is bypassed.
 for(let k=0;k<4;k++){
   const locks=page.getByRole('button',{name:'Review printed digits',exact:true});
   if(!await locks.count())break;
   await locks.first().click();
   const panel=page.locator('.printed-nr-review:visible');assert.equal(await panel.count(),1);
   await panel.getByRole('button',{name:'Printed grid matches 0–9',exact:true}).click();
 }
 await page.locator('#block-kind').selectOption('nr');
 // Bounded recovery from a teacher-supplied rectangle.
 const nr1=oracle.components.find(b=>b.id==='numeric-1');
 await setBox(bbox(nr1));await page.locator('#item-start').fill('1');
 await page.locator('#fit-nr-grid').click();await confirmGrid(nr1);
 check((await rows.allTextContents()).some(s=>s.includes('NR1 · Numerical response')),'NR1 must be authored from a box');
 // Four approximate taps with zoom and a temporary pan. Actual touch events.
 const nr2=oracle.components.find(b=>b.id==='numeric-2');
 await details.evaluate(el=>el.open=true);
 await setBox(bbox(nr2));await page.locator('#item-start').fill('2');
 await page.locator('#editor-zoom-in').click();
 await page.locator('#editor-pan').click();
 await page.locator('#anchor-nr-grid').click();
 assert.equal(await page.locator('#editor-pan').getAttribute('aria-pressed'),'false');
 const tap=async(p)=>{
  await canvas.evaluate((el,point)=>{const v=el.parentElement;v.scrollLeft=Math.max(0,point.x/612*el.clientWidth-v.clientWidth/2);},p);
  const box=await canvas.boundingBox(),view=await page.evaluate(()=>innerWidth);
  const px=p.x/612*box.width,py=p.y/792*box.height;
  await page.evaluate(y=>window.scrollBy(0,y-innerHeight/2),box.y+py);
  const now=await canvas.boundingBox();check(now.x+px>0&&now.x+px<view,'tap visible horizontally');
  await canvas.tap({position:{x:px,y:py}});
 };
 const cell=(c,s)=>nr2.items[0].slots[c].choices.find(p=>p.symbol===s);
 const anchors=[cell(0,'0'),cell(3,'0'),cell(0,'9'),cell(1,'.')].map((p,i)=>({x:p.x+[3,-3,3,-2][i],y:p.y+[-2,2,3,-2][i]}));
 for(let i=0;i<anchors.length;i++){
  await tap(anchors[i]);
  if(i<3)await page.waitForFunction(n=>document.querySelector('#nr-tap-prompt').textContent.includes('Tap '+n+' of 4'),i+2);
 }
 try{await page.waitForFunction(()=>window.cer.requests.some(r=>r.anchors?.length===4),null,{timeout:30000});}catch(error){console.log('Four-tap regression diagnostics',await page.locator('#nr-fit-status').textContent(),await page.locator('#nr-tap-prompt').textContent(),await page.locator('#template-save-status').textContent(),JSON.stringify(await page.evaluate(()=>window.cer)));throw error;}
 await confirmGrid(nr2);
 check((await rows.allTextContents()).some(s=>s.includes('NR2 · Numerical response')),'NR2 must be authored after four taps');
 await page.locator('#editor-zoom-out').click();
 await confirmNumbers();
 await log('Before failed enrollment');
 await save.click();
 await page.waitForFunction(()=>document.querySelector('#template-save-status').textContent.includes('does not yet match'),null,{timeout:30000});
 assert.match(await status.textContent(),/NR4/);
 assert.match(await page.locator('#enrollment-diagnostics').textContent(),/NR4: \d+\/42 printed outlines supported/);
 assert.equal(await page.locator('#export-template-diagnostics').isVisible(),true);
 await page.locator('#profile-name').fill('CER verified classroom assessment');
 assert.match(await status.textContent(),/NR4/);
 // Targeted refit must actually repair the template, not just start a worker.
 const refit=page.locator('#refit-enrollment-nr');await refit.click();await confirmGrid(oracle.components.find(b=>b.id==='numeric-4'));
 await log('After refit');
 await confirmNumbers();
 await page.waitForFunction(()=>!document.querySelector('#enroll-profile').disabled,null,{timeout:30000});
 await save.click();
 const keyPanel=page.locator('#grading-key-panel');await keyPanel.waitFor({timeout:30000});
 const inputs=page.locator('#grading-key-inputs [name]');
 assert.equal(await inputs.count(),18);
 assert.deepEqual(await inputs.evaluateAll(els=>els.map(e=>e.name)),[...Array.from({length:14},(_,i)=>'MC'+(i+1)),...Array.from({length:4},(_,i)=>'NR'+(i+1))]);
 const profile=await page.evaluate(async()=>{const p=await(await import('./src/profile-store.js')).listProfiles({allRevisions:true});return p.find(q=>q.name==='CER verified classroom assessment')});
 assert.equal(profile.components.flatMap(b=>b.items).length,18);
 // Check actual enrolled NR positions against fixture truth, not just overlay count.
 let errorsGeometry=[];
 for(const b of profile.components.filter(b=>b.kind==='nr'))for(const item of b.items){
  const truth=oracle.components.flatMap(b=>b.items).find(i=>i.id===item.id);
  assert.equal(item.slots.flatMap(s=>s.choices).length,42);
  for(const [c,s] of item.slots.entries())for(const p of s.choices){
   const t=truth.slots[c].choices.find(x=>x.symbol===p.symbol);
   const center=Math.hypot(p.x-t.x,p.y-t.y),radius=Math.abs(p.radius-t.radius);
   if(center>=2||radius>=1.6)errorsGeometry.push({id:item.id,column:c,symbol:p.symbol,p,t,center,radius});
  }
 }
 console.log('CER geometry',JSON.stringify(errorsGeometry),'worker',JSON.stringify(await page.evaluate(()=>window.cer)));
 assert.equal(errorsGeometry.length,0,'enrolled geometry outside tolerance');
 console.log('PASS fresh 18-question authoring, real rectangle and four-tap recovery, persistent failed enrollment and successful re-enrollment');
 await page.locator('#classroom-key-photo').setInputFiles(resolve(folder,oracle.localKey.file));
 try{await page.waitForFunction(()=>/suggested answers|Key not registered|could not be read|timed out|stale photograph|layout registered/.test(document.querySelector('#grading-status').textContent),null,{timeout:50000});}catch(e){console.log('CER key wait diagnostic',await page.locator('#grading-status').textContent(),errors,JSON.stringify(await page.evaluate(()=>window.cer)));throw e;}
 console.log('CER key registration',await page.locator('#grading-status').textContent(),await page.locator('#classroom-key-details').textContent(),JSON.stringify(await page.evaluate(()=>window.cer.readResult)),errors);
 assert.match(await page.locator('#grading-status').textContent(),/suggested answers/);
 const downloading=page.waitForEvent('download');await page.locator('#download-key-registration').click();const report=JSON.parse(await readFile(await (await downloading).path(),'utf8'));assert.ok(['content-fit','guided-content-fit'].includes(report.registration.cornerPath),report.registration.cornerPath);assert.equal(report.stage,'key');assert.equal(report.registration.status,'registered');assert.ok(!JSON.stringify(report).includes('pixels'));
 let suggestions=0;
 for(const [id,answer] of Object.entries(oracle.answers)){
  const field=page.locator('#grading-key-inputs [name="'+id+'"]'),actual=await field.inputValue();
  if(actual&&actual!=='Unkeyed'){assert.equal(actual,answer,id);suggestions++;}
  else if(id.startsWith('MC'))await field.selectOption(answer);else await field.fill(answer);
 }
 check(suggestions>=14,'At least 14 exact key suggestions; got '+suggestions);
 await keyPanel.locator('button[type=submit]').click();
 await page.locator('#scan-completed').waitFor();await page.locator('#scan-completed').click();
 const marked=page.waitForEvent('filechooser');await page.locator('#choose-image').click();await (await marked).setFiles(resolve(folder,oracle.student.file));
 try{await page.waitForFunction(()=>['read','retake','error'].includes(document.querySelector('#recognition-status').dataset.status),null,{timeout:50000});}catch(e){console.log('CER scan wait',await page.locator('#capture-status').textContent(),await page.locator('#recognition-status').textContent(),await page.locator('#grading-status').textContent(),errors,JSON.stringify(await page.evaluate(()=>window.cer)));throw e;}
 console.log('CER scan registration',await page.locator('#recognition-status').textContent(),await page.locator('#capture-status').textContent(),JSON.stringify(await page.evaluate(()=>window.cer.readResult)),errors);
 assert.equal(await page.locator('#recognition-status').getAttribute('data-status'),'read');
 await page.waitForFunction(()=>document.querySelector('#grading-score').textContent.includes('/18'),null,{timeout:30000});
 const score=await page.locator('#grading-score').textContent();
 console.log('CER key suggestions',suggestions,'score',score);
 assert.match(score,/^18\/18 .*0 pending/);
 assert.deepEqual(await page.locator('#grading-item option').evaluateAll(els=>els.map(e=>e.value)),[...Array.from({length:14},(_,i)=>'MC'+(i+1)),...Array.from({length:4},(_,i)=>'NR'+(i+1))]);
 // The journal must be committed before recognition and the final source
 // photograph must survive the real IndexedDB transaction/reopen.
 await page.waitForFunction(()=>document.querySelector('#grading-label').textContent.includes('Saved locally'),null,{timeout:30000});
 const stored=await page.evaluate(async()=>{
   const store=await import('./src/grading-store.js'),{scans}=await store.loadGrading();
   const scan=scans[0],bytes=scan?.photo?new Uint8Array(await scan.photo.arrayBuffer()):null;
   return {count:scans.length,grade:scan?.grade,photoType:scan?.photo?.type,photoSize:scan?.photo?.size,signature:bytes?[...bytes.slice(0,8)]:null};
 });
 assert.equal(stored.count,1);assert.equal(stored.grade.score,18);assert.equal(stored.photoType,'image/png');assert.ok(stored.photoSize>10000);assert.deepEqual(stored.signature,[137,80,78,71,13,10,26,10]);
 const peerRequests=await page.evaluate(()=>window.cer.requests.filter(r=>r.peerCount>0).length);
 assert.ok(peerRequests>=1,'actual worker receives same-sheet reference crops');
 console.log('SGI teacher interventions',JSON.stringify({digitPrompts,visualReviews,peerRequests}));
 await page.reload();
 const reopened=await page.evaluate(async()=>{const {scans}=await(await import('./src/grading-store.js')).loadGrading();return {score:scans[0]?.grade.score,size:scans[0]?.photo?.size};});
 assert.equal(reopened.score,18);assert.equal(reopened.size,stored.photoSize);
 assert.equal(digitPrompts,0,'no digit-by-digit modal prompts');assert.ok(visualReviews<=3,'at most one visual review per recovered grid');
 assert.deepEqual(errors,[]);
 console.log('PASS photographed key, saved key, completed-sheet grading and durable PNG journal across reopen');
 await context.close();
}finally{await browser.close();await server.close();}
