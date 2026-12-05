import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const fixture=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert(fixture.vectors.length>0);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const result=await page.evaluate(({affine,vectors})=>{
  const run=()=>vectors.map(({kind,x})=>{const {w,b}=affine[kind];let s=b;for(let i=0;i<w.length;i++)s+=w[i]*x[i];return s;});
  const pred=run();let maxError=0,mismatch=0;
  for(let i=0;i<pred.length;i++){
   maxError=Math.max(maxError,Math.abs(pred[i]-vectors[i].score));
   const t=vectors[i].kind===1?0:.75;if((pred[i]>=t)!==(vectors[i].score>=t))mismatch++;
  }
  const n=20,start=performance.now();for(let i=0;i<n;i++)run();
  return {vectors:vectors.length,maxError,mismatch,meanBatchMs:(performance.now()-start)/n};
 },fixture);
 assert(result.maxError<1e-8&&result.mismatch===0);
 console.log('R8E_BROWSER '+JSON.stringify(result));
}finally{await browser.close();}
