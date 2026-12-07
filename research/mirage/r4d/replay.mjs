import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createBrowserEngine as originalEngine} from '../../../app/src/cp29/engine.js';
import {createBrowserEngine as researchEngine} from '../../../app/src/cp29/mirage-r4c-engine.generated.js';
import {learnMarked,blendMarked} from '../../../app/src/cp29/mirage-r4c-causal.generated.js';
import {proposePageCorners,pageTransform} from '../../../app/src/markerless-registration.js';
import {enrollLandmarks,proposeLandmarkPose} from '../r4b/landmarks.mjs';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const dir=resolve('tests/acceptance/m4/fixtures/r4d'),read=p=>JSON.parse(readFileSync(p,'utf8'));
const layouts=read(resolve(dir,'layouts.json')),completed=read(resolve(dir,'completed.json'));
assert.equal(completed.length,12);assert.equal(layouts.length,12);
const load=async p=>new Uint8Array(readFileSync(resolve('app/assets',p))),orig=await originalEngine({load}),engine=await researchEngine({load});
const photo=f=>({width:f.width,height:f.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(dir,f.file)],{maxBuffer:32*1024*1024}))});
const rows=[],enrollments=[],names=['baseline','blank-reference','key-25','key-50','joint-50'];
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

function outcomes(q,truth){
 return truth.map(t=>{
  if(q.status!=='research-read')return {id:t.id,state:'withheld'};
  const i=q.items.find(i=>i.id===t.id);assert(i);
  if(i.review)return {id:t.id,state:'review',multiple:t.state==='multiple'};
  return {id:t.id,state:t.state!=='multiple'&&(i.answer??'')===(t.rawText??'')?'correct':'wrong',answer:i.answer,multiple:t.state==='multiple'};
 });
}
function evaluate(q,truth,isWrong){
 if(isWrong)return {retake:Number(q.status!=='research-read'),falseAccept:Number(q.status==='research-read')};
 const items=outcomes(q,truth),count=k=>items.filter(i=>i.state===k).length;
 return {retake:Number(q.status!=='research-read'),correct:count('correct'),review:count('review'),wrong:count('wrong'),withheld:count('withheld'),multipleAccepted:items.filter(i=>i.multiple&&i.state==='wrong').length,multipleReview:items.filter(i=>i.multiple&&i.state==='review').length,items};
}
for(const [idx,f] of completed.entries()){
 const a=layouts.find(a=>a.family===f.family),components=a.components.map(b=>b.kind==='nr'?{...b,writingBoxes:b.writingBoxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}))}:b);
 const blank=photo(a.blank),m=pageTransform(page,a.blank.corners),binding=JSON.stringify([f.family,1,components]);
 // Oracle-assisted blank and label enrollment isolates downstream behavior.
 const model=orig.enroll({reference:blank,corners:a.blank.corners,components});
 const self=orig.recognize(model,blank,{corners:a.blank.corners});
 const landmarks=enrollLandmarks(blank,m,a.confirmedLabels,components,binding);
 assert.equal(proposeLandmarkPose(blank,m,landmarks,'other-revision').reason,'revision-mismatch');
 const key=f.scans.find(s=>s.role==='key'),learned={binding,...calibrate(model,photo(key.capture),key.truth)};
 assert.equal(makeCalibration(learned,'other-revision',.5),null);
 const c25=makeCalibration(learned,binding,.25),c50=makeCalibration(learned,binding,.5);
 const record={family:f.family,keyStyle:f.keyStyle,self:self.status,reason:self.reason,landmarks:landmarks.landmarks.length,landmarkBytes:JSON.stringify(landmarks).length,keyAvailable:learned.available,keyModels:learned.models};
 enrollments.push(record);console.log('MIRAGE_R4D_ENROLL '+JSON.stringify({family:f.family,keyStyle:f.keyStyle,self:self.status,keyAvailable:learned.available,landmarks:record.landmarks}));
 const other=completed[(idx+1)%completed.length].scans.find(s=>s.role==='ordinary');
 const normal=f.scans.filter(s=>s.role!=='key');
 const inputs=[...normal,{...other,role:'wrong-form',truth:[]},{...normal[0],role:'corner-offset-control',offset:true}];
 for(const s of inputs){
  const im=photo(s.capture),isWrong=s.role==='wrong-form',t=performance.now();let corners=proposePageCorners(im);
  // Separate mechanism control, not counted as natural photographic accuracy.
  if(s.offset&&corners){const seed=pageTransform(page,corners),shift=[{x:2.8,y:-2.4},{x:614.8,y:-2.4},{x:614.8,y:789.6},{x:2.8,y:789.6}];const {project}=await import('../../../app/src/projective.js');const trial=shift.map(p=>project(seed,p.x,p.y));if(trial.every(p=>p&&p.x>=0&&p.y>=0&&p.x<im.width&&p.y<im.height))corners=trial}
  const q0=orig.recognize(model,im,{corners}),baseMs=performance.now()-t;
  const reproduction=engine.recognize(model,im,{corners});assert.deepEqual(essential(reproduction),essential(q0),'instrumented baseline changed');
  let hint={status:'not-needed'},recoveryCorners=corners,blankRead=q0,bMs=baseMs;
  if(q0.status!=='research-read'&&corners){const t=performance.now();hint=proposeLandmarkPose(im,pageTransform(page,corners),landmarks,binding);if(hint.status==='proposed'){recoveryCorners=hint.corners;blankRead=orig.recognize(model,im,{corners:recoveryCorners})}bMs+=performance.now()-t}
  const result={baseline:{q:q0,ms:baseMs},'blank-reference':{q:blankRead,ms:bMs}};
  for(const [name,c] of [['key-25',c25],['key-50',c50],['joint-50',c50]]){
   const useRecovery=name==='joint-50'&&blankRead.status==='research-read'&&q0.status!=='research-read';
   const t=performance.now(),q=engine.recognize(model,im,{corners:useRecovery?recoveryCorners:corners,markCalibration:c});
   result[name]={q,ms:performance.now()-t+(name==='joint-50'&&q0.status!=='research-read'?bMs:0)};
  }
  const row={family:f.family,keyStyle:f.keyStyle,studentStyle:s.style,role:s.role,mirageCalls:0,hint,arms:{}};
  for(const name of names){const {q,ms}=result[name];const metrics=evaluate(q,s.truth,isWrong);row.arms[name]={...metrics,ms,reason:q.reason}}
  const old=row.arms.baseline.items??[];
  for(const name of names.slice(1)){
   const now=row.arms[name].items??[],transitions={};let newWrong=0,correctLost=0;
   for(const [j,item] of old.entries()){const next=now[j];assert.equal(item.id,next.id);const k=item.state+'->'+next.state;transitions[k]=(transitions[k]??0)+1;if(next.state==='wrong'&&(item.state!=='wrong'||item.answer!==next.answer))newWrong++;if(item.state==='correct'&&next.state!=='correct')correctLost++}
   Object.assign(row.arms[name],{newWrong,correctLost,transitions});
  }
  rows.push(row);writeFileSync('mirage-r4d-results.json',JSON.stringify({enrollments,rows}));
  console.log('MIRAGE_R4D_PAGE '+JSON.stringify({family:f.family,role:s.role,hint:hint.status,arms:Object.fromEntries(names.map(n=>{const {items,transitions,...q}=row.arms[n];return [n,q]}))}));
 }
}
assert.equal(rows.length,72);
const summary={};for(const role of ['ordinary','faint','multiple','curl','wrong-form','corner-offset-control']){
 const a=rows.filter(r=>r.role===role);summary[role]={captures:a.length,proposals:a.filter(r=>r.hint.status==='proposed').length,arms:{}};
 for(const arm of names){const sum={};for(const r of a)for(const [k,v] of Object.entries(r.arms[arm]))if(typeof v==='number'&&k!=='ms')sum[k]=(sum[k]??0)+v;
  const times=a.map(r=>r.arms[arm].ms).sort((a,b)=>a-b);summary[role].arms[arm]={...sum,medianMs:times[Math.floor(times.length/2)]};}
}
const natural=rows.filter(r=>['ordinary','faint','multiple','curl'].includes(r.role));
const acceptance={};
for(const arm of names.slice(1)){
 const sum=k=>natural.reduce((n,r)=>n+(r.arms[arm][k]??0),0),baselineCorrect=natural.reduce((n,r)=>n+r.arms.baseline.correct,0);
 const wrongAccept=summary['wrong-form'].arms[arm].falseAccept;
 acceptance[arm]={naturalCorrectGain:sum('correct')-baselineCorrect,newWrong:sum('newWrong'),correctLost:sum('correctLost'),multipleAccepted:sum('multipleAccepted'),wrongAccept,passes:sum('correct')>baselineCorrect&&sum('newWrong')===0&&sum('correctLost')===0&&sum('multipleAccepted')===0&&wrongAccept===0};
}
writeFileSync('mirage-r4d-results.json',JSON.stringify({completed:true,summary,acceptance,enrollments,rows},null,2));
console.log('MIRAGE_R4D_SUMMARY '+JSON.stringify(summary));console.log('MIRAGE_R4D_ACCEPTANCE '+JSON.stringify(acceptance));
