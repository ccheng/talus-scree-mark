// Comparative reference estimators. Inputs are aligned grayscale pixels;
// neither method is treated as a verified blank without print validation.
export function referencePixel(samples,mode){
 if(!samples.length||samples.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Invalid reference samples');
 const values=[...samples].sort((a,b)=>a-b),n=values.length;
 if(mode==='brightest')return values[n-1];
 if(mode==='second-brightest')return values[Math.max(0,n-2)];
 if(mode==='percentile85'){
  const index=.85*(n-1),lo=Math.floor(index),hi=Math.ceil(index);
  return Math.floor(values[lo]+(index-lo)*(values[hi]-values[lo]));
 }
 throw Error('Unknown reference aggregation');
}
export function compareReferencePixels(samples,truth){
 if(!samples.length||samples.length!==truth.length)throw Error('Invalid comparison');
 return ['brightest','second-brightest','percentile85'].map(mode=>{
  const pixels=samples.map(v=>referencePixel(v,mode));
  const error=pixels.reduce((sum,v,i)=>sum+Math.abs(v-truth[i]),0)/pixels.length;
  return {mode,meanAbsoluteError:error,pixels};
 });
}
