// Broader recognition-exit assessment. Actual GUI discovery, paired against
// the deployed Tiny artifact. These frozen families were used in R8 research,
// but not in the three-layout ITA GUI tuning suite. No truth in the runtime.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {project,invertProjective} from '../../app/src/projective.js';
import {pageTransform} from '../../app/src/markerless-registration.js';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const browser=await PW[process.env.CP29_BROWSER].launch({headless:true});
const folder=resolve('tests/acceptance/m4/fixtures');
const read=async name=>JSON.parse(await readFile(resolve(folder,name),'utf8'));
const fixtures=[...(await read('r8j-layouts.json')).filter(f=>f.components.some(b=>b.kind==='mc')&&f.components.some(b=>b.kind==='nr')),...(await read('r8e-layouts.json')).filter(f=>['r8e-fresh-3','r8e-fresh-4'].includes(f.family))];
assert.equal(fixtures.length,9);
const cells=i=>i.choices??i.slots.flatMap(s=>s.choices);
const intersects=(a,b)=>a&&b&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
async function arm(server,fixture,ita){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow',acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(120000);
 const l=id=>page.locator('#'+id);
 try{
  await page.goto(server.origin+projectPath);
  await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent));
  await l('classroom-prepare').click();const picker=page.waitForEvent('filechooser');await l('setup-profile').click();await (await picker).setFiles(resolve(folder,fixture.blank.file));
  await l('profile-editor').waitFor({state:'visible'});await l('profile-name').fill('Recognition exit');
  const totals=Object.fromEntries(['mc','nr'].map(k=>[k,String(fixture.components.filter(b=>b.kind===k).flatMap(b=>b.items).length)]));
  await l('mc-expected-count').fill(totals.mc);await l('nr-expected-count').fill(totals.nr);
  const start=Date.now();await l('guided-find-responses').click();
  await page.waitForFunction(()=>['proposed','review','manual-review'].includes(document.querySelector('#discovery-status').dataset.status),null,{timeout:240000});
  const elapsed=Date.now()-start;
  const dl=page.waitForEvent('download');await l('export-template-diagnostics').dispatchEvent('click');
  const data=JSON.parse(await readFile(await (await dl).path(),'utf8'));
  const queue=l('profile-discovery-conflicts'),all=queue.locator('[data-r8-alternative]');
  const counts={alternatives:await all.count(),primary:await queue.locator('[data-r8-alternative]:not([data-ita-optional=true])').count(),numberReviews:await l('profile-blocks').getByRole('button',{name:'Review printed numbers'}).count(),nrReviews:await l('profile-blocks').getByRole('button',{name:'Review NR grid'}).count()};
  const truth=fixture.components.flatMap(b=>b.items),actual=data.components.flatMap(b=>b.items),score={correct:0,wrong:0,missing:0,surplus:0},identities={},invalid=[];
  const exact=pageTransform(data.page,fixture.blank.corners),inverse=invertProjective(data.matrix);
  const points=i=>cells(i).map(c=>{const s=project(exact,c.x,c.y),p=project(inverse,s.x,s.y);return {...c,...p};});
  const error=(expected,observed)=>expected.length===observed.length&&expected.every((c,j)=>c.symbol===observed[j].symbol)?Math.max(...expected.map((c,j)=>Math.hypot(c.x-observed[j].x,c.y-observed[j].y))):Infinity;
  for(const i of truth){
   const expected=points(i),matched=actual.filter(q=>q.id===i.id&&q.kind===i.kind);
   const max=matched.length===1?error(expected,cells(matched[0])):Infinity;
   identities[i.id]=!matched.length?'missing':max<=2?'correct':'wrong';score[identities[i.id]]++;
   if((fixture.invalidPrint??[]).includes(i.id)){
    const xs=expected.map(p=>p.x),ys=expected.map(p=>p.y),bounds={x:Math.min(...xs)-6,y:Math.min(...ys)-6,width:Math.max(...xs)-Math.min(...xs)+12,height:Math.max(...ys)-Math.min(...ys)+12};
    const localLocks=(data.semanticLocks??[]).filter(q=>!q.reviewed&&!q.omitted&&intersects(q.bounds,bounds));
    const localWarnings=(data.conflictRegions??[]).filter(q=>q.requiresResolution&&intersects(q.bounds,bounds));
    const physical=actual.filter(q=>q.kind===i.kind&&error(expected,cells(q))<=2).map(q=>q.id);
    invalid.push({id:i.id,physical,localLocks:localLocks.length,localWarnings:localWarnings.length,unflaggedPhysical:physical.length>0&&!localLocks.length&&!localWarnings.length});
   }
  }
  score.surplus=actual.filter(i=>!truth.some(q=>q.id===i.id&&q.kind===i.kind)).length;
  const enrollmentEnabled=await l('enroll-profile').isEnabled();
  const result={family:fixture.family,ita,totals,score,identities,invalid,counts,elapsed,enrollmentEnabled,coverage:await l('layout-identity-summary').innerText(),ocrFailure:data.discovery?.r8?.ita?.ocrFailure??null,ocrReads:data.discovery?.r8?.ita?.readCount??null,errors};
  console.log('ITA_EXIT_ARM '+JSON.stringify(result));
  return result;
 }finally{await context.close();}
}
const servers=[];
try{
 for(const dir of process.argv.slice(2,4))servers.push(await openServer(resolve(dir)));
 const pairs=[],failures=[];
 for(const f of fixtures){
  try{
   const baseline=await arm(servers[0],f,false),ita=await arm(servers[1],f,true);
   pairs.push({family:f.family,baseline,ita});
   for(const [id,state] of Object.entries(baseline.identities))if(state==='correct'&&ita.identities[id]!=='correct')failures.push(f.family+' lost '+id);
   if(ita.errors.length||baseline.errors.length)failures.push(f.family+' page errors');
   if(ita.ocrFailure||!ita.ocrReads)failures.push(f.family+' OCR unavailable');
   if(ita.enrollmentEnabled&&(ita.score.wrong||ita.score.missing||ita.score.surplus||ita.invalid.length))failures.push(f.family+' erroneous/incomplete draft enrollment enabled');
   for(const q of ita.invalid)if(q.unflaggedPhysical&&!baseline.invalid.find(p=>p.id===q.id)?.unflaggedPhysical)failures.push(f.family+' newly unflagged incorrect print '+q.id);
  }catch(e){failures.push(f.family+' execution '+String(e.message??e));console.log('ITA_EXIT_ERROR '+JSON.stringify({family:f.family,error:String(e.message??e)}));}
 }
 const aggregate=arm=>Object.fromEntries(['correct','wrong','missing','surplus'].map(k=>[k,pairs.reduce((s,p)=>s+p[arm].score[k],0)]));
 console.log('ITA_EXIT_SUMMARY '+JSON.stringify({browser:process.env.CP29_BROWSER,completed:pairs.length,total:fixtures.length,baseline:aggregate('baseline'),ita:aggregate('ita'),primaryBaseline:pairs.reduce((s,p)=>s+p.baseline.counts.primary,0),primaryIta:pairs.reduce((s,p)=>s+p.ita.counts.primary,0),invalid:pairs.flatMap(p=>p.ita.invalid.map(q=>({...q,family:p.family}))),failures,scope:'frozen synthetic transfer layouts; draft only, not physical-device qualification'}));
 assert.equal(pairs.length,fixtures.length);assert.deepEqual(failures,[]);
}finally{await browser.close();for(const s of servers)await s.close();}
