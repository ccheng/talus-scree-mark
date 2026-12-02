import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {inferV2,inferV3,inferV4,nativeAlign,nativeWordAlign,evaluate} from './engine.mjs';
const folder=resolve(process.argv[2]),m=JSON.parse(readFileSync(resolve(folder,'manifest.json')));
function img(name){return {width:m.width,height:m.height,pixels:Float32Array.from(readFileSync(resolve(folder,name)),p=>p/255)}}
const ref=img(m.reference);
for(const test of m.cases){
 const seed=test.candidates.find(c=>c.name==='page-seed');const initial=img(seed.file),t0=performance.now(),native=nativeAlign(ref,initial,m.groups);
 if(native.status==='candidate'){const r=inferV4(ref,native.image,m.groups,{globalAligned:true});console.log(JSON.stringify({case:test.name,wrongLayout:test.wrongLayout,method:'native-pyramid',correspondence:{matches:native.matches,...native.metrics},outer:evaluate(r,m.truth),identityAlternatives:r.identity,ms:Math.round(performance.now()-t0),identity:'not-qualified'}));}else console.log(JSON.stringify({case:test.name,wrongLayout:test.wrongLayout,method:'native-pyramid',unavailable:true,matches:native.matches}));
 const w0=performance.now(),word=nativeWordAlign(ref,initial);
 if(word.status==='candidate'){const r=inferV4(ref,word.image,m.groups,{globalAligned:true});console.log(JSON.stringify({case:test.name,wrongLayout:test.wrongLayout,method:'native-word',correspondence:{matches:word.matches,...word.metrics},outer:evaluate(r,m.truth),identityAlternatives:r.identity,ms:Math.round(performance.now()-w0),identity:'not-qualified'}));}else console.log(JSON.stringify({case:test.name,wrongLayout:test.wrongLayout,method:'native-word',unavailable:true,matches:word.matches}));
 for(const c of test.candidates){
  if(!c.file){console.log(JSON.stringify({case:test.name,method:c.name,correspondence:c.correspondence,unavailable:true}));continue}
  const start=performance.now(),photo=img(c.file);
  // Compare the two scoring families at exactly the same correspondence.
  // First remove residual local fitting to isolate global alignment quality;
  // second allow the native research engine to refine locally.
  const zero=()=>({dx:0,dy:0});
  const raw=evaluate(inferV2(ref,photo,m.groups,{mode:'raw2',oracle:zero}),m.truth);
  const signed=evaluate(inferV2(ref,photo,m.groups,{mode:'signed',oracle:zero}),m.truth);
  const refined=evaluate(inferV2(ref,photo,m.groups,{mode:'signed'}),m.truth);
  const probabilistic=inferV3(ref,photo,m.groups,{oracle:zero}),outer=inferV4(ref,photo,m.groups,{globalAligned:true});
  console.log(JSON.stringify({case:test.name,wrongLayout:test.wrongLayout,method:c.name,correspondence:c.correspondence,raw,signed,refined,probabilistic:evaluate(probabilistic,m.truth),outer:evaluate(outer,m.truth),identityAlternatives:outer.identity,ms:Math.round(performance.now()-start),identity:'not-qualified'}));
 }
}
