import {buildSlots,support,alphabet} from './scanner-slots-v69.js';
import model from './scanner-weights-v69.js';

const dot=(x,w,b)=>w.reduce((s,a,j)=>s+x[j]*a,b);
export function infer(x,m){
 if(m.kind==='trees'){
  const z=m.bias.slice();
  for(const trees of m.trees)trees.forEach((node,j)=>{
   while(Array.isArray(node))node=node[Math.fround(x[node[0]])<=node[1]?2:3];
   z[j]+=m.rate*node;
  });
  x=z;
 }else{
  for(const [i,[w,b]] of m.layers.entries()){
   x=w.map((row,k)=>dot(x,row,b[k]));
   if(i<m.layers.length-1)x=x.map(v=>Math.max(0,v));
  }
 }
 const max=Math.max(...x),exp=x.map(v=>Math.exp(v-max)),sum=exp.reduce((a,b)=>a+b,0);
 const p=exp.map(v=>v/sum),sorted=p.slice().sort((a,b)=>b-a);
 return {label:alphabet[x.indexOf(max)],score:sorted[0],margin:sorted[0]-sorted[1],p};
}
export function character69(input,m=model){
 if(!m||input.slots?.length!==4||input.evidence?.length!==4)return {word:null,reason:'missing frame or scores'};
 const slots=buildSlots(input).map(x=>infer(x,m));
 const top=slots.map(t=>t.label).join('');
 const supportFlags=support(input.reads).map(w=>Number(w===top));
 const low=Math.min(...slots.map(t=>t.score)),gap=Math.min(...slots.map(t=>t.margin));
 const features=[low,slots.reduce((p,t)=>p*t.score,1),gap,
  supportFlags.slice(0,3).reduce((a,b)=>a+b,0)/3,supportFlags.slice(3,8).reduce((a,b)=>a+b,0)/5,
  supportFlags[8],Math.log(Math.max(1e-7,1-low)),Number(top.includes(' ')),Number(top.includes('.'))];
 const probability=1/(1+Math.exp(-dot(features,m.w,m.b)));
 const valid=top.length===4&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(top);
 const word=valid&&gap>0&&probability>=m.threshold?top:null;
 return {top,slots,word,probability,threshold:m.threshold,
  reason:!valid?'invalid or blank':gap===0?'tied slot':word?'diagnostic proposal':'below threshold'};
}
