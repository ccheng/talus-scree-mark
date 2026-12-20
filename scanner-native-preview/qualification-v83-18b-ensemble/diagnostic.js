// Private export only. Never consulted by recognition or grading.
import {align} from '../v73/src/scanner-slots-v69.js';
export const snapshot=value=>structuredClone(value);
export function observe(block,key,value){
 try{if(block)(block.diagnostic??={})[key]=snapshot(value);}catch{if(block)block.diagnosticCaptureFailed=true;}
}
export function recordReads(blocks,key,reads,per){
 if(reads?.length!==blocks.length*per){blocks.forEach(b=>{b.diagnosticCaptureFailed=true;});return;}
 blocks.forEach((b,i)=>observe(b,key,reads.slice(i*per,(i+1)*per)));
}
export function recordNamedReads(jobs,reads){
 if(reads?.length!==jobs.length){jobs.forEach(({block})=>{block.diagnosticCaptureFailed=true;});return;}
 jobs.forEach(({block,key},i)=>{try{const d=block.diagnostic??={};(d.tinySequenceViews??={})[key]=snapshot(reads[i]);}catch{block.diagnosticCaptureFailed=true;}});
}
export function ensembleEvidence(block,input){
 observe(block,'ensembleInput',input);
 try{observe(block,'alignedEmissions',Object.fromEntries(Object.entries(input.reads??{}).map(([k,v])=>[k,align(v)])));}catch{block.diagnosticCaptureFailed=true;}
}
export function diagnosticRow(block){
 if(!block)return {status:'unavailable',reason:'no acquisition record'};
 try{return {status:block.diagnosticCaptureFailed?'capture-incomplete':'recorded',...snapshot(block.diagnostic??{}),
  failure:block.failure??null};}catch{return {status:'capture-incomplete',reason:'snapshot failed'};}
}
