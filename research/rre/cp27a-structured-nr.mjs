// CP27a: explicit NR sequence prior, not conditional renormalization on validity.
// Reuses existing causal slot likelihoods, with prior correction, and retains
// separate malformed-format and multiple-mark hypotheses in the normalizer.
// No labelled fitting, no answer key, no relaxed .95 response acceptance.
import {validNR} from './sre-complete-nr-inference.mjs';
const cache=new Map();
const sum=a=>a.reduce((s,v)=>s+v,0);
const dot=(a,b)=>sum(a.map((v,k)=>v*b[k]));
const prior=[.25,.1625,.1625,.1625,.1625,.05,.05];
const classes=['blank','length1','length2','length3','length4','invalid-format','multiple'];
function vocabulary(slots){
 const symbols=slots.map(s=>[' ',...s.choices.map(c=>c.symbol)]),key=JSON.stringify(symbols);
 if(cache.has(key))return cache.get(key);
 const words=[];
 function visit(j,word,indices){if(j===4){if(validNR(word))words.push({word,indices,k:word.trimEnd().length});return;}
 for(let k=0;k<symbols[j].length;k++)visit(j+1,word+symbols[j][k],[...indices,k]);}
 visit(0,'',[]);
 const out={symbols,words};cache.set(key,out);return out;
}
function distribution(v,slots){
 const masses=Array(7).fill(0),best=Array(5).fill(null),bestMass=Array(5).fill(0);
 for(const {word,indices,k} of v.words){
  const p=indices.reduce((a,i,j)=>a*slots[j][i],1);masses[k]+=p;
  if(p>bestMass[k]||best[k]===null){bestMass[k]=p;best[k]=word;}
 }
 const nonMulti=slots.reduce((a,p)=>a*(1-p.at(-1)),1);
 masses[5]=Math.max(0,nonMulti-sum(masses.slice(0,5)));masses[6]=Math.max(0,1-nonMulti);
 return {masses,best,bestMass};
}
function evidence(item,post,slotPrior){
 const v=vocabulary(item.groups);
 if(post.length!==4||slotPrior.length!==3)throw Error('bad NR input');
 const independent=v.symbols.map(s=>[slotPrior[0],...s.slice(1).map(()=>slotPrior[1]/(s.length-1)),slotPrior[2]]);
 const base=distribution(v,independent),obs=distribution(v,post);
 if(base.masses.some(p=>!(p>0)))throw Error('zero prior support');
 // likelihood ratios with a common evidence constant.  Conditional distribution
 // within each class is preserved; illegal/multiple masses never discarded.
 const lik=obs.masses.map((p,k)=>p/base.masses[k]),wordLik=obs.bestMass.map((p,k)=>p/base.masses[k]);
 return {id:item.id,lik,wordLik,words:obs.best,independent:obs.masses,base:base.masses};
}
function postClasses(e,w){const z=dot(e.lik,w);if(!(z>0))throw Error('zero evidence');return e.lik.map((v,k)=>v*w[k]/z);}
function fitPrior(es,adaptive){
 let w=prior.slice();
 if(adaptive)for(let it=0;it<20;it++){
  const total=prior.map(v=>6*v);
  for(const e of es)postClasses(e,w).forEach((v,k)=>total[k]+=v);
  const next=total.map(v=>v/(es.length+6)),d=Math.max(...next.map((v,k)=>Math.abs(v-w[k])));w=next;if(d<1e-5)break;
 }
 return w;
}
function decode(e,w){
 const z=dot(e.lik,w),p=postClasses(e,w),wordP=e.wordLik.map((v,k)=>v*w[k]/z),k=wordP.indexOf(Math.max(...wordP));
 return {best:e.words[k],bestP:wordP[k],legalMass:sum(p.slice(0,5)),invalidFormatMass:p[5],exceptionMass:p[6],classP:p};
}
function decision(item,ds,threshold=.95){
 const ok=item.groups.every(g=>g.frames.every(f=>f.observable)),best=ds[0].best,confidence=Math.min(...ds.map(x=>x.bestP)),review=!ok||ds.some(d=>d.best!==best)||confidence<threshold;
 return {answer:review?null:best,review,p:confidence,best,exception:Math.max(...ds.map(d=>d.exceptionMass)),invalid:Math.max(...ds.map(d=>d.invalidFormatMass)),poses:ds};
}
export {evidence,fitPrior,decode,decision,classes,prior};
