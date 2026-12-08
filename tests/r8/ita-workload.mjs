// Actual GUI paired authoring discovery, no injected discovery decisions.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {project,invertProjective} from '../../app/src/projective.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright'),browser=await PW[process.env.CP29_BROWSER].launch({headless:true});
const folder=resolve('tests/acceptance/m4/fixtures'),manifest=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8'));
const fixtures=['fresh-2','fresh-1','fresh-3'].map(f=>manifest.find(m=>m.family===f));assert(fixtures.every(Boolean),'Frozen workload fixtures unavailable');
async function arm(dir,ita,fixture,exerciseComparison){
 const server=await openServer(resolve(dir)),context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow',acceptDownloads:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(120000);
 const l=id=>page.locator('#'+id);
 try{
  await page.goto(server.origin+projectPath);await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent));
  await l('classroom-prepare').click();const picker=page.waitForEvent('filechooser');await l('setup-profile').click();await (await picker).setFiles(resolve(folder,fixture.blank.file));
  await l('profile-editor').waitFor({state:'visible'});await l('profile-name').fill('ITA workload');const totals=Object.fromEntries(['mc','nr'].map(k=>[k,String(fixture.components.filter(b=>b.kind===k).flatMap(b=>b.items).length)]));await l('mc-expected-count').fill(totals.mc);await l('nr-expected-count').fill(totals.nr);
  const start=Date.now();await l('guided-find-responses').click();
  await page.waitForFunction(()=>['proposed','review','manual-review'].includes(document.querySelector('#discovery-status').dataset.status),null,{timeout:180000});
  const elapsed=Date.now()-start;
  const queue=l('profile-discovery-conflicts'),all=queue.locator('[data-r8-alternative]');
  const snapshot=async()=>({alternatives:await all.count(),primary:await queue.locator('[data-r8-alternative]:not([data-ita-optional=true])').count(),optional:await queue.locator('[data-ita-optional=true]').count(),mc:await queue.locator('[data-r8-kind=mc]').count(),nr:await queue.locator('[data-r8-kind=nr]').count(),numberReviews:await l('profile-blocks').getByRole('button',{name:'Review printed numbers'}).count(),nrReviews:await l('profile-blocks').getByRole('button',{name:'Review NR grid'}).count(),coverage:await l('layout-identity-summary').innerText()});
  const before=await snapshot();
  const dl=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');const download=await dl,diagnostic=JSON.parse(await readFile(await download.path(),'utf8'));
  if(ita){assert(diagnostic.discovery?.r8?.ita?.readCount>0,JSON.stringify(diagnostic.discovery?.r8));assert(!diagnostic.discovery.r8.ita.ocrFailure);assert.equal(diagnostic.discovery.r8.ita.remainingAlternatives,before.alternatives);assert.equal(diagnostic.discovery.r8.ita.primaryAlternatives,before.primary);assert.equal(diagnostic.discovery.r8.ita.optionalCount,before.optional);}
  // Score identities and geometry only after real discovery/export. Ground truth
  // is never passed to the application beyond the teacher-entered totals.
  const exact=pageTransform(diagnostic.page,fixture.blank.corners),inverse=invertProjective(diagnostic.matrix);
  const choices=i=>i.choices??i.slots.flatMap(s=>s.choices);
  const truth=fixture.components.flatMap(b=>b.items);
  const actual=diagnostic.components.flatMap(b=>b.items);
  const score={correct:0,wrong:0,missing:0},identities={};
  for(const i of truth){
   const a=actual.filter(q=>q.id===i.id&&q.kind===i.kind);
   if(!a.length){score.missing++;identities[i.id]='missing';continue;}
   const cells=choices(i),observed=choices(a[0]);
   const aligned=a.length===1&&cells.length===observed.length&&cells.every((c,j)=>{
    const src=project(exact,c.x,c.y),p=project(inverse,src.x,src.y),q=observed[j];
    return q.symbol===c.symbol&&Math.hypot(p.x-q.x,p.y-q.y)<=2;
   });
   identities[i.id]=aligned?'correct':'wrong';score[identities[i.id]]++;
  }
  // Diagnostic attribution: distinguish physical mapping from identity.
  // Compare in source-photo space as well as the estimated page frame.
  const geometry=truth.map(i=>{
    const expectedCells=choices(i).map(c=>({...c,point:project(exact,c.x,c.y)}));
    const matches=actual.filter(a=>a.kind===i.kind).map(a=>{
      const observed=choices(a),errors=expectedCells.map(c=>{
        const same=observed.filter(q=>q.symbol===c.symbol);
        return Math.min(Infinity,...same.map(q=>{const p=project(diagnostic.matrix,q.x,q.y);return p?Math.hypot(p.x-c.point.x,p.y-c.point.y):Infinity;}));
      });
      return {id:a.id,siteCount:observed.length,mean:errors.reduce((s,v)=>s+v,0)/errors.length,max:Math.max(...errors)};
    }).sort((a,b)=>a.mean-b.mean);
    return {id:i.id,expectedSites:expectedCells.length,best:matches[0]??null,assigned:matches.find(a=>a.id===i.id)??null};
  });
  const poseErrors=fixture.blank.corners.map((c,j)=>Math.hypot(c.x-diagnostic.corners[j].x,c.y-diagnostic.corners[j].y));
  const rows=await queue.locator('[data-r8-kind=mc][data-r8-question]').evaluateAll(es=>es.map(e=>({question:e.dataset.r8Question,id:e.dataset.r8Alternative,optional:e.dataset.itaOptional})));
  const evidence={family:fixture.family,before,elapsed,score,identities,poseErrors,geometry,rows,diagnostic:ita?diagnostic.discovery.r8.ita:null};
  console.log('ITA_WORKLOAD_ARM '+JSON.stringify({ita,...evidence}));
  if(!exerciseComparison){
   if(ita&&fixture.family==='fresh-3'){
    // Isolated, read-only investigation. The post-removal copy models the
    // teacher's explicit selection; the actual application state is untouched.
    const encoded=(await readFile(resolve(folder,fixture.blank.file))).toString('base64');
    const trial=await page.evaluate(async({diagnostic,encoded,expected})=>{
      const {rectangularNrSearch,planSurplusMcRemoval,nrWarningDiagnosticWindow}=await import('./src/ocr/ita.js');
      const {startPsaDiscovery}=await import('./src/psa-nr-discovery.js');
      const {semanticRecoveryRegion}=await import('./src/semantic-page-recovery.js');
      const {inspectEnrollmentGeometry}=await import('./src/markerless-registration.js');
      const {toGrayImage}=await import('./src/omr-image.js');
      const raw=diagnostic.components;
      const authorized=raw.filter(b=>b.kind==='mc').flatMap(b=>b.items.filter(i=>Number(i.id.slice(2))>8).map(i=>({id:i.id,block:b.id,binding:JSON.stringify(i)})));
      const next=planSurplusMcRemoval({blocks:raw,kept:new Set(),expected:8,authorized,selected:authorized.map(a=>a.id)}).next;
      const opts={page:diagnostic.page,locks:diagnostic.semanticLocks??[],conflicts:diagnostic.conflictRegions??[],exclusions:diagnostic.exclusions??[],expected};
      const before=rectangularNrSearch({...opts,blocks:raw}),after=rectangularNrSearch({...opts,blocks:next});
      const out={before,after,attempted:0,mapping:null};
      const warning=nrWarningDiagnosticWindow(after,opts.page,next,opts.exclusions);
      if(after.windows.length!==1&&!warning)return out;
      out.warningTrial=warning??null;
      const obstacles=[...next.map(b=>b.bounds),...opts.exclusions,...opts.locks.filter(l=>!l.reviewed&&!l.omitted).map(l=>l.bounds),...opts.conflicts.filter(c=>c.requiresResolution&&!c.unlocalized).map(c=>c.bounds)];
      const region=warning?.region??semanticRecoveryRegion(after.windows[0],opts.page,obstacles);if(!region)return {...out,reason:'padded-window-blocked'};
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
      const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
      const image={width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
      out.attempted++;
      try{
       const q=await startPsaDiscovery(image,diagnostic.matrix,region,opts.page,{referenceBlocks:next}).result;
       const hard=Boolean(q?.hard||q?.semanticBlocked);out.hard=hard;out.blockedReason=hard?q.reason:null;out.warningSites=hard?q.sites??[]:[];
       const slots=hard?q.structuralDraft?.mapping?.slots:Array.isArray(q)?q:q?.slots;
       const cells=slots?.flatMap(s=>s.choices)??[];
       if(cells.length!==42)return {...out,reason:hard?'printed-symbol-lock-no-complete-draft':'no-complete-grid'};
       const x=Math.min(...cells.map(c=>c.x-c.radius)),y=Math.min(...cells.map(c=>c.y-c.radius)),X=Math.max(...cells.map(c=>c.x+c.radius)),Y=Math.max(...cells.map(c=>c.y+c.radius));
       const item={id:'trial',kind:'nr',bounds:{x,y,width:X-x,height:Y-y},slots};
       const b={id:'trial',kind:'nr',bounds:item.bounds,items:[item]};
       const w=inspectEnrollmentGeometry(toGrayImage(image),{page:opts.page,components:[...next,b]},diagnostic.matrix).blocks.find(b=>b.id==='trial');
       return {...out,reason:hard?'locked-structural-draft-diagnostic-only':'measured-grid-review-only',mapping:{item,witness:w,headerVerified:q?.headerVerified??false,numberSuggestion:q?.numberSuggestion??null}};
      }catch(error){return {...out,reason:'bounded-search-error',error:String(error.message??error)};}
    },{diagnostic,encoded,expected:Number(totals.nr)});
    if(trial.mapping){
     const measured=choices(trial.mapping.item),match=truth.filter(i=>i.kind==='nr').map(i=>({id:i.id,max:Math.max(...choices(i).map((c,j)=>{const q=measured[j],src=project(exact,c.x,c.y),p=project(inverse,src.x,src.y);return q.symbol===c.symbol?Math.hypot(q.x-p.x,q.y-p.y):Infinity;}))})).sort((a,b)=>a.max-b.max)[0];
     trial.truthComparison=match;
    }
    console.log('ITA_NR_RECTANGLE_TRIAL '+JSON.stringify(trial));
    evidence.rectangleTrial=trial;
    const group=l('ita-surplus-review');
    assert(await group.isVisible(),'Expected a grouped extra-row review');
    await group.getByRole('button',{name:'Review extra MC rows together'}).click();
    const checks=group.locator('[data-surplus-id]');
    assert.equal(await checks.count(),3);
    const apply=group.getByRole('button',{name:'Remove selected extra rows'});
    assert(!await apply.isEnabled(),'Removal must require explicit selections');
    await checks.first().check();
    await group.getByRole('button',{name:'Cancel extra-row review'}).click();
    assert.deepEqual(await snapshot(),before);
    await group.getByRole('button',{name:'Review extra MC rows together'}).click();
    for(let j=0;j<await checks.count();j++)await checks.nth(j).check();
    await apply.click();
    assert.equal(await group.count(),0);
    const dl2=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');const after=JSON.parse(await readFile(await (await dl2).path(),'utf8'));
    const real=diagnostic.components.flatMap(b=>b.items).filter(i=>i.kind==='nr'||/^MC[1-8]$/.test(i.id));
    assert.deepEqual(after.components.flatMap(b=>b.items),real,'Existing mapped question geometry changed');
    assert.deepEqual(after.semanticLocks,diagnostic.semanticLocks);
    const reopened=after.conflictRegions.filter(c=>c.reopenedAfterMcRemoval);
    assert.equal(reopened.length,1,'Original NR overlap should become actionable');
    assert(reopened[0].requiresResolution&&reopened[0].recovery==='nr');
    assert.deepEqual(after.conflictRegions.map(c=>{if(!c.reopenedAfterMcRemoval)return c;const {reopenedAfterMcRemoval,recovery,...old}=c;return old;}),diagnostic.conflictRegions);
    const finish=queue.locator('li').filter({has:page.getByRole('button',{name:'Finish NR grid',exact:true})}).filter({hasText:'Numerical-response question needs a grid.'});
    assert(await finish.count()>=1,'Reopened conflict must offer bounded recovery');
    assert.deepEqual(after.exclusions,diagnostic.exclusions);
    assert.equal(await l('enroll-profile').isEnabled(),false,'Outstanding NR problem must still block enrollment');
    evidence.surplusReview={removed:3,reopenedNR:reopened.length,remainingMC:after.components.flatMap(b=>b.items).filter(i=>i.kind==='mc').length,after:await snapshot()};
    console.log('ITA_SURPLUS_REVIEW '+JSON.stringify(evidence.surplusReview));
    // Nonvacuous diagnostic result; now exercise the actual application
    // recovery button. No diagnostic coordinates or scoring truth are injected.
    assert.equal(trial.attempted,1);assert(!trial.hard);assert.equal(trial.truthComparison?.id,'NR1');assert(trial.truthComparison.max<=2);
    assert.equal(trial.mapping.witness.supported,42);assert(trial.mapping.witness.verified);
    const action=queue.locator('li[data-region-x="'+String(reopened[0].bounds.x)+'"]').getByRole('button',{name:'Finish NR grid',exact:true});
    assert.equal(await action.count(),1);
    const review=l('guided-nr-review');
    await action.click();
    await review.getByRole('heading',{name:'Check NR1',exact:true}).waitFor({state:'visible',timeout:120000});
    const frameVerified=await review.getAttribute('data-frame-verified');
    console.log('ITA_NR_LIVE_FRAME '+JSON.stringify({frameVerified,review:await review.innerText()}));
    assert.equal(frameVerified,'true','Recovered rings alone are insufficient: writing boxes must pass');
    await review.getByRole('button',{name:'Return to remaining checks'}).click();
    assert.equal(await review.isVisible(),false);
    const canceledDownload=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');
    const canceled=JSON.parse(await readFile(await (await canceledDownload).path(),'utf8'));
    assert.deepEqual(canceled.components,after.components);assert.deepEqual(canceled.conflictRegions,after.conflictRegions);
    await action.click();
    await review.getByRole('button',{name:'Looks correct — confirm NR1',exact:true}).waitFor({state:'visible',timeout:120000});
    await review.getByRole('button',{name:'Looks correct — confirm NR1',exact:true}).click();
    const acceptedDownload=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');
    const accepted=JSON.parse(await readFile(await (await acceptedDownload).path(),'utf8'));
    const mapped=accepted.components.flatMap(b=>b.items),newNr=mapped.find(i=>i.id==='NR1');
    assert(newNr,'NR1 not confirmed');
    assert.deepEqual(mapped.filter(i=>i.id!=='NR1'),after.components.flatMap(b=>b.items),'Other mappings changed');
    assert.deepEqual(accepted.semanticLocks,after.semanticLocks);
    assert.deepEqual(accepted.exclusions,after.exclusions);
    assert.deepEqual(accepted.conflictRegions,after.conflictRegions.filter(c=>!c.reopenedAfterMcRemoval));
    const nrTruth=truth.find(i=>i.id==='NR1'),measured=choices(newNr),errorsNR=choices(nrTruth).map((c,j)=>{const src=project(exact,c.x,c.y),p=project(inverse,src.x,src.y),q=measured[j];return q.symbol===c.symbol?Math.hypot(q.x-p.x,q.y-p.y):Infinity;});
    assert.equal(measured.length,42);assert(Math.max(...errorsNR)<=2);
    evidence.liveNrRecovery={id:'NR1',frameVerified:true,cancellationPreserved:true,siteCount:measured.length,maxCenterError:Math.max(...errorsNR),coverage:await snapshot()};
    console.log('ITA_LIVE_NR_RECOVERY '+JSON.stringify(evidence.liveNrRecovery));
    // No intermediate editor reset: exercise a second actual NR question.
    assert.deepEqual(accepted.activeEdits,[],'Successful confirmation leaked an active edit');
    const nextRow=l('profile-blocks').locator('[data-block-kind="nr"]').filter({has:page.getByRole('button',{name:'Review NR grid',exact:true})}).first();
    assert(await nextRow.count(),'Expected a second outstanding NR review');
    const nextBlock=await nextRow.getAttribute('data-profile-block');
    const nextId=accepted.components.find(b=>b.id===nextBlock).items[0].id;
    await nextRow.getByRole('button',{name:'Review NR grid',exact:true}).click();
    await review.getByRole('heading',{name:'Check '+nextId,exact:true}).waitFor({state:'visible',timeout:120000});
    const banner=l('active-authoring-edit');
    assert(await banner.isVisible(),'Open edit needs an accessible cancellation route');
    await banner.getByRole('button',{name:'Cancel current edit — keep confirmed questions',exact:true}).click();
    const snap=async()=>{const dl=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');return JSON.parse(await readFile(await (await dl).path(),'utf8'));};
    const cancelSecond=await snap();assert.deepEqual(cancelSecond.activeEdits,[]);
    for(const key of ['components','semanticLocks','conflictRegions','exclusions'])assert.deepEqual(cancelSecond[key],accepted[key],'Cancel changed '+key);
    assert(!await banner.isVisible());assert(!await review.isVisible());
    await nextRow.getByRole('button',{name:'Review NR grid',exact:true}).click();
    await review.getByRole('heading',{name:'Check '+nextId,exact:true}).waitFor({state:'visible',timeout:120000});
    assert.equal(await review.getAttribute('data-frame-verified'),'true','Second question frame verification');
    await review.getByRole('button',{name:'Looks correct — confirm '+nextId,exact:true}).click();
    const confirmedSecond=await snap();assert.deepEqual(confirmedSecond.activeEdits,[]);
    assert.deepEqual(confirmedSecond.components.filter(b=>b.id!==nextBlock),accepted.components.filter(b=>b.id!==nextBlock));
    assert.deepEqual(confirmedSecond.semanticLocks,accepted.semanticLocks);assert.deepEqual(confirmedSecond.exclusions,accepted.exclusions);
    console.log('ITA_CONSECUTIVE_NR '+JSON.stringify({first:'NR1',second:nextId,cancelPreserved:true,activeEdits:confirmedSecond.activeEdits,coverage:confirmedSecond.coverage}));
   }
   assert.deepEqual(errors,[]);return {...evidence,comparisonTested:false};
  }
  // MC3 is the historical comparison regression. Prefer it, but if a
  // legitimate automatic repair removed it, prove the resulting mapping
  // against withheld truth and exercise another real matched alternative.
  if(ita&&!rows.some(r=>r.question==='MC3'))assert.equal(identities.MC3,'correct','Disappearing MC3 did not leave a correct mapping');
  const selected=rows.find(r=>r.question==='MC3')??rows.find(r=>identities[r.question]==='correct'&&r.question!=='MC1');
  assert(selected,'No real comparison candidate remains on the regression fixture');
  const question=selected.question,number=question.slice(2);
  const candidate=queue.locator('[data-r8-alternative="'+selected.id+'"]');
  assert.equal(await candidate.count(),1);
  if(ita&&await candidate.getAttribute('data-ita-optional')==='true'){await l('ita-optional-refinements').locator('summary').click();assert(await candidate.isVisible());}
  const action=ita?/Compare bubble positions|Check missing bubble/:/Review measured alternative/;
  await candidate.getByRole('button',{name:action}).click();const panel=page.locator('.r8-alternative-review');
  assert(await panel.getByRole('button',{name:'Looks correct — confirm '+question}).isVisible(),await panel.innerText());
  if(ita){assert.equal(await panel.locator('canvas').count(),2);assert(await panel.getByText('Current bubble positions',{exact:true}).isVisible());assert(await panel.getByText('Proposed bubble positions',{exact:true}).isVisible());}
  await panel.getByRole('button',{name:'Cancel review'}).click();assert.deepEqual(await snapshot(),before);
  await candidate.getByRole('button',{name:action}).click();
  const duplicate=truth.find(i=>i.kind==='mc'&&i.id!==question&&identities[i.id]==='correct');assert(duplicate);await panel.locator('input[type=number]').fill(duplicate.id.slice(2));
  if(!ita)await panel.getByRole('button',{name:'Check proposed mapping'}).click();
  assert(await panel.getByRole('status').filter({hasText:/already mapped/}).isVisible());
  await panel.locator('input[type=number]').fill(number);
  if(!ita)await panel.getByRole('button',{name:'Check proposed mapping'}).click();
  assert(await panel.getByRole('button',{name:'Looks correct — confirm '+question}).isVisible(),await panel.innerText());
  await panel.getByRole('button',{name:'Looks correct — confirm '+question}).click();
  assert.equal(await panel.count(),0);assert.deepEqual(errors,[]);
  assert.equal(await l('mc-expected-count').inputValue(),totals.mc);assert.equal(await l('nr-expected-count').inputValue(),totals.nr);
  return {...evidence,after:await snapshot(),comparisonTested:true};
 }finally{await context.close();await server.close();}
}
try{
 const pairs=[];
 for(const [index,fixture] of fixtures.entries()){
  const baseline=await arm(process.argv[2],false,fixture,index===0),ita=await arm(process.argv[3],true,fixture,index===0);
  const delta={alternatives:ita.before.alternatives-baseline.before.alternatives,primary:ita.before.primary-baseline.before.primary,numberReviews:ita.before.numberReviews-baseline.before.numberReviews};
  pairs.push({family:fixture.family,baseline,ita,delta});
  assert(ita.before.alternatives<=baseline.before.alternatives,'New recovery alternatives on '+fixture.family);
  assert(ita.score.correct>=baseline.score.correct&&ita.score.wrong<=baseline.score.wrong,JSON.stringify({family:fixture.family,baseline:baseline.score,ita:ita.score}));
  for(const [id,state] of Object.entries(baseline.identities))if(state==='correct')assert.equal(ita.identities[id],'correct','Lost previously correct mapping '+fixture.family+' '+id);
  if(fixture.family==='fresh-3')console.log('ITA_DIFFICULT_HYPOTHESIS '+JSON.stringify({before:baseline.score,after:ita.score,hypothesis:ita.diagnostic.mcHypothesis}));
 }
 const sum=(arm,key)=>pairs.reduce((n,p)=>n+p[arm].before[key],0);
 const summary={browser:process.env.CP29_BROWSER,fixtures:pairs.map(p=>p.family),baseline:{primary:sum('baseline','primary'),alternatives:sum('baseline','alternatives')},ita:{primary:sum('ita','primary'),alternatives:sum('ita','alternatives')},pairs,scope:'three frozen synthetic assessments; initial review opportunities, not total teacher time'};
 console.log('ITA_WORKLOAD '+JSON.stringify(summary));
 assert(summary.ita.primary<summary.baseline.primary,'No measured aggregate reduction in primary recovery queue');
}finally{await browser.close();}
