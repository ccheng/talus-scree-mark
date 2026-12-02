// CP28 reproducibility harness; fixture truth is supplied to the scorer only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createReferenceEngine,pin,enginePin} from './cp28-reference-engine.mjs';
const [root,folder,output]=process.argv.slice(2).map(x=>resolve(x)),engine=await createReferenceEngine(root);
function image(f){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:2600**2*4});assert.equal(b.length,f.width*f.height*4);return {id:f.file,width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)};}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'))),rows=[],pageRows=[];
for(const {family,blank,alternate,components,cases} of manifests){
 const reference=image(blank);let pageDiscovery;
 try{pageDiscovery=await engine.discoverPage(reference,blank.corners);}catch(e){pageDiscovery={status:'error',reason:String(e.message??e),automaticAcceptance:false};}
 assert.equal(pageDiscovery.automaticAcceptance,false);
 const actualMC=components.filter(b=>b.kind==='mc').flatMap(b=>b.items),actualNR=components.filter(b=>b.kind==='nr');
 const mcRows=pageDiscovery.mc?.rows??[],nrProposals=pageDiscovery.nr?.proposals??[],scale=pageDiscovery.pixelScale??2.4;
 const dist=(a,b)=>Math.hypot(a[0]/scale-b.x,a[1]/scale-b.y),mcMatch=(r,i)=>r.points.length===i.choices.length&&r.points.every((p,j)=>dist(p,i.choices[j])<i.choices[j].radius),nrMatch=(r,b)=>r.centers?.length===40&&r.centers.every((p,j)=>{const c=b.items[0].slots[j%4].choices.find(c=>c.symbol===String(Math.floor(j/4)));return dist(p,c)<c.radius;});
 const pageRow={family,status:pageDiscovery.status,reason:pageDiscovery.reason??null,expectedMC:actualMC.length,matchedMC:actualMC.filter(i=>mcRows.some(r=>mcMatch(r,i))).length,mcRows:mcRows.length,unmatchedMC:mcRows.filter(r=>!actualMC.some(i=>mcMatch(r,i))).length,expectedNR:actualNR.length,matchedNR:actualNR.filter(b=>nrProposals.some(r=>nrMatch(r,b))).length,nrProposals:nrProposals.length,unmatchedNR:nrProposals.filter(r=>!actualNR.some(b=>nrMatch(r,b))).length,regional:pageDiscovery.regions?.map(r=>({nativeDecision:r.nativeDecision,semantic:r.semantic.initial.status,recovered:r.semantic.recovered.status}))??[]};
 console.log('CP28_PAGE '+JSON.stringify(pageRow));pageRows.push(pageRow);
 const enrollment=engine.enroll({reference,corners:blank.corners,components,alternate:image(alternate),alternateCorners:alternate.corners});
 // Review-only authoring proposals are diagnosed separately from confirmed profile enrollment.
 for(const b of components.filter(b=>b.kind==='nr')){
  const cs=b.items[0].slots.flatMap(s=>s.choices),boxes=b.writingBoxes,S=2.5,l=Math.floor(Math.min(boxes[0].x,...cs.map(c=>c.x-c.radius))*S-8),t=Math.floor(Math.min(boxes[0].y,...cs.map(c=>c.y-c.radius))*S-8),r=Math.ceil(Math.max(boxes.at(-1).x+boxes.at(-1).width,...cs.map(c=>c.x+c.radius))*S+8),bottom=Math.ceil(Math.max(...cs.map(c=>c.y+c.radius))*S+8),w=r-l,h=bottom-t;
  const {ref}=enrollment,pixels=Uint8Array.from({length:w*h},(_,i)=>Math.round(255*ref.pixels[(t+Math.floor(i/w))*ref.width+l+i%w]));
  const q=engine.discoverNRRegion(pixels,w,h);assert.equal(q.automaticAcceptance,false);console.log('CP28_DISCOVERY '+JSON.stringify({family,id:b.id,initial:q.initial.status,recovered:q.recovered.status,automaticAcceptance:q.automaticAcceptance}));
 }
 for(const f of cases){const photo=image(f);for(const mode of ['automatic','manual']){
  const start=performance.now(),q=engine.recognize(enrollment,photo,{corners:mode==='manual'?f.corners:null,handwriting:true});
  const ms=Math.round(performance.now()-start);
  if(f.name==='match-dark'&&mode==='automatic'){
   const without=engine.recognize(enrollment,photo,{handwriting:false}),decision=v=>v.items.map(({id,answer,review,p})=>({id,answer,review,p}));
   assert.equal(q.status,without.status);assert.deepEqual(decision(q),decision(without));assert.ok(without.items.every(i=>i.handwriting===null));
   console.log('CP28_HAND_INVARIANT '+JSON.stringify({family,items:q.items.length,pass:true}));
  }
  const admitted=q.status==='research-read',byId=new Map(q.items.map(i=>[i.id,i]));
  // No label or case metadata is passed to recognize().
  const items=components.flatMap(b=>b.items.map(i=>{const v=byId.get(i.id);return {id:i.id,kind:i.kind,truth:f.truth?.[i.id]??null,unsafe:Boolean(f.review?.[i.id]),answer:v?.answer??null,review:v?.review??true,p:v?.p??null,handwriting:v?.handwriting??null};}));
  const row={family,condition:f.name,mode,valid:f.valid,admitted,reason:q.reason??null,ms,items};
  rows.push(row);console.log('CP28_CASE '+JSON.stringify(row));
 }}
}
const summary={pin,enginePin,scans:rows.length,valid:rows.filter(r=>r.valid).length,validAdmitted:rows.filter(r=>r.valid&&r.admitted).length,invalid:rows.filter(r=>!r.valid).length,invalidAdmitted:rows.filter(r=>!r.valid&&r.admitted).length};
for(const kind of ['mc','nr']){
 const z={correct:0,wrong:0,review:0,notAdmitted:0,unsafeWithheld:0,unsafeAccepted:0};
 for(const r of rows.filter(r=>r.valid))for(const i of r.items.filter(i=>i.kind===kind)){const key=i.unsafe?(i.review||!r.admitted?'unsafeWithheld':'unsafeAccepted'):!r.admitted?'notAdmitted':i.review?'review':i.answer===i.truth?'correct':'wrong';z[key]++;}
 summary[kind]=z;
}
writeFileSync(output,JSON.stringify({summary,pageRows,rows},null,2)+'\n');console.log('CP28_SUMMARY '+JSON.stringify(summary));
assert.ok(pageRows.every(r=>r.status!=='error'),'whole-page discovery execution error');
