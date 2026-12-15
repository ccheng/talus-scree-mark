import fs from 'node:fs'
import {createRequire} from 'node:module'
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas')
import {raster} from './v61-raster.mjs'
import {images as imgs,labels} from './v66-mnist.mjs'
const g=raster()
globalThis.OffscreenCanvas=class {constructor(w,h){return createCanvas(w,h)}}
globalThis.caches={match:async url=>new Response(fs.readFileSync(new URL(url)))}
const mod=n=>import(process.cwd()+'/'+n+'.js')
const {createBrowserEngine}=await mod('cp29/engine'),{loadTiny,readTinyGlyphBatch}=await mod('ocr/tiny-engine')
const engine=await createBrowserEngine({load:path=>new Uint8Array(fs.readFileSync('../assets/'+path))})
await loadTiny({scanner:true,releaseId:'a'.repeat(24),recognitionOnly:true})
const {scannerRecognitionRevision:revision}=await mod('cp29/adapter-d9jk2')
const {writingReader}=await mod('scanner-collective-writing')
const c=await mod('scanner-collective'),{makeTemplate}=await mod('scanner-collective-batch')
globalThis.document={querySelector:()=>({content:'a'.repeat(24)})}
// Local worker shim. Run the packaged models without browser IPC.
globalThis.Worker=class extends EventTarget{
 terminate(){}
 async postMessage(m){
  if(m.id){
   const result=engine.readKeyHandwriting(m.crops)
   this.dispatchEvent(new MessageEvent('message',{data:{id:m.id,ok:true,revision,result}}))
  }else this.onmessage({data:{reads:await readTinyGlyphBatch(m.crops)}})
 }
}
const layout=c.structure(c.circles(g)),reader=writingReader(new AbortController().signal),audit=[]

const {views}=await mod('scanner-sequences-v66')
const stats=Object.fromEntries([...views.map(([k])=>k),'decision'].map(k=>[k,[0,0]]))
let blanks=0,falseBlanks=0
for(let i=0;i<24;i++){
 const truth=[]
 for(const [n,X] of [840,1150].entries()){
  let word=''
  for(let j=0;j<4;j++){
   let idx=i*8+n*4+j
   if(!j&&!labels[idx])idx=0
   const ch=n&&j===3?' ':n&&i%2&&j===1?'.':String(labels[idx])
   word+=ch
   for(let y=0;y<28;y++)for(let x=0;x<28;x++){
    const a=ch===' '?0:ch==='.'?(x>=12&&x<=14&&y>=21&&y<24?225:0):imgs[idx*784+y*28+x]
    g.values[(384+y)*g.width+X+j*36+x-14]=Math.round(250-a*.92)
   }
  }
  truth.push(word)
 }
 audit.length=0
 const counts=new Proxy({},{get:(t,k)=>t[k]??0})
 await reader.read(g,{width:612,height:741.36},layout,makeTemplate(layout),counts,audit)


 if(counts.sequenceFailures||counts.sequenceFrames!==2)throw Error('missing frames')
 for(const [n,{sequences:q}] of audit.entries()){
  q.states.forEach((state,j)=>{
   if(state==='blank'){
    if(truth[n][j]===' ')blanks++
    else falseBlanks++
   }
  })
  for(const k of Object.keys(stats)){
   const answer=k==='decision'?q.decision.word:q.reads[k]?.sequence
   if(answer)stats[k][Number(answer.padEnd(4)!==truth[n])]++
  }
 }
}
console.log(stats,{blanks,falseBlanks});reader.close();process.exit(0)
