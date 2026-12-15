import {features68} from './scanner-features-v68.js';
import model from './scanner-weights-v68.js';

function dot(x,w,b){
 for(let i=0;i<w.length;i++)b+=x[i]*w[i];
 return b;
}
export function logOdds(x,m){
 if(m.kind==='logit')return dot(x,m.w,m.b);
 if(m.kind==='boost'){
  let score=m.offset;
  for(let node of m.trees){
   while(Array.isArray(node))node=node[Math.fround(x[node[0]])<=node[1]?2:3];
   score+=m.rate*node;
  }
  return score;
 }
 if(m.kind!=='net')throw Error('Invalid ensemble');
 for(const [i,[w,b]] of m.layers.entries()){
  x=w.map((row,j)=>dot(x,row,b[j]));
  if(i<m.layers.length-1)x=x.map(z=>Math.max(0,z));
 }
 return x[0];
}

export function ensemble(input,m=model){
 const {vectors}=features68(input);
 const candidates=vectors.map(({word,x})=>({word,score:logOdds(x,m)})).sort((a,b)=>b.score-a.score);
 const top=candidates[0];
 if(!top||!Number.isFinite(top.score))return {word:null,reason:'no complete candidate',candidates:[]};
 const bound=Math.log((1-1e-7)/1e-7);
 const z=Math.min(bound,Math.max(-bound,top.score));
 const probability=1/(1+Math.exp(-(m.slope*z+m.intercept)));
 const tied=top.score===candidates[1]?.score;
 const word=probability>=m.threshold&&!tied?top.word:null;
 return {word,top:top.word,probability,threshold:m.threshold,candidates,
  reason:tied?'tie':word?'diagnostic proposal':'below threshold'};
}
