import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {backgroundStrip,completionFeatures,samplePatch} from '../../app/src/cpas-recognition/spatial.js';
import {createPredictor} from '../../app/src/cpas-recognition/forest.js';
import {inferV4,stressFixture,evaluate,evaluateStress} from './engine.mjs';
const assets=resolve('app/assets/cpas');
const predict=createPredictor(JSON.parse(readFileSync(resolve(assets,'completion-native.json'))),new Uint8Array(readFileSync(resolve(assets,'completion.bin'))));
const eye=[1,0,0,0,1,0,0,0,1];
const gray=im=>({width:im.width,height:im.height,values:Uint8Array.from(im.pixels,p=>Math.round(p*255))});
function posterior(ratios){
 const n=ratios.length,h=[{state:'blank',indices:[],log:Math.log(.18)}];
 for(let i=0;i<n;i++){h.push({state:'single',indices:[i],log:Math.log(.76/n)+ratios[i]});for(let j=i+1;j<n;j++)h.push({state:'multiple',indices:[i,j],log:Math.log(.06/(n*(n-1)/2))+ratios[i]+ratios[j]});}
 const max=Math.max(...h.map(q=>q.log)),norm=h.reduce((sum,q)=>sum+Math.exp(q.log-max),0);h.sort((a,b)=>b.log-a.log);const q=h[0],modelProbability=Math.exp(q.log-max)/norm,state=modelProbability>=.985?q.state:'review';
 return {state,index:state==='single'?q.indices[0]:null,indices:state==='multiple'?q.indices:[],modelProbability};
}
const clip=(v,a,b)=>Math.min(b,Math.max(a,v));
function compare(ref,photo,groups,outer){
 const a=gray(ref),b=gray(photo),strict=[],forest=[],fused=[];
 for(const g of groups){
  const prior=outer.results.find(r=>r.id===g.id),nr=g.id.includes('.');
  const p=g.choices[0],q=g.choices[1],strip=backgroundStrip(Math.hypot(q.x-p.x,q.y-p.y)/p.r),rotate=Math.abs(q.y-p.y)>Math.abs(q.x-p.x);
  const probabilities=g.choices.map((c,i)=>{
   const t=prior.transforms[i],bubble={x:c.x,y:c.y,radius:c.r};
   const observed=samplePatch(b,[1,0,t.dx,0,1,t.dy,0,0,1],bubble,rotate),blank=samplePatch(a,eye,bubble,rotate);
   const features=observed&&blank&&completionFeatures(observed,blank,strip,nr);return features?predict(features):null;
  });
  if(probabilities.some(p=>!p)){for(const list of [strict,forest,fused])list.push({id:g.id,state:'review',index:null});continue}
  const states=probabilities.map(p=>p.indexOf(Math.max(...p))),marked=states.flatMap((s,i)=>s===2?[i]:[]);
  const strictState=states.includes(1)?'review':marked.length===0?'blank':marked.length===1?'single':'multiple';
  strict.push({id:g.id,state:strictState,index:strictState==='single'?marked[0]:null,indices:strictState==='multiple'?marked:[]});
  const logOdds=probabilities.map(p=>{const v=clip(p[2]+.5*p[1],.02,.98);return Math.log(v/(1-v))});
  forest.push({id:g.id,...posterior(logOdds)});
  // Correlated evidence: log-opinion pool, not independent probabilities.
  fused.push({id:g.id,...posterior(prior.ratios.map((v,i)=>.8*clip(v,-12,12)+.2*logOdds[i]))});
 }
 return {strict:{results:strict},forest:{results:forest},fused:{results:fused}};
}
for(const [seed,level] of [[1111,.5],[2222,1],[3333,1.5],[4444,2]]){
 const f=stressFixture(seed,level),r=inferV4(f.reference,f.photo,f.groups),p=compare(f.reference,f.photo,f.groups,r);
 console.log(JSON.stringify({stress:seed,level,outer:evaluateStress(r,f.truth),cpasStrict:evaluateStress(p.strict,f.truth),cpasSoft:evaluateStress(p.forest,f.truth),fused:evaluateStress(p.fused,f.truth)}));
}
const dir=resolve(process.argv[2]),m=JSON.parse(readFileSync(resolve(dir,'manifest.json')));
const image=file=>({width:m.width,height:m.height,pixels:Float32Array.from(readFileSync(resolve(dir,file)),p=>p/255)});
const ref=image(m.reference);
for(const test of m.cases){const c=test.candidates.find(c=>c.name==='sift');if(!c?.file)continue;const photo=image(c.file),r=inferV4(ref,photo,m.groups,{globalAligned:true}),p=compare(ref,photo,m.groups,r);console.log(JSON.stringify({photoCase:test.name,wrongLayout:test.wrongLayout,outer:evaluate(r,m.truth),cpasStrict:evaluate(p.strict,m.truth),cpasSoft:evaluate(p.forest,m.truth),fused:evaluate(p.fused,m.truth),identity:'characterization-only'}));}
