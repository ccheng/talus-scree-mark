// Actual trained HOG/CNN evidence. Isolated cropped glyphs, not sheet recognition.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {instrumentClassifier} from './sre-nr-semantic-structural-fusion.mjs';
import {fitModel} from './sre-hypothesis-fusion.mjs';
const root=resolve(process.argv[2]),input=resolve(process.argv[3]),output=resolve(process.argv[4]);
const hashes={'psa-mc/glyph-bank.f32':'7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b','psa-mc/glyph-bank.json':'82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4','cpas/adapted.f32':'cd0bb644a9d9a311d927f4e454eb1b1e4302978f64c95e3c9280858081d6563a'};
function asset(p){const b=readFileSync(resolve(root,'app/assets',p));assert.equal(createHash('sha256').update(b).digest('hex'),hashes[p]);return b;}
const floats=b=>Float32Array.from({length:b.length/4},(_,i)=>b.readFloatLE(i*4));
const bank=floats(asset('psa-mc/glyph-bank.f32')),meta=JSON.parse(asset('psa-mc/glyph-bank.json')),weights=floats(asset('cpas/adapted.f32'));
assert.equal(bank.length,540*324);assert.equal(weights.length,9098);
const blob={'psa-nr/semantic-lattice.js':'704fa5d108161b7d01f4dd2aeb660a16c34117f3','psa-nr/hog.js':'74ace0a46e9c7152007c2bcc69a2f8b64503c360','cpas-recognition/digit-cnn.js':'bbbd5282bb6d732813c54a620a85c7e8607d15d0'};
function source(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob[p]);return b.toString('utf8');}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')();
const lattice=source('psa-nr/semantic-lattice.js'),{hog324}=load(source('psa-nr/hog.js'),'hog324'),{infer}=load(source('cpas-recognition/digit-cnn.js'),'infer'),cfg={hog324,infer,bank,weights,labels:meta.labels},original=load(lattice,'createClassifier').createClassifier(cfg);
let last=null;const shadow=load(instrumentClassifier(lattice),'createClassifier').createClassifier({...cfg,trace:t=>{last=t}});
const data=JSON.parse(readFileSync(input,'utf8')).map(({mask,...r})=>{
 const a=Uint8Array.from(mask),c=original(a,r.w,r.h,r.w/r.h);last=null;assert.deepEqual(c,shadow(a,r.w,r.h,r.w/r.h));assert.ok(last&&last.distances.every(Number.isFinite)&&last.logits.every(Number.isFinite));
 return {...r,c,distances:last.distances,logits:last.logits,fill:mask.reduce((s,x)=>s+x,0)/mask.length};
});
const train=data.filter(r=>r.split==='train'),cal=data.filter(r=>r.split==='cal'),test=data.filter(r=>r.split==='test');
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const softmax=z=>{const m=Math.max(...z),a=z.map(v=>Math.exp(v-m)),s=a.reduce((x,y)=>x+y,0);return a.map(v=>v/s)};
function rows(r,variant){
 const h=r.distances,c=r.logits,hs=[...h].sort((a,b)=>a-b),cs=[...c].sort((a,b)=>b-a),q=[r.w/r.h,r.fill,Math.log(r.h)],hg=[hs[0],hs[1]-hs[0],mean(h)],cg=[cs[0],cs[0]-cs[1],mean(c)];
 return {y:r.y,xs:Array.from({length:11},(_,k)=>{
  const reject=k===10,hd=reject?0:h[k],cd=reject?0:c[k];
  const hv=[hd,reject?0:hd-hs[0],reject?0:hd-mean(h)],cv=[cd,reject?0:cs[0]-cd,reject?0:cd-mean(c)];
  const g=[...q,...(variant!=='cnn'?hg:[]),...(variant!=='hog'?cg:[])],v=[...(variant!=='cnn'?hv:[]),...(variant!=='hog'?cv:[])];
  return [Number(reject),...v,...g.map(x=>reject?x:0),...(variant==='adaptive'?v.flatMap(x=>[...q,...hg,...cg].map(y=>x*y)):[])];
 })};
}
function evaluate(pred,rs){let nll=0,brier=0,topCorrect=0;const policies={};for(const t of [.8,.9,.95,.99])policies[t]={correct:0,wrong:0,review:0,nonDigitWithheld:0,nonDigitAccepted:0};for(let i=0;i<rs.length;i++){const r=rs[i],p=pred[i],k=p.indexOf(Math.max(...p));nll-=Math.log(Math.max(1e-12,p[r.y]));brier+=p.reduce((s,v,j)=>s+(v-Number(j===r.y))**2,0);topCorrect+=Number(k===r.y);for(const [t,x] of Object.entries(policies)){const accepted=k!==10&&p[k]>=Number(t);if(r.y===10)x[accepted?'nonDigitAccepted':'nonDigitWithheld']++;else x[!accepted?'review':k===r.y?'correct':'wrong']++;}}
return {n:rs.length,nll:nll/rs.length,brier:brier/rs.length,topCorrect,policies};}
const baseline={};for(const r of test){const key=r.y===10?'nonDigit':'digit';baseline[key]??={n:0,hogCorrect:0,cnnCorrect:0,hogGateCorrect:0,hogGateWrong:0,hogGateReview:0};const z=baseline[key];z.n++;z.hogCorrect+=Number(r.c.digit===r.y);z.cnnCorrect+=Number(r.c.cnn===r.y);const ok=r.c.distance<2.2&&r.c.margin>.025;z[!ok?'hogGateReview':r.c.digit===r.y?'hogGateCorrect':'hogGateWrong']++;}
const results={};for(const [name,v,hidden] of [['hogLinear','hog',[]],['cnnLinear','cnn',[]],['jointLinear','joint',[]],['jointANN','joint',[12,6]],['adaptiveLinear','adaptive',[]]]){
 const tr=train.map(r=>rows(r,v)),ca=cal.map(r=>rows(r,v)),te=test.map(r=>rows(r,v)),m=fitModel(tr,{hidden,epochs:70,seed:173});
 const nll=t=>mean(ca.map(r=>-Math.log(Math.max(1e-12,softmax(m.logits(r).map(x=>x/t))[r.y])))),T=[.5,.7,1,1.4,2,3].sort((a,b)=>nll(a)-nll(b))[0],p=te.map(r=>softmax(m.logits(r).map(x=>x/T)));
 results[name]={T,calNll:nll(T),all:evaluate(p,test),byCondition:Object.fromEntries([...new Set(test.map(r=>r.condition))].map(c=>{const ids=test.map((r,i)=>r.condition===c?i:-1).filter(i=>i>=0);return [c,evaluate(ids.map(i=>p[i]),ids.map(i=>test[i]))]}))};
 console.log('GLYPH_MODEL '+JSON.stringify({name,T,...results[name].all}));
}
const summary={train:train.length,cal:cal.length,test:test.length,families:[...new Set(data.map(r=>r.family))],parity:data.length,baseline,results};
writeFileSync(output,JSON.stringify(summary,null,2)+'\n');console.log('GLYPH_SUMMARY '+JSON.stringify(summary));
