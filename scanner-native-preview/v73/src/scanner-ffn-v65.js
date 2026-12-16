import linear from './scanner-linear-v65.js';
import model from './scanner-weights-v65.js';
export const labels=[...'0123456789.','blank','other'];
const cache=new Map();
function decode(model){
 let size=model.inputs;
 return model.layers.map(({output,weights,scale})=>{
  const raw=atob(weights);
  if(raw.length!==2*(size+1)*output)throw Error('Unexpected HOG layer size');
  const values=new Float64Array(raw.length/2);
  for(let i=0;i<values.length;i++){
   const bits=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);
   values[i]=(bits<<16>>16)*scale;
  }
  size=output;
  return {output,values};
 });
}
export function inferLinear(input){return inferHog(input,linear);}
export function inferHog(input,modelOverride=model){
 const selected=modelOverride;
 if(input.length!==340||!input.every(Number.isFinite))throw Error('Invalid HOG features');
 if(!cache.has(selected))cache.set(selected,decode(selected));
 const layers=cache.get(selected);
 let x=input.subarray(0,selected.inputs);
 for(const [index,{output,values}] of layers.entries()){
  const y=values.slice(output*x.length);
  for(let i=0;i<x.length;i++){
   const v=index?Math.max(0,x[i]):x[i];
   if(v)for(let j=0;j<output;j++)y[j]+=v*values[i*output+j];
  }
  x=y;
 }
 const best=Math.max(...x),winner=x.indexOf(best);
 const confidence=1/x.reduce((sum,z)=>sum+Math.exp((z-best)/selected.temperature),0);
 return {label:labels[winner],confidence,distribution:Array.from(x,z=>confidence*Math.exp((z-best)/selected.temperature))};
}

// Keep raw top classes distinct from a diagnostic four-position transcription.
export function hogWord(slots){
 const word=slots.map(({kind,hog})=>{
  if(!hog||kind==='uncertain')return '?';
  if(kind==='blank')return hog.label==='blank'?' ':'?';
  if(hog.label==='.')return '.';
  return kind==='ink'&&/^[0-9]$/.test(hog.label)?hog.label:'?';
 }).join('');
 return word;
}
