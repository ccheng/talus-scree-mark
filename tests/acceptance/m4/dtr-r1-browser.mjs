import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openServer,projectPath} from '../m1/server.mjs';
const {chromium}=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH||'playwright');
const folder=resolve('tests/acceptance/m4/fixtures'),oracle=JSON.parse(await readFile(resolve(folder,'cer-oracle.json'),'utf8'));
const initial={status:'proposed',components:oracle.components.slice(0,-1),conflictRegions:[],issues:[],diagnostics:[],psa:{added:0,reviewCount:0,conflicts:0}};
const browser=await chromium.launch({headless:true});
async function exercise(root,name){
 const server=await openServer(resolve(root,'app'));
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const page=await context.newPage();
  await page.goto(server.origin+projectPath+'?classroom=1');
  const f=oracle[name],bytes=Array.from(await readFile(resolve(folder,f.file)));
  const result=await page.evaluate(async ({bytes,f,initial})=>{
   const {startSemanticPageRecovery}=await import('./src/semantic-page-recovery.js');
   const {pageTransform}=await import('./src/markerless-registration.js');
   const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bytes)],{type:'image/jpeg'}));
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
   const im={width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height)};
   const frame={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
   const locks=[];const result=await startSemanticPageRecovery(im,pageTransform(frame,f.corners),frame,initial,[],{onBlocked:b=>locks.push(b)}).result;
   return {psa:result.psa,added:result.components.filter(b=>!initial.components.some(i=>i.id===b.id)).map(b=>({kind:b.kind,bounds:b.bounds,review:result.diagnostics.find(d=>d.id===b.id)?.provisionalNr})),conflicts:result.conflictRegions.map(c=>({bounds:c.bounds,review:c.requiresResolution,semantic:!!c.semanticRecovery,locked:!!c.semanticBlocked?.hard,sites:c.semanticRecovery?.mapping?.slots?.flatMap(s=>s.choices).length??c.semanticBlocked?.structuralDraft?.mapping?.slots?.flatMap(s=>s.choices).length??0})),locks:locks.length};
  },{bytes,f,initial});
  console.log('R1 blank recovery',JSON.stringify({root,name,result}));return result;
 }finally{await context.close();await server.close();}
}
try{
 const prior=process.env.DTR_BASELINE_ROOT?await exercise(process.env.DTR_BASELINE_ROOT,'blank'):null;
 if(prior){assert.equal(prior.added.length+prior.conflicts.length,0);}
 const found=await exercise('.','blank'),absent=await exercise('.','r1ThreeBlank');
 assert.equal(found.psa.neighborAttempted,1);
 assert.equal(found.psa.neighborRecovered,1,'A real fourth grid must be recovered from raster evidence');
 assert.equal(found.added.length+found.conflicts.length,1);
 assert.ok(found.added.every(b=>b.kind==='nr'&&b.review)&&found.conflicts.every(b=>b.review&&(b.semantic||b.locked)&&b.sites===42));
 const fourth=oracle.components.at(-1).bounds,hit=found.added[0]?.bounds??found.conflicts[0]?.bounds;
 assert.ok(Math.abs(hit.x-fourth.x)<10&&Math.abs(hit.y-fourth.y)<14);
 assert.ok(found.psa.neighborEvidence.some(e=>e.admitted&&e.outlines>=30));
 assert.equal(found.locks,found.conflicts.filter(c=>c.locked).length);
 assert.equal(absent.psa.neighborAttempted,1);
 assert.equal(absent.added.length+absent.conflicts.length,0,'No imaginary fourth question on actual three-grid sheet');
 console.log('PASS UCR missing-neighbor comparison with real semantic worker; absent-grid control rejected');
}finally{await browser.close();}
