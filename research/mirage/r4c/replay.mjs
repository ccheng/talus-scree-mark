import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createBrowserEngine as originalEngine} from '../../../app/src/cp29/engine.js';
import {createBrowserEngine as researchEngine} from '../../../app/src/cp29/mirage-r4c-engine.generated.js';
import {learnMarked,blendMarked} from '../../../app/src/cp29/mirage-r4c-causal.generated.js';
import {proposePageCorners} from '../../../app/src/markerless-registration.js';
const dir=resolve('tests/acceptance/m4/fixtures'),read=p=>JSON.parse(readFileSync(p,'utf8'));
const layouts=read(resolve(dir,'mirage-r4-layouts.json')),completed=read(resolve(dir,'mirage-r4-completed.json')),stress=read(resolve(dir,'r4c-stress/mirage-r4-completed.json')),stressLayouts=read(resolve(dir,'r4c-stress/mirage-r4-layouts.json'));
assert.equal(completed.length,10);assert.equal(stress.length,10);assert.deepEqual(layouts,stressLayouts);
const load=async p=>new Uint8Array(readFileSync(resolve('app/assets',p))),orig=await originalEngine({load}),engine=await researchEngine({load});
const photo=(f,sub='')=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(dir,sub,f.file)],{maxBuffer:32*1024*1024}))});
const rows=[],enrollments=[];
const essential=q=>({status:q.status,reason:q.reason,items:q.items.map(i=>({id:i.id,answer:i.answer,review:i.review,p:i.p}))});
function calibrate(model,key,truth){
 const byId=new Map(truth.map(t=>[t.id,t.rawText]));const q=engine.recognize(model,key,{collectCalibration:true});
 if(q.status!=='research-read')return {available:false,reason:q.reason,models:{}};
 const {groups,noise}=q.provenance.calibration,positive={mc:[],nr:[]};
 for(const g of groups){
  const def=model.defs.find(d=>d.id===g.id);assert(def);
  const item=g.kind==='mc'?g.id:g.id.split('.')[0],slot=g.kind==='mc'?0:Number(g.id.split('.')[1])-1;
  const ch=byId.get(item)?.[slot];if(!ch||ch===' ')continue;
  const idx=def.choices.findIndex(c=>c.symbol===ch);assert(idx>=0);positive[g.kind].push(g.features[idx]);
 }
 return {available:true,models:Object.fromEntries(['mc','nr'].map(k=>[k,learnMarked(positive[k],noise[k])]))};
}
function makeCalibration(envelope,binding,fraction){
 if(envelope.binding!==binding)return null;
 return Object.fromEntries(['mc','nr'].map(k=>[k,blendMarked(envelope.models[k]?.weights??null,fraction)]));
}
function evaluate(q,truth,wrongForm){
 if(wrongForm)return {retake:Number(q.status!=='research-read'),falseAccept:Number(q.status==='research-read')};
 if(q.status!=='research-read')return {retake:1,correct:0,review:0,wrong:0,withheld:truth.length,correctMultipleReview:0,multipleAccepted:0};
 let correct=0,review=0,wrong=0,correctMultipleReview=0,multipleAccepted=0;
 for(const t of truth){
  const i=q.items.find(i=>i.id===t.id);assert(i);
  if(t.state==='multiple'){if(i.review){review++;correctMultipleReview++}else{wrong++;multipleAccepted++}continue;}
  if(i.review){review++;continue}
  if((i.answer??'')===(t.rawText??''))correct++;else wrong++;
 }
 return {retake:0,correct,review,wrong,withheld:0,correctMultipleReview,multipleAccepted};
}
for(const [idx,f] of completed.entries()){
 const a=layouts.find(a=>a.family===f.family),components=a.components.map(b=>b.kind==='nr'?{...b,writingBoxes:b.writingBoxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}))}:b);
 const model=orig.enroll({reference:photo(a.blank),corners:a.blank.corners,components});
 const binding=JSON.stringify([f.family,1,components]);const key=f.scans.find(s=>s.role==='key');
 const learned={binding,...calibrate(model,photo(key.capture),key.truth)};
 assert.equal(makeCalibration(learned,'wrong-revision',.25),null);
 const arms={'baseline':null,'shrink-25':makeCalibration(learned,binding,.25),'shrink-50':makeCalibration(learned,binding,.5)};
 const record={family:f.family,available:learned.available,reason:learned.reason,models:learned.models,serializedBytes:JSON.stringify(learned.models).length};
 enrollments.push(record);console.log('MIRAGE_R4C_KEY '+JSON.stringify(record));
 const other=completed[(idx+1)%completed.length].scans.find(s=>s.role==='student');
 const inputs=[...f.scans.filter(s=>s.role==='student').map(s=>({...s,sub:''})),...stress.find(s=>s.family===f.family).scans.filter(s=>s.role.startsWith('stress-')).map(s=>({...s,sub:'r4c-stress'})),{...other,role:'wrong-form',sub:''}];
 for(const s of inputs){
  const im=photo(s.capture,s.sub),corners=proposePageCorners(im),row={family:f.family,role:s.role,arms:{},mirageCalls:0};
  const t=performance.now(),baseline=orig.recognize(model,im,{corners}),baseMs=performance.now()-t;
  const uncalibrated=engine.recognize(model,im,{corners});assert.deepEqual(essential(uncalibrated),essential(baseline),'instrumented baseline changed');
  for(const [name,markCalibration] of Object.entries(arms)){
   const t=performance.now(),q=name==='baseline'?baseline:engine.recognize(model,im,{corners,markCalibration}),ms=name==='baseline'?baseMs:performance.now()-t;
   // Record paired differences at individual response level. Do not use key
   // answers when recognizing the student, or select an arm using student truth.
   row.arms[name]={...evaluate(q,s.truth,s.role==='wrong-form'),ms,reason:q.reason};
  }
  rows.push(row);writeFileSync('mirage-r4c-results.json',JSON.stringify({enrollments,rows}));console.log('MIRAGE_R4C_PAGE '+JSON.stringify(row));
 }
}
assert.equal(rows.length,50);assert.equal(enrollments.length,10);
const summary={};
for(const role of ['student','stress-faint','stress-multiple','wrong-form']){
 const a=rows.filter(r=>r.role===role);summary[role]={captures:a.length,arms:{}};
 for(const arm of ['baseline','shrink-25','shrink-50']){
  const sum={};for(const r of a)for(const [k,v] of Object.entries(r.arms[arm]))if(typeof v==='number'&&k!=='ms')sum[k]=(sum[k]??0)+v;
  const times=a.map(r=>r.arms[arm].ms).sort((a,b)=>a-b);summary[role].arms[arm]={...sum,medianMs:times[Math.floor(times.length/2)]};
 }
}
writeFileSync('mirage-r4c-results.json',JSON.stringify({completed:true,summary,enrollments,rows},null,2));console.log('MIRAGE_R4C_SUMMARY '+JSON.stringify(summary));
