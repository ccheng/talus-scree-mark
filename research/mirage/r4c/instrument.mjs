// Generate research-only instrumented copies in the CI checkout. Never commit generated app modules.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function replace(s,a,b){assert.equal(s.split(a).length,2,'unexpected frozen source: '+a);return s.replace(a,b)}
let causal=readFileSync('app/src/cp29/causal.js','utf8');
causal=replace(causal,'function likelihood(g,noise,rich){','function likelihood(g,noise,rich,markWeights=null){');
causal=replace(causal,'for(const opacity of amplitudes)for(let k=0;k<shapes.length;k++){','for(const [ai,opacity] of amplitudes.entries())for(let k=0;k<shapes.length;k++){');
causal=replace(causal,'Math.log(shapeWeights[k]/amplitudes.length)+density(x,mu,sd,noise.rho)','Math.log(markWeights?markWeights[ai*shapes.length+k]:shapeWeights[k]/amplitudes.length)+density(x,mu,sd,noise.rho)');
causal=replace(causal,'function fitSheet(groups,rich,adapt=true){','function fitSheet(groups,rich,adapt=true,markWeights=null){');
causal=replace(causal,'logs:likelihood(g,noise,rich)','logs:likelihood(g,noise,rich,markWeights)');
causal+=`
const defaultMark=amplitudes.flatMap(()=>shapeWeights.map(w=>w/amplitudes.length));
// Labels used ONLY to choose teacher-confirmed positive examples during setup.
// Marginalize latent amplitude/shape with the key's own sheet noise. No per-ID
// outputs; retain broad existing support even with small or biased key samples.
function learnMarked(features,noise){
 const good=features.filter(f=>f.zones.length===2&&f.zones.every(Number.isFinite)&&f.scalar>.035);
 if(good.length<6)return {count:good.length,weights:null};
 const total=defaultMark.map(v=>8*v);
 for(const f of good){
  const x=f.zones.map((v,j)=>v-noise.center[j]),sd=noise.sd.map(v=>Math.hypot(v,.042));
  const logs=amplitudes.flatMap((a,i)=>shapes.map((s,j)=>Math.log(defaultMark[i*shapes.length+j])+density(x,s.map(v=>v*a),sd,noise.rho)));
  sm(logs).forEach((v,i)=>total[i]+=v);
 }
 return {count:good.length,weights:total.map(v=>v/(good.length+8))};
}
function blendMarked(weights,fraction){
 if(weights===null)return null;
 if(!Array.isArray(weights)||weights.length!==defaultMark.length||weights.some(x=>!Number.isFinite(x)||x<=0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-6||![.25,.5].includes(fraction))throw Error('invalid calibration');
 return defaultMark.map((v,i)=>(1-fraction)*v+fraction*weights[i]);
}
export {learnMarked,blendMarked};
`;
writeFileSync('app/src/cp29/mirage-r4c-causal.generated.js',causal);
let engine=readFileSync('app/src/cp29/engine.js','utf8');
engine=replace(engine,"from './causal.js'","from './mirage-r4c-causal.generated.js'");
engine=replace(engine,'function recognize(enrollment,photo,{corners=null,handwriting=false}={}){','function recognize(enrollment,photo,{corners=null,handwriting=false,markCalibration=null,collectCalibration=false}={}){');
engine=replace(engine,'causalFit(groups.filter(g=>g.kind===kind),true,true)','causalFit(groups.filter(g=>g.kind===kind),true,true,markCalibration?.[kind]??null)');
engine=replace(engine,'   return {prob:new Map(fitted.filter(Boolean).flatMap(f=>[...f.prob]))','   if(collectCalibration&&k===0)provenance.calibration={groups,noise:Object.fromEntries([\'mc\',\'nr\'].map((kind,i)=>[kind,fitted[i]?.noise]))};\n   return {prob:new Map(fitted.filter(Boolean).flatMap(f=>[...f.prob]))');
writeFileSync('app/src/cp29/mirage-r4c-engine.generated.js',engine);
