// Execute both generated real benchmark modules against a synthetic registered MC form.
// Minimal canvas shim only supplies audit crops. No claim of browser/PDF/model testing.
import test from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {compareRuns} from './pair83.js'
const preview=pathToFileURL(resolve(process.env.PAIR_PREVIEW||'.')+'/')
const old=await import(new URL('baseline17/fresh83.js',preview))
const candidate=await import(new URL('candidate181/fresh83.js',preview))
const {discover}=await import(new URL('candidate181/regions78.js',preview))
function form(blank=false){
 const width=1500,height=1700,values=new Uint8Array(width*height).fill(255)
 for(let i=0;i<12;i++)for(let j=0;j<4;j++)for(let u=-12;u<=12;u++)for(let v=-12;v<=12;v++){
  const r=Math.hypot(u,v)
  if(Math.abs(r-10)<1.1||!blank&&j===i%4&&r<=10)values[(300+i*55+v)*width+200+42*j+u]=0
 }
 const pixels=new Uint8ClampedArray(width*height*4)
 values.forEach((v,i)=>{pixels.fill(v,4*i,4*i+3);pixels[4*i+3]=255})
 return {width,height,values,pixels}
}
test('frozen and candidate actual benchmarks pair complete readings without mutating the saved assessment',async()=>{
 globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height})}}
 globalThis.document={createElement:()=>({width:0,height:0,toDataURL:()=> 'data:image/png;base64,TEST',getContext:()=>({putImageData(){},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},beginPath(){},arc(){},stroke(){}})})}
 try{
  const g=form(),blocks=discover(g)
  const doc={parts:1,qs:Array.from({length:12},(_,i)=>({part:0,id:'MC'+(i+1),type:'MC',key:'ABCD'[i%4]})),
   profiles:[{revision:80,keySize:'1500x1700',blocks}],rows:[{refs:[[0,1]],cells:Array.from({length:12},()=>({score:0,method:'Teacher override'}))},{refs:[[0,2]],cells:Array.from({length:12},()=>({score:1}))}]}
  const copy=structuredClone(doc),signal=new AbortController().signal
  const input=[g,form(true)]
  const open=async()=>({render:async n=>input[n-1],close:async()=>{}})
  const a=await old.benchmark(doc,[new Uint8Array([1])],open,signal,()=>{})
  const b=await candidate.benchmark(doc,[new Uint8Array([1])],open,signal,()=>{})
  assert.equal(a.pages[0].status,'automatic',a.pages[0].reason);assert.equal(b.pages[0].status,'automatic',b.pages[0].reason)
  assert.equal(a.pages[0].pairItems.length,12);assert.equal(b.pages[0].pairItems.length,12)
  const pair=compareRuns(a,b)
  assert.equal(pair.counts.total,24);assert.equal(pair.rows[0].old.value,'A');assert.equal(pair.rows[0].now.value,'A')
  assert.ok(pair.rows.every(r=>r.old.audit&&r.now.audit))
  if(process.env.OMR_ONLY==='1'){
   assert.equal(a.evidenceMode,'omr-only');assert.equal(b.evidenceMode,'omr-only')
   const repeat=await old.benchmark(doc,[new Uint8Array([1])],open,signal,()=>{})
   assert.deepEqual(compareRuns(a,repeat).counts,{total:24,automaticBefore:pair.counts.automaticBefore,automaticAfter:pair.counts.automaticBefore,newlyAccepted:0,newlyWithheld:0,changedReading:0,changedScoreOnly:0,heldStatusChanged:0,changedWithheldProposal:0,unchanged:24})
  }
  if(process.env.BLANK_TRIAL==='1'){
   const trial=await import(new URL('candidate182/fresh83.js',preview))
   const c=await trial.benchmark(doc,[new Uint8Array([1])],open,signal,()=>{})
   assert.equal(c.evidenceMode,'omr-only')
   const bc=compareRuns(b,c);assert.equal(bc.baseline,'83.18a.1');assert.equal(bc.candidate,'83.18a.2 blank trial');assert.equal(bc.counts.unchanged,24)
  }
  assert.deepEqual(doc,copy)
 }finally{delete globalThis.document;delete globalThis.ImageData}
})
