// Predeclared primary 25% calibration and stricter consensus-only secondary.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createBrowserEngine as originalEngine} from '../../../app/src/cp29/engine.js';
import {createBrowserEngine as researchEngine} from '../../../app/src/cp29/mirage-r4c-engine.generated.js';
import {learnMarked,blendMarked} from '../../../app/src/cp29/mirage-r4c-causal.generated.js';
import {proposePageCorners} from '../../../app/src/markerless-registration.js';
const dir=resolve('tests/acceptance/m4/fixtures/r4d3'),read=p=>JSON.parse(readFileSync(p,'utf8')),layouts=read(resolve(dir,'layouts.json')),completed=read(resolve(dir,'completed.json'));
assert.equal(completed.length,16);assert.equal(layouts.length,16);
const load=async p=>new Uint8Array(readFileSync(resolve('app/assets',p))),orig=await originalEngine({load}),engine=await researchEngine({load});
const photo=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(dir,f.file)],{maxBuffer:32*1024*1024}))});
const rows=[],enrollments=[],names=['baseline','key-25','guarded-25'];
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


function guarded(base,cal,model){
 if(base.status!=='research-read'||cal.status!=='research-read')return base;
 return {...base,items:base.items.map(b=>{
  const c=cal.items.find(i=>i.id===b.id);if(!b.review||c.review||!Number.isFinite(b.p)||b.p<.9)return b;
  // Only lift an abstention when the uncalibrated MAP hypothesis in both
  // independent pose decoders already agrees. Never change accepted answers.
  if(!b.observability?.every(g=>g.every(Boolean)))return b;
  if(b.kind==='mc'){
   const def=model.defs.find(d=>d.id===b.id),a=b.poses?.map(p=>p.indexOf(Math.max(...p)));
   if(!a||a.length!==2||a[0]!==a[1]||a[0]===def.choices.length+1)return b;
   if((a[0]===0?null:def.choices[a[0]-1].symbol)!==c.answer)return b;
  }else{
   if(!b.poses?.every(p=>p.best===c.answer))return b;
  }
  return c;
 })};
}
function outcome(q,t){
 if(q.status!=='research-read')return {id:t.id,kind:t.kind,state:'withheld'};
 const i=q.items.find(i=>i.id===t.id);assert(i);
 const state=i.review?'review':t.state!=='multiple'&&(i.answer??'')===(t.rawText??'')?'correct':'wrong';
 return {id:t.id,kind:t.kind,state,expected:t.rawText,answer:i.answer,confidence:i.p,multiple:t.state==='multiple',observability:i.observability};
}
function evaluate(q,truth,wrong){
 if(wrong)return {retake:Number(q.status!=='research-read'),falseAccept:Number(q.status==='research-read'),items:[]};
 const items=truth.map(t=>outcome(q,t)),n=k=>items.filter(i=>i.state===k).length;
 return {retake:Number(q.status!=='research-read'),correct:n('correct'),review:n('review'),wrong:n('wrong'),withheld:n('withheld'),multipleAccepted:items.filter(i=>i.multiple&&i.state==='wrong').length,multipleReview:items.filter(i=>i.multiple&&i.state==='review').length,items};
}
for(const [idx,f] of completed.entries()){
 const a=layouts.find(a=>a.family===f.family),components=a.components.map(b=>b.kind==='nr'?{...b,writingBoxes:b.writingBoxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}))}:b);
 const blank=photo(a.blank),binding=JSON.stringify([f.family,1,components]),model=orig.enroll({reference:blank,corners:a.blank.corners,components});
 const key=f.scans.find(s=>s.role==='key'),learned={binding,...calibrate(model,photo(key.capture),key.truth)};
 assert.equal(makeCalibration(learned,'other-revision',.25),null);
 const calibration=makeCalibration(learned,binding,.25),record={family:f.family,keyStyle:f.keyStyle,keyAvailable:learned.available,models:learned.models};enrollments.push(record);
 const other=completed[(idx+1)%completed.length].scans.find(s=>s.role==='ordinary');
 for(const s of [...f.scans.filter(s=>s.role!=='key'),{...other,role:'wrong-form',truth:[]}]){
  const im=photo(s.capture),corners=proposePageCorners(im),t=performance.now(),b=orig.recognize(model,im,{corners}),baseMs=performance.now()-t;
  assert.deepEqual(essential(engine.recognize(model,im,{corners})),essential(b));
  const start=performance.now(),q=engine.recognize(model,im,{corners,markCalibration:calibration}),calMs=performance.now()-start;
  const guardedStart=performance.now(),g=guarded(b,q,model),guardMs=performance.now()-guardedStart;
  const row={family:f.family,role:s.role,keyStyle:f.keyStyle,studentStyle:s.style,mirageCalls:0,arms:{}};
  for(const [name,result,ms] of [['baseline',b,baseMs],['key-25',q,calMs],['guarded-25',g,baseMs+calMs+guardMs]]){
   row.arms[name]={...evaluate(result,s.truth,s.role==='wrong-form'),reason:result.reason,ms};
  }
  const old=row.arms.baseline.items;
  for(const name of names.slice(1)){
   const now=row.arms[name].items;let newWrong=0,correctLost=0;
   for(const [j,a] of old.entries()){const z=now[j];assert.equal(a.id,z.id);if(z.state==='wrong'&&(a.state!=='wrong'||a.answer!==z.answer))newWrong++;if(a.state==='correct'&&z.state!=='correct')correctLost++}
   Object.assign(row.arms[name],{newWrong,correctLost});
  }
  rows.push(row);writeFileSync('mirage-r4d3-results.json',JSON.stringify({enrollments,rows}));
  console.log('MIRAGE_R4D3_PAGE '+JSON.stringify({family:f.family,role:s.role,arms:Object.fromEntries(names.map(n=>{const {items,...a}=row.arms[n];return [n,a]}))}));
 }
}
assert.equal(rows.length,80);
const summary={};for(const role of ['ordinary','faint','very-faint','multiple','wrong-form']){
 const a=rows.filter(r=>r.role===role);summary[role]={captures:a.length,arms:{}};
 for(const arm of names){const sum={};for(const r of a)for(const [k,v] of Object.entries(r.arms[arm]))if(typeof v==='number'&&k!=='ms')sum[k]=(sum[k]??0)+v;
  const times=a.map(r=>r.arms[arm].ms).sort((a,b)=>a-b);summary[role].arms[arm]={...sum,medianMs:times[Math.floor(times.length/2)]};}
}
const normal=rows.filter(r=>r.role!=='wrong-form'),gate={};
for(const arm of names.slice(1)){
 const sum=k=>normal.reduce((n,r)=>n+(r.arms[arm][k]??0),0),gain=sum('correct')-normal.reduce((n,r)=>n+r.arms.baseline.correct,0),wrongAccept=summary['wrong-form'].arms[arm].falseAccept;
 gate[arm]={gain,newWrong:sum('newWrong'),correctLost:sum('correctLost'),multipleAccepted:sum('multipleAccepted'),wrongAccept,passes:gain>0&&sum('newWrong')===0&&sum('correctLost')===0&&sum('multipleAccepted')===0&&wrongAccept===0};
}
const errors=normal.flatMap(r=>r.arms.baseline.items.filter(i=>i.state==='wrong').map(i=>({family:r.family,role:r.role,keyStyle:r.keyStyle,studentStyle:r.studentStyle,...i,calibrated:r.arms['key-25'].items.find(t=>t.id===i.id),guarded:r.arms['guarded-25'].items.find(t=>t.id===i.id)})));
writeFileSync('mirage-r4d3-results.json',JSON.stringify({completed:true,summary,gate,errors,enrollments,rows},null,2));
console.log('MIRAGE_R4D3_SUMMARY '+JSON.stringify(summary));console.log('MIRAGE_R4D3_GATE '+JSON.stringify(gate));console.log('MIRAGE_R4D3_BASELINE_ERRORS '+JSON.stringify(errors.map(e=>({family:e.family,role:e.role,kind:e.kind,expected:e.expected,answer:e.answer,confidence:e.confidence}))));
