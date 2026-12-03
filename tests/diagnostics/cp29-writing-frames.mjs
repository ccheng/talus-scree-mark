// Component-only diagnostic: immutable synthetic inputs, no UI, no policy changes.
// Instrument an in-memory copy of the actual detector; assert the instrumentation
// returns exactly the same results as the production function for every case.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {toGrayImage} from '../../app/src/omr-image.js';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {proposedWritingBoxes} from '../../app/src/completed-handwriting.js';
import {pageTransform,proposePageCorners} from '../../app/src/markerless-registration.js';
import {discoverBlankLayout} from '../../app/src/layout-discovery.js';
import {refineEnrollment} from '../../app/src/nr-metrology.js';
import {createBrowserEngine,registrationRows} from '../../app/src/cp29/engine.js';
import {reconcileStructured} from '../../app/src/psa-structured.js';
import {reconcileCandidateRegions} from '../../app/src/cp29/discovery.js';
import {createMarkerlessProfile} from '../../app/src/profile-authoring.js';
import {createEnrollment,prepareComponents} from '../../app/src/cp29/adapter.js';
const folder=resolve('tests/acceptance/m4/fixtures');
const manifests=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'),'utf8'));
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
let src=readFileSync('app/src/cpas-recognition/handwriting-boxes.js','utf8');
function inject(a,b){assert(src.includes(a),'Detector changed; update the diagnostic instrumentation: '+a);src=src.replace(a,b);}
for(const file of ['omr-image.js','projective.js'])inject("'../"+file+"'",JSON.stringify(pathToFileURL(resolve('app/src',file)).href));
inject('{allowInk=false,extendedFrame=false}={})','{allowInk=false,extendedFrame=false,trace=[]}={})');
inject("  const unavailable=reason=>","  const record={id:item.id,attempts:[]};trace.push(record);\n  const unavailable=reason=>");
inject("  if(pitch<9","  Object.assign(record,{centers,pitch,columnDeviation:item.slots.map((s,i)=>Math.max(...s.choices.map(c=>Math.abs(c.x-centers[i]))))});\n  if(pitch<9");
inject("  const horizontal=peaks(rows);","  const horizontal=peaks(rows);\n  Object.assign(record,{first,search:[rows[0]?.at,rows.at(-1)?.at],horizontal,maxHorizontal:Math.max(...rows.map(q=>q.score)),nearHorizontal:rows.filter(q=>q.score>=.5),columnSupport:centers.map(x=>rows.map(q=>({at:q.at,score:support(x,q.at,pitch*.25)})).sort((a,b)=>b.score-a.score).slice(0,8))});");
inject("   const candidates=[];let failed=false;","   const attempt={top:top.at,bottom:bottom.at,height,vertical:[]};record.attempts.push(attempt);\n   const candidates=[];let failed=false;");
inject("      const lines=peaks(samples);return","      const lines=peaks(samples);attempt.vertical.push({column:i,side,lines,max:Math.max(...samples.map(q=>q.score)),best:[...samples].sort((a,b)=>b.score-a.score).slice(0,5)});return");
inject("   if(failed)continue;","   attempt.candidates=candidates.map(c=>c.map(q=>q.box));if(failed){attempt.failure='no valid side pair';continue;}");
inject("   search([]);","   search([]);attempt.complete=complete;attempt.overflow=overflow;if(overflow||complete.length!==1)attempt.failure='no unique complete configuration';");
const {proposeHandwritingBoxes:instrumented}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const load=async path=>new Uint8Array(readFileSync(resolve('app/assets',path)));
const engine=await createBrowserEngine({load});
const results=[];
function image(f){
 const data=execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.file)],{maxBuffer:32*1024*1024});
 return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(data)};
}
function evaluate(label,im,components,matrix,extra={}){
 const gray=toGrayImage(im),profile={page,components},registration={status:'registered',pageToSource:matrix},trace=[];
 const options={extendedFrame:true};
 const actual=proposeHandwritingBoxes(gray,profile,registration,options);
 assert.deepEqual(instrumented(gray,profile,registration,{...options,trace}),actual);
 const saved=proposedWritingBoxes(gray,profile,registration,options);
 const record={label,...extra,matrix,items:actual.items,savedIds:Object.keys(saved??{}),trace};
 results.push(record);
 console.log('CP29_FRAME_CASE '+JSON.stringify({label,items:actual.items.map(i=>({id:i.id,status:i.status,reason:i.reason,saved:i.boxes.every(b=>saved?.[b.id])&&i.boxes.length===4})),diagnostic:trace.map(t=>({id:t.id,centers:t.centers,pitch:t.pitch,first:t.first,horizontal:t.horizontal,maxHorizontal:t.maxHorizontal,attempts:t.attempts.map(a=>({top:a.top,bottom:a.bottom,height:a.height,failure:a.failure,vertical:a.vertical.map(v=>({column:v.column,side:v.side,max:v.max,lines:v.lines}))}))}))}));
 return actual;
}
for(const fixture of manifests.filter(f=>/^fresh-[123]$/.test(f.family))){
 const im=image(fixture.blank),truth=pageTransform(page,fixture.blank.corners);
 evaluate(fixture.family+'/truth-pose-truth-grid',im,fixture.components,truth);
 const auto=proposePageCorners(im);
 if(auto?.length===4){
  const matrix=pageTransform(page,auto);
  evaluate(fixture.family+'/auto-pose-truth-grid',im,fixture.components,matrix,{corners:auto,truthCorners:fixture.blank.corners});
 }
 const missing=fixture.cases.find(c=>c.name==='missing-header');
 if(missing){
  const bad=evaluate(fixture.family+'/missing-header-truth',image(missing),fixture.components,pageTransform(page,missing.corners));
  assert.notEqual(bad.items.find(i=>i.id==='NR1')?.status,'proposed','Missing frame must remain rejected');
 }
 if(fixture.family!=='fresh-2')continue;
 // Isolate the actual discovery/registration components from the GUI.
 // This is not a substitute for the full GUI: document OCR, user review and
 // editor-side recovery are deliberately not part of this component probe.
 const initial=discoverBlankLayout(im,page,undefined,{});
 assert.equal(initial.corners.length,4);
 const matrix=initial.poseDiagnostics?.transform??pageTransform(page,initial.corners);
 const proposals=await engine.discoverPage(im,initial.corners,{matrix});
 const reconciled=reconcileCandidateRegions(reconcileStructured(initial,proposals,[],page,{repairPartialMc:true}),proposals,page,[],()=>{});
 for(const [label,components] of [['discovered',reconciled.components],['refined',refineEnrollment(im,matrix,reconciled.components)]]){
  evaluate(fixture.family+'/'+label,im,components,matrix,{corners:initial.corners,truthCorners:fixture.blank.corners});
 }
 // Component-only enrollment with measured coordinates; assign fixture IDs by
 // spatial correspondence. The full GUI test independently verifies authoring.
 const measured=refineEnrollment(im,matrix,reconciled.components);
 const rawMC=measured.filter(b=>b.kind==='mc').flatMap(b=>b.items).sort((a,b)=>a.choices[0].y-b.choices[0].y);
 console.log('CP29_MC_DISCOVERY_DETAIL '+JSON.stringify({native:proposals.mc.rows.map(r=>({number:r.number,points:r.points,observed:r.observed,decision:r.decision,arbitration:r.arbitration,reasons:r.review_reasons})),established:initial.components.filter(b=>b.kind==='mc').map(b=>b.items.map(i=>({id:i.id,choices:i.choices}))),reconciled:rawMC.map(i=>({id:i.id,choices:i.choices}))}));
 const originalMC=fixture.components.find(b=>b.kind==='mc');
 assert.equal(rawMC.length,8);
 const merge=(a,b)=>{const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y};};
 const mcItems=rawMC.map((i,j)=>({...i,id:originalMC.items[j].id}));
 // The expected fixture has five choices per question; do not qualify a
 // partial mapping simply because its detected sites were observable.
 for(const [j,i] of mcItems.entries()){
  const expected=originalMC.items[j];
  assert.deepEqual(i.choices.map(c=>c.symbol),expected.choices.map(c=>c.symbol),i.id+' complete choice mapping');
  for(const [k,c] of i.choices.entries())assert(Math.hypot(c.x-expected.choices[k].x,c.y-expected.choices[k].y)<=3,i.id+' '+c.symbol+' coordinate');
 }
 // Reproduce the actual authoring fragmentation instead of consolidating
 // everything in the test, which previously concealed the small-block bug.
 const mc=[mcItems.slice(0,2),mcItems.slice(2,3),mcItems.slice(3,6),mcItems.slice(6)].map((items,j)=>({id:'measured-mc-'+j,kind:'mc',items,bounds:items.map(i=>i.bounds).reduce(merge)}));
 const nr=measured.filter(b=>b.kind==='nr').map((b,j)=>{
  const item=b.items[0],cx=item.slots[0].choices[0].x,cy=item.slots[0].choices[0].y;
  const originals=fixture.components.filter(q=>q.kind==='nr').map(q=>q.items[0]);
  const distance=i=>Math.hypot(cx-i.slots[0].choices[0].x,cy-i.slots[0].choices[0].y);
  originals.sort((a,b)=>distance(a)-distance(b));const original=originals[0];
  return {...b,id:'measured-nr-'+j,items:[{...item,id:original.id,slots:item.slots.map((s,k)=>({...s,id:original.slots[k].id}))}]};
 });
 const components=[...mc,...nr],writingBoxes=proposedWritingBoxes(toGrayImage(im),{page,components},{status:'registered',pageToSource:matrix},{extendedFrame:true});
 const profile=createMarkerlessProfile({id:'measured-enrollment',revision:1,name:'Measured enrollment',page,components,writingBoxes});
 const prepared=prepareComponents(profile);
 for(const b of prepared){
  const grouped=registrationRows(b);assert(grouped,b.id+' ambiguous measured rows');
  assert.equal(grouped.rows.length,b.kind==='mc'?8:11,b.id+' physical row count');
  assert.equal(grouped.rows.flat().length,b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices)).length,b.id+' no omitted sites');
 }
 const malformed=structuredClone(prepared[0]);malformed.items[0].choices[0].y+=15;
 assert.equal(registrationRows(malformed),null,'Displaced mapping must not be silently normalized');
 const model=engine.enroll({reference:im,corners:initial.corners,referenceMatrix:matrix,components:prepared});
 const check=engine.recognize(model,im,{corners:initial.corners,handwriting:false});
 console.log('CP29_MEASURED_ENROLLMENT '+JSON.stringify({status:check.status,reason:check.reason,geometry:check.provenance?.geometry.map(g=>({id:g.id,sites:g.sites,strong:g.strong,rows:g.rows.map(r=>({expected:r.expected,strong:r.strong,baseSupported:r.baseSupported,missing:r.missing})),unobserved:g.unobserved,displaced:g.displaced,available:g.available}))}));
 assert.equal(check.status,'research-read','Measured geometry must pass full engine self-validation');
 assert(createEnrollment(engine,profile,{image:im,corners:initial.corners,matrix}).model);

}
assert(results.some(r=>r.label==='fresh-2/refined'),'Missing focused reproduction');
// Enforce all eight positive controls (four groups each), including the
// originally failing fresh-2 and fresh-3 geometries. Check actual positions
// against the frozen renderer rather than trusting proposal status alone.
for(const r of results.filter(r=>!r.label.includes('missing-header'))){
 const fixture=manifests.find(f=>r.label.startsWith(f.family+'/'));
 assert.equal(r.items.length,4,r.label);
 assert.equal(r.savedIds.length,16,r.label+' incomplete saved geometry');
 const expected=fixture.components.filter(b=>b.kind==='nr').flatMap(b=>b.writingBoxes);
 const observed=r.items.flatMap(i=>i.boxes).sort((a,b)=>a.y-b.y||a.x-b.x);
 // NR2 and NR1 can have slightly different y positions under auto pose:
 // match the closest independent printed rectangle instead of sort order.
 const remaining=[...expected];
 for(const b of observed){
  const distance=q=>Math.hypot(q.x-b.x,q.y-b.y);
  remaining.sort((a,c)=>distance(a)-distance(c));
  const q=remaining.shift();assert(q,r.label);
  for(const axis of ['x','y','width','height'])assert(Math.abs(b[axis]-q[axis])<=3,r.label+' '+b.id+' '+axis);
 }
 assert.equal(remaining.length,0);
}

