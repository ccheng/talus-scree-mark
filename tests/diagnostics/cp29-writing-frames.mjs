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
import {createBrowserEngine} from '../../app/src/cp29/engine.js';
import {reconcileStructured} from '../../app/src/psa-structured.js';
import {reconcileCandidateRegions} from '../../app/src/cp29/discovery.js';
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
inject("   const boxes=[];let failed=false;","   const attempt={top:top.at,bottom:bottom.at,height,vertical:[]};record.attempts.push(attempt);\n   const boxes=[];let failed=false;");
inject("      const lines=peaks(samples);return","      const lines=peaks(samples);attempt.vertical.push({column:i,side,lines,max:Math.max(...samples.map(q=>q.score)),best:samples.sort((a,b)=>b.score-a.score).slice(0,5)});return");
inject("){failed=true;break}\n    const box=","){attempt.failure='side count, width or alignment';failed=true;break}\n    const box=");
inject("      failed=true;break;","      attempt.failure='page or bubble overlap';failed=true;break;");
inject("length>3)){failed=true;break}","length>3)){attempt.failure='interior';failed=true;break}");
inject("   if(failed||boxes.some((b,i)=>i>0&&boxes[i-1].x+boxes[i-1].width>b.x+.6))continue;","   if(failed||boxes.some((b,i)=>i>0&&boxes[i-1].x+boxes[i-1].width>b.x+.6)){attempt.failure??='adjacent box overlap';continue;}\n   attempt.boxes=boxes;");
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
 const reconciled=reconcileCandidateRegions(reconcileStructured(initial,proposals,[],page),proposals,page,[],()=>{});
 for(const [label,components] of [['discovered',reconciled.components],['refined',refineEnrollment(im,matrix,reconciled.components)]]){
  evaluate(fixture.family+'/'+label,im,components,matrix,{corners:initial.corners,truthCorners:fixture.blank.corners});
 }
}
assert(results.some(r=>r.label==='fresh-2/refined'),'Missing focused reproduction');
writeFileSync(process.env.CP29_FRAME_REPORT||'cp29-writing-frames.json',JSON.stringify(results,null,2));
console.log('CP29_FRAME_DIAGNOSTIC_COMPLETE '+JSON.stringify({cases:results.length,productionParity:true,missingHeaderRejected:true}));
