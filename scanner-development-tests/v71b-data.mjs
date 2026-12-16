import fs from 'node:fs'
import {createRequire} from 'node:module'
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas')
import {raster} from './v61-raster.mjs'
import {images,labels as original} from './v66-mnist.mjs'
import {createHash} from 'node:crypto'
const external=process.argv[5]?fs.readFileSync(process.argv[5]):null
if(external&&createHash('sha256').update(external).digest('hex')!=='052f59ab390eb244480d9cf9358bc29d9b1ab7165e16b4007dccd8023149154a')throw Error('Unexpected public digits')
const imgs=external?external.subarray(7291):images,labels=external?external.subarray(0,7291):original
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
const layout=c.structure(c.circles(g)),reader=writingReader(new AbortController().signal)
const [worker,total]=process.argv.slice(3).map(Number)
const clean=g.values.slice()
// Remove the synthetic fixture strokes before overlaying public digits.
for(const X of [840,1150])for(let j=0;j<4;j++)for(let y=385;y<=410;y++)clean[y*g.width+X+j*36]=250
for(let i=worker;i<Math.min(worker+50,external?1000:5000);i+=total){
 let seed=(external?812301:454500)+137*i
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 const split=external?'external':i<3000?'train':i<3500?'valid':i<4000?'cal':'test'
 const [start,count]=external?(i<300?[0,3000]:i<500?[3000,1500]:[4500,2791]):{train:[600,5400],valid:[6000,1000],cal:[7000,1000],test:[8000,2000]}[split]
 g.values.set(clean)
 const truth=[]
 for(const X of [840,1150]){
  const mode=Math.floor(rand()*20),length=[0,1,2,3,3,3,3,3].at(mode)??4
  const hard=rand()<.3,level=hard?1:.47
  let word=''
  for(let j=0;j<4;j++){
   let idx
   do{idx=start+Math.floor(rand()*count)}while((!j&&labels[idx]===0&&length>1)||(mode===10&&j&&String(labels[idx])!==word[0]))
   const ch=mode===12&&j===i%4?" ":mode===13&&rand()<.4?" ":j>=length?' ':mode===9&&j===2||mode===8&&j===1?'.':mode===11&&j===1?'X':String(labels[idx])
   word+=ch
   const noise=()=>level*(rand()*2-1)
   const a=noise()*.32,sx=1+noise()*.32,sy=1.2+noise()*.32,dx=noise()*8,dy=noise()*9,shear=noise()*.25,contrast=.94-rand()*.67*level
   for(let y=-23;y<=23;y++)for(let x=-18;x<18;x++){
    const u=Math.round(14+(x-dx+(a+shear)*(y-dy))/sx),v=Math.round(14+(y-dy-a*(x-dx))/sy)
    const ink=ch===' '?0:ch==='.'?255*Number(Math.hypot(x-dx,y-14)<2):ch==='X'?255*Number(Math.abs(Math.abs(x)-Math.abs(y))<2&&Math.abs(y)<11):u>=0&&u<28&&v>=0&&v<28?imgs[idx*784+v*28+u]:0
    const k=(398+y)*g.width+X+j*36+x
    const bg=hard&&rand()<.0009?120:245+noise()*9
    g.values[k]=Math.min(g.values[k],Math.max(0,bg-ink*contrast))
   }
  }
  truth.push({word,hard,mode})
 }
 const audit=[],counts=new Proxy({},{get:(t,k)=>t[k]??0})
 const hands=await reader.read(g,{width:612,height:741.36},layout,makeTemplate(layout),counts,audit)
 for(const [j,b] of audit.entries()){
  const s=b.sequences
  if(process.env.VERIFY73&&!s.v73?.combined)throw Error("No V73 comparison")
  if(process.env.VERIFY72&&(!s.v72?.digits||s.v72.digits.length!==4))throw Error("No V72 scores")
  console.log(JSON.stringify({id:2*i+j,split,...truth[j],patches:b.normal.map(n=>Buffer.from(n.paper).toString('base64')),prediction:s.character,slots:b.comparison?.slots,raw:hands[j].slots,reads:s?.reads,evidence:s?.evidence,base:s?.shadow?.word,stack:s?.stack?.word}))
 }
}
reader.close();process.exit(0)
