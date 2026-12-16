import {buildSlots,alphabet,align} from './scanner-slots-v69.js';
import {infer} from './scanner-character-v69.js';
import weights from './scanner-weights-v73.js';

export function compare73(input){
 const slots=buildSlots(input);
 const keys=['raw','padded','attenuated','full','two','four','eight','fourteen','normalized'];
 const extra=slots.map(()=>[]),inherited=slots.map(x=>x.slice()),strips=new Map();
 keys.forEach((k,i)=>{
  const r=input.reads?.[k],a=align(r);
  a.forEach((t,j)=>{
   const v=Array(11).fill(0);
   if(t&&/^[0-9.]$/.test(t.label))v[alphabet.indexOf(t.label)]=r.confidence??0;
   extra[j].push(...v);
   inherited[j].splice(143+i*15,12,...v,Math.max(...v));
  });
  if(!a.some(Boolean)||a.some((t,j)=>!t&&input.evidence[j].state!=='blank'))return;
  const word=a.map(t=>t?.label??' ').join('');
  if(!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(word))return;
  if(!strips.has(word))strips.set(word,[]);
  strips.get(word).push(k);
 });
 const words={},scores=[];
 for(const [name,model] of Object.entries(weights)){
  const features=name==='native'?slots:name==='inherited'?inherited:slots.map((x,j)=>x.concat(extra[j]));
  const pred=features.map(x=>infer(x,model));
  scores.push(pred);
  words[name]=pred.map(t=>t.label).join('');
 }
 const candidates=[...new Set([...Object.values(words),...strips.keys()])].filter(w=>/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(w)).map(word=>{
  const views=strips.get(word)??[];
  const x=scores.flatMap(a=>{
   const p=a.map((s,j)=>s.p[alphabet.indexOf(word[j])]);
   return [Number(a.map(s=>s.label).join('')===word),Math.min(...p),p.reduce((v,t)=>v*t,1),p.reduce((v,t)=>v+t,0)/4];
  });
  for(const family of [keys.slice(0,3),keys.slice(3,8),keys.slice(8)]){
   const a=views.filter(k=>family.includes(k));
   x.push(a.length/family.length,Math.max(0,...a.map(k=>input.reads[k].confidence??0)));
  }
  return {word,x};
 });
 return {...words,candidates,strips:Array.from(strips,([word,views])=>({word,views})).sort((a,b)=>b.views.length-a.views.length)};
}
