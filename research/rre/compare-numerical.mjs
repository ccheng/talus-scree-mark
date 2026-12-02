import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {inferV4,nativeAlign,nativeWordAlign,evaluateStress,adaptiveResponse} from './engine.mjs';
const folder=resolve(process.argv[2]),m=JSON.parse(readFileSync(resolve(folder,'manifest.json')));
const image=file=>({width:m.width,height:m.height,pixels:Float32Array.from(readFileSync(resolve(folder,file)),p=>p/255)});
const ref=image(m.reference);
function identity(r){
 const best=r.identity.flatMap(b=>b.alternatives.map(a=>({...a,block:b.block}))).sort((a,b)=>b.mean-a.mean)[0];
 // Research-only threshold specified from procedural controls; report
 // the continuous evidence as well. No known contradiction != identity.
 return {state:best&&best.mean>.25&&best.witnesses>=3?'alternative-supported':'no-known-row-contradiction',best};
}
for(const test of m.cases){
 const seed=image(test.candidates[0].file),native=[{name:'native-pyramid',...nativeAlign(ref,seed,m.groups)},{name:'native-word',...nativeWordAlign(ref,seed)}];
 const candidates=[...test.candidates.map(c=>({...c,image:c.file?image(c.file):null})),...native];
 for(const c of candidates){
  if(!c.image){console.log(JSON.stringify({numerical:test.name,method:c.name,unavailable:true,matches:c.matches??c.correspondence?.matches}));continue}
  const r=inferV4(ref,c.image,m.groups,{globalAligned:true});
  console.log(JSON.stringify({numerical:test.name,method:c.name,wrongLayout:test.wrongLayout,identity:identity(r),metrics:test.truth?evaluateStress(r,test.truth):null,adaptive:test.truth?Object.fromEntries([.026,.018].flatMap(sigmaFloor=>[.90,.95].map(blank=>{const q=adaptiveResponse(r,{sigmaFloor,blank});return ['s'+sigmaFloor+'b'+blank,{metrics:evaluateStress(q,test.truth),weights:q.weights}]}))):null,correspondence:c.correspondence??c.metrics}));
 }
}