// A fabricated grid with two equally supported, physically plausible shared
// borders must stay unresolved. Use exact pixel geometry and no OCR.
const syntheticPage={width:612,height:792};
const syntheticComponents=[{id:'synthetic-nr',kind:'nr',items:[{id:'NR1',kind:'nr',slots:[40,60,80,100].map((x,i)=>({id:'NR1.'+(i+1),choices:Array.from({length:10},(_,j)=>({x,y:85+12*j,radius:3,symbol:String(j)}))}))}]}];
function synthetic(extra){
 const width=1224,height=1584,values=new Uint8Array(width*height).fill(245);
 const line=(x1,y1,x2,y2)=>{for(let y=y1*2;y<=y2*2;y++)for(let x=x1*2;x<=x2*2;x++)values[y*width+x]=20;};
 line(30,30,110,30);line(30,56,110,56);
 for(const x of [30,50,...(extra?[69,71]:[70]),90,110])line(x,30,x,56);
 return {width,height,values};
}
const syntheticRegistration={status:'registered',pageToSource:[2,0,0,0,2,0,0,0,1]};
const syntheticProfile={page:syntheticPage,components:syntheticComponents};
const clear=proposeHandwritingBoxes(synthetic(false),syntheticProfile,syntheticRegistration,{extendedFrame:true});
assert.equal(clear.items[0].status,'proposed','Clean fabricated control');
const ambiguous=proposeHandwritingBoxes(synthetic(true),syntheticProfile,syntheticRegistration,{extendedFrame:true});
assert.equal(ambiguous.items[0].status,'unavailable','Competing complete configurations must remain unresolved');
assert.equal(ambiguous.items[0].reason,'competing-box-rows');
console.log('CP29_FRAME_AMBIGUITY '+JSON.stringify({clean:clear.items[0].status,ambiguous:ambiguous.items[0].reason}));
writeFileSync(process.env.CP29_FRAME_REPORT||'cp29-writing-frames.json',JSON.stringify(results,null,2));
console.log('CP29_FRAME_DIAGNOSTIC_COMPLETE '+JSON.stringify({cases:results.length,productionParity:true,missingHeaderRejected:true}));
