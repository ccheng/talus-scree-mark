import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../acceptance/m1/server.mjs';
const PW=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const name=process.env.CP29_BROWSER||'chromium';
const folder=resolve('tests/acceptance/m4/fixtures');
const manifests=JSON.parse(await readFile(resolve(folder,'cp27b-registration-manifests.json'),'utf8'));
const fixture=manifests.find(m=>m.family==='fresh-2');
const valid=fixture.cases.find(c=>c.name==='match-dark'),invalid=fixture.cases.find(c=>c.name==='missing-header');
const file=async f=>({...f,base64:(await readFile(resolve(folder,f.file))).toString('base64')});
const input={blank:await file(fixture.blank),valid:await file(valid),invalid:await file(invalid),components:fixture.components};
// Compare the actual pre-optimization and optimized application request paths
// using separate, fresh browser contexts and the identical synthetic fixture.
const baseline=process.argv[2];assert(baseline,'Pass the pre-optimization app directory');
const browser=await PW[name].launch({headless:true});
const targetSuffix=projectPath+'?classroom=1&cp29=preview';
async function measure(appPath,optimized){
 const server=await openServer(resolve(appPath));
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'allow'});
 try{
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(server.origin+targetSuffix);
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 const profile=await page.evaluate(async ({blank,components})=>{
  const {createMarkerlessProfile}=await import('./src/profile-authoring.js');
  const {pageTransform}=await import('./src/markerless-registration.js');
  const {requestCandidate,putEnrollment}=await import('./src/cp29/local.js');
  const {saveProfile}=await import('./src/profile-store.js');
  const writingBoxes=Object.fromEntries(components.filter(b=>b.kind==='nr').flatMap(b=>b.items[0].slots.map((s,j)=>{const q=b.writingBoxes[j];return [s.id,{x:q.x+.35,y:q.y+.35,width:q.width-.7,height:q.height-.7}];})));
  const profile=createMarkerlessProfile({id:'cp29-smoke',revision:1,name:'CP29 synthetic smoke',page:{width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},components,writingBoxes});
  const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(blank.base64),c=>c.charCodeAt(0))],{type:'image/jpeg'}));const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const image={id:blank.file,width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
  const discovered=await requestCandidate('discover',{image,corners:blank.corners});
  if(discovered.status!=='review'||discovered.automaticAcceptance!==false||discovered.mc?.rows?.length!==8||discovered.nr?.proposals?.length!==4)throw Error('CP29 browser discovery mismatch');
  const envelope=await requestCandidate('enroll-profile',{profile,reference:{image,corners:blank.corners,matrix:pageTransform(profile.page,blank.corners)}});
  const saved=await saveProfile(profile);await putEnrollment(saved,envelope);
  return saved;
 },input);
 // Reopen so enrollment/discovery does not warm the candidate worker.
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>/^Offline ready\b/i.test(document.querySelector('#offline-status').textContent.trim()),null,{timeout:90000});
 const data=await page.evaluate(async({profile,valid,optimized})=>{
   const local=await import('./src/cp29/local.js');
   const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(valid.base64),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
   const image={id:valid.file,width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
   const options={batch:{profileId:profile.id,revision:profile.revision},corners:valid.corners};
   const timings=[],results=[];
   for(let i=0;i<6;i++){
     const t=performance.now();
     const result=optimized?await local.requestCandidate('read-profile-local',{profile,image,options}):await local.requestCandidate('read-profile',{profile,image,options,envelope:await local.getEnrollment(profile)});
     timings.push(performance.now()-t);results.push(result);
   }
   local.closeCandidateWorker?.();
   return {timings,results};
 },{profile,valid:input.valid,optimized});
 assert.deepEqual(errors,[]);
 for(const result of data.results){assert.equal(result.status,'read');assert.equal(result.items.length,12);assert.deepEqual(result,data.results[0]);for(const item of result.items)if(!item.review)assert.equal(item.rawText,valid.truth[item.id]??null,item.id);}
 return {timings:data.timings,result:data.results[0]};
 }finally{await context.close();await server.close();}
}
try{
 // Reverse order across two pairs to reduce order/warm-host effects.
 const pairs=[];
 for(const order of [[false,true],[true,false]]){
   const result={};
   for(const optimized of order)result[optimized?'optimized':'baseline']=await measure(optimized?'app':baseline,optimized);
   assert.deepEqual(result.baseline.result,result.optimized.result,'Optimization must preserve the entire recognition result');
   pairs.push({baseline:result.baseline.timings,optimized:result.optimized.timings});
 }
 const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.ceil((b.length-1)/2)])/2;};
 const summarize=key=>({coldMs:pairs.map(x=>x[key][0]),subsequentMs:pairs.flatMap(x=>x[key].slice(1)),medianSubsequentMs:median(pairs.flatMap(x=>x[key].slice(1)))});
 console.log('CP29_PERFORMANCE_COMPARISON '+JSON.stringify({browser:name,baselineCommit:'640f650520842367a9f2391c2ff6c4c663e3c841',baseline:summarize('baseline'),optimized:summarize('optimized'),exactFullResultEquivalence:true,scope:'synthetic fixture, host browser; not physical iPhone or peak-memory measurement'}));
}finally{await browser.close();}
