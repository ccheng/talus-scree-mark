import {loadSpecialist} from './ocr/tiny-engine.js';
import {infer} from './scanner-character-v69.js';
import {buildSlots,support,alphabet} from './scanner-slots-v69.js';
import weights from './scanner-weights-v72.js';
let session;
function pixels(a){
 if(a?.length!==1444)throw Error('Missing frame');
 return Float32Array.from({length:784},(_,j)=>{
  const x=(j%28+.5)*38/28-.5,y=(Math.floor(j/28)+.5)*38/28-.5;
  const i=Math.floor(y)*38+Math.floor(x),u=x%1,v=y%1;
  const val=255-((1-u)*a[i]+u*a[i+1])*(1-v)-((1-u)*a[i+38]+u*a[i+39])*v;
  return (val/255-.1307)/.3081;
 });
}
const legal=w=>w.length===4&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(w);
const logistic=(x,[w,b])=>1/(1+Math.exp(-w.reduce((s,v,i)=>s+v*x[i],b)));
function features(a,b,seq,state,strict){
 const low=Math.min(...a.slots.map(t=>t.score)),w=a.top;
 const backed=!strict||[...w].every((c,i)=>c!==' '||state[i].state==='blank');
 const matches=seq.map(v=>Number(backed&&v===w));
 const cross=a.slots.map((t,i)=>b.slots[i].p[alphabet.indexOf(t.label)]);
 const mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
 return [low,a.slots.reduce((s,t)=>s*t.score,1),Math.min(...a.slots.map(t=>t.margin)),
 mean(matches.slice(0,3)),mean(matches.slice(3,8)),matches[8],Math.log(Math.max(1e-7,1-low)),
 Number(w.includes(' ')),Number(w.includes('.')),Math.min(...cross),mean(cross),
 mean(a.slots.map((t,i)=>Number(b.slots[i].label===t.label))),state.filter(e=>!['blank','ink'].includes(e.state)).length];
}
export function arbitrate(input,old,digits){
 const slots=buildSlots(input).map((x,i)=>infer([...x,...digits[i]],weights.model));
 const top=slots.map(t=>t.label).join(''),next={slots,top},seq=support(input.reads);
 function hybrid(name){
  const [a,b,cut]=weights[name];
  const score=(u,v,m)=>legal(u.top)?logistic(features(u,v,seq,input.evidence,name==='strict'),m):-1;
  const s=score(old,next,a),t=score(next,old,b),probability=Math.max(s,t);
  const chosen=s>t?old.top:top;
  return {top:probability<0?null:chosen,source:probability<0?null:s>t?'V69':'V70',probability,word:probability>=cut?chosen:null};
 }
 const {w,b,threshold}=weights.model;
 const probability=logistic(features(next,old,seq,input.evidence,false).slice(0,9),[w,b]);
 return {digits,top,probability,word:legal(top)&&probability>=threshold?top:null,padded:hybrid('padded'),strict:hybrid('strict')};
}
export async function compare72(input,old,patches){
 if(old?.slots?.length!==4||patches?.length!==4)throw Error('Incomplete frame');
 const run=await (session??=loadSpecialist(document.querySelector('meta[name="scree-release"]').content));
 const digits=[];
 for(const patch of patches)digits.push(await run(pixels(patch)));
 return arbitrate(input,old,digits);
}
