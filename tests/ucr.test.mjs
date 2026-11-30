import test from 'node:test';
import assert from 'node:assert/strict';
import {guidedBlockFits,guidedGlobalFit,applyGuidedTransform} from '../app/src/completed-structure.js';
import {applyWritingConsensus,writingText,validatedWritingBoxes,corroborateWriting} from '../app/src/completed-handwriting.js';
import {profileRecord} from '../app/src/profile-store.js';
import {createMarkerlessProfile} from '../app/src/profile-authoring.js';
import {outlines} from '../app/src/psa-mc/raster.js';
const page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
const mc=(id,x,y)=>({id:'b'+id,kind:'mc',bounds:{x:x-5,y:y-5,width:62,height:10},items:[{id,kind:'mc',bounds:{x:x-5,y:y-5,width:62,height:10},choices:[...'ABCD'].map((symbol,i)=>({symbol,x:x+17*i,y,radius:3.5}))}]});
const nr=(id,x,y)=>({id:'b'+id,kind:'nr',bounds:{x:x-6,y:y-16,width:54,height:126},items:[{id,kind:'nr',bounds:{x:x-6,y:y-16,width:54,height:126},slots:Array.from({length:4},(_,c)=>({id:id+'.'+c,choices:[...((c===1||c===2)?[{symbol:'.',x:x+c*14,y:y-11,radius:2.5}]:[]),...Array.from({length:10},(_,r)=>({symbol:String(r),x:x+c*14,y:y+r*11,radius:4}))]}))}]});
const profile={page,components:[mc('MC1',70,90),mc('MC2',70,275),mc('MC3',205,130),mc('MC4',205,250),nr('NR1',310,155),nr('NR2',480,155)]};
const choices=b=>b.items.flatMap(i=>i.choices??i.slots.flatMap(s=>s.choices));
const observed=profile.components.flatMap(choices);
const confident=symbol=>({symbol,confident:true,confidence:.98,gate:{blank:0}});
const reading=(text)=>[...text].map(confident);
test('UCR: guided global fit uses held-out, distributed geometric observations',()=>{
 const a=observed.map(q=>({...q,x:q.x+.007*(q.y-175)+.9,y:q.y-.004*(q.x-250)-.6}));
 const result=guidedGlobalFit(profile,a);assert.ok(result,JSON.stringify(result));
 assert.ok(result.witnesses.heldOut>=12);assert.ok(result.witnesses.after<.1);
 assert.deepEqual(guidedGlobalFit(profile,[]),null);
 const m=applyGuidedTransform([1,0,0,0,1,0,0,0,1],result);assert.equal(m.length,9);
});
test('UCR: multiple small block refinements preserve identity and held-out evidence, reject full-row displacement',()=>{
 const a=profile.components.flatMap(b=>choices(b).map(q=>({...q,x:q.x+(b.id==='bNR1'?1.4:b.id==='bNR2'?-1.5:0),y:q.y+.55})));
 const fits=guidedBlockFits(profile,a,['bNR1','bNR2']);
 assert.equal(fits.length,2);assert.deepEqual(fits.map(f=>f.itemIds),[['NR1'],['NR2']]);
 assert.ok(fits.every(f=>f.heldOut>=9&&f.after<.01));
 const accumulated=profile.components.flatMap(b=>choices(b).map(q=>({...q,x:q.x+(b.id==='bNR1'?2.8:b.id==='bNR2'?-2.8:0),y:q.y+.4})));
 assert.equal(guidedBlockFits(profile,accumulated,['bNR1','bNR2']).length,2);
 const wrong=a.map(q=>({...q,y:q.y+11}));
 assert.equal(guidedBlockFits(profile,wrong,['bNR1','bNR2']).length,0);
});
test('UCR: same hollow/marked circle front end observes filled and unfilled sites',()=>{
 const w=180,h=120,im=new Uint8Array(w*h).fill(240);
 for(const [cx,cy,filled] of [[35,45,false],[70,45,true],[105,45,false],[140,45,true]]){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=Math.hypot(x-cx,y-cy);if(filled?r<=7:r>=5.8&&r<=7.2)im[y*w+x]=20;}
 }
 const rings=outlines(im,w,h,{marked:true,minRadius:4,maxRadius:10});
 assert.ok([35,70,105,140].every(x=>rings.some(p=>Math.hypot(p[0]-x,p[1]-45)<2)),JSON.stringify(rings));
});
test('UCR: OCR is corroboration, never a silent override of OMR',()=>{
 const item={id:'NR1',kind:'nr',status:'single',review:false,rawText:'1.25',reasons:[]};
 assert.equal(writingText(reading('1.25')),'1.25');
 assert.equal(writingText([confident('7'),confident('2'),{gate:{blank:.99}},{gate:{blank:.99}}]),'72');
 assert.equal(writingText(reading('1..2')),null);
 assert.equal(writingText(reading('0123')),null);
 const same=applyWritingConsensus(item,reading('1.25'));assert.equal(same.writingEvidence.status,'agreement');assert.equal(same.review,false);
 const conflict=applyWritingConsensus(item,reading('1.28'));assert.equal(conflict.rawText,'1.25');assert.equal(conflict.review,true);
 const legacy=applyWritingConsensus(item,reading('1.28'),{enrolled:false});assert.equal(legacy.review,false);assert.equal(legacy.writingEvidence.status,'advisory');
 const unreadable=applyWritingConsensus({...item,status:'multiple',rawText:null,review:true},reading('1.25'));assert.equal(unreadable.rawText,null);assert.equal(unreadable.review,true);
 const partial=applyWritingConsensus(item,[...reading('1.2'),{symbol:'5',confidence:.3}]);
 assert.equal(partial.writingEvidence.status,'partial-agreement');assert.equal(partial.writingEvidence.matched,3);assert.equal(partial.review,false);
 const partialConflict=applyWritingConsensus(item,[...reading('1.8'),{symbol:'5',confidence:.3}]);assert.equal(partialConflict.writingEvidence.status,'partial-advisory');assert.equal(partialConflict.rawText,'1.25');assert.equal(partialConflict.review,false);
});
test('UCR: safe writing-box geometry round-trips profile storage and rejects overlap or partial group',async()=>{
 const n=profile.components.find(b=>b.kind==='nr'),item=n.items[0];
 const boxes=Object.fromEntries(item.slots.map((s,c)=>[s.id,{x:310+c*14-6,y:113,width:12,height:22,pixels:'discard'}]));
 const p=createMarkerlessProfile({id:'ucr',revision:1,name:'UCR',page,components:[n],writingBoxes:boxes});
 assert.equal(Object.keys(p.writingBoxes).length,4);
 assert.ok(!JSON.stringify(profileRecord(p)).includes('discard'));
 const partial={...boxes};delete partial[item.slots[0].id];assert.throws(()=>validatedWritingBoxes(partial,page,[n]),/complete group/);
 assert.throws(()=>validatedWritingBoxes({...boxes,[item.slots[0].id]:{x:304,y:150,width:12,height:22}},page,[n]),/does not match/);
 const rejected={status:'retake',registration:{status:'retake'},items:[]};assert.equal(await corroborateWriting({},p,rejected),rejected);
 // Exercise the actual application consensus entry point with a deterministic
 // classifier to separate integration from accuracy of the CPAS model.
 const image={width:612,height:792,pixels:new Uint8ClampedArray(612*792*4).fill(255)};
 const itemRead={id:item.id,kind:'nr',status:'single',review:false,rawText:'1.25',reasons:[]},read={status:'read',registration:{status:'registered',pageToSource:[1,0,0,0,1,0,0,0,1]},items:[itemRead]};
 let i=0;const result=await corroborateWriting(image,p,read,{writingModel:{},observe:()=>confident('1.28'[i++])});
 assert.equal(result.items[0].rawText,'1.25');assert.equal(result.items[0].review,true);
});
