import {createHash} from 'node:crypto'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync,readdirSync,copyFileSync,existsSync} from 'node:fs'
const [frozen,candidate,out]=process.argv.slice(2).map(x=>resolve(x))
if(!frozen||!candidate||!out||existsSync(out))throw Error('Use frozen desk, candidate desk, NEW output directory (sibling v73)')
const here=dirname(fileURLToPath(import.meta.url)),dest=join(out,'candidate')
mkdirSync(dest,{recursive:true})
for(const f of readdirSync(candidate).filter(f=>f.endsWith('.js')&&f!=='sw.js')){
 const s=readFileSync(join(candidate,f),'utf8').replaceAll('../v73/','../../v73/').replaceAll('../../v73/src/scanner-collective-writing.js','../scanner-collective-writing.js').replaceAll('../../v73/src/scanner-context-v62.js','../scanner-context-v62.js')
 writeFileSync(join(dest,f),s)
}
for(const f of ['recognition15.js','omr-state.js','regions78.js','batch76.js','mc82.js']){
 if(!readFileSync(join(frozen,f)).equals(readFileSync(join(candidate,f))))throw Error('Frozen OMR/runtime changed: '+f)
}
writeFileSync(join(dest,'frozen-nr-order.js'),readFileSync(join(frozen,'nr-order.js'),'utf8').replaceAll('../v73/','../../v73/'))
const file=join(dest,'fresh83.js')
let s=readFileSync(file,'utf8')
function replace(a,b){if(!s.includes(a))throw Error('Frozen instrumentation no longer matches');s=s.replace(a,b)}
replace("import {saved,selectNR} from './nr-order.js'","import {saved,selectNR,selectHandwritingNR} from './nr-order.js'\nimport {selectNR as frozen} from './frozen-nr-order.js'\nimport {modeRow} from '../modes.js'")
replace('jobs.push({v,p,group,qs});pages.push(...group)',"for(const r of group)r.ids=qs.filter(([q])=>!q.disabled).map(([q])=>q.id)\n  jobs.push({v,p,group,qs});pages.push(...group)")
replace('row.audit=[];row.acceptedAudit=[];', 'row.modeItems=[];row.audit=[];row.acceptedAudit=[];')
replace('const reading=result.reading?.[kind.toLowerCase()]?.[idx]',`const reading=result.reading?.[kind.toLowerCase()]?.[idx]
     const candidate=kind==='NR'?selectNR(reading||{},q.anyOrder):null
     const prior=kind==='NR'?frozen(reading||{},q.anyOrder):null
     const omr=kind==='NR'?frozen({...reading,hand:undefined},q.anyOrder):null
     const omrCheck=kind==='NR'?selectNR({...reading,hand:undefined},q.anyOrder):null
     if(JSON.stringify(omr)!==JSON.stringify(omrCheck)){row.instrumentationFailed='OMR baseline changed';throw Error(row.instrumentationFailed)}
     const handwriting=kind==='NR'?selectHandwritingNR(reading?.hand,q.anyOrder):null
     try{row.modeItems.push(modeRow({q,item,reading,candidate,prior,omr,handwriting,acquisition:kind==='NR'?result.audit?.[idx]:null,image,result,capture}))}catch(e){row.instrumentationFailed=e.message;throw e}
 `)
replace("if(reading&&(kind==='NR'||kind==='MC')){","if(false){")
replace('return {pages,totals:summary(pages),diagnostics:diagnostics(pages)}',"if(pages.some(p=>p.instrumentationFailed))throw Error('Qualification integrity failure: '+pages.find(p=>p.instrumentationFailed).instrumentationFailed)\n return {pages,totals:summary(pages),diagnostics:diagnostics(pages)}")
writeFileSync(file,s)
for(const f of ['index.html','modes.js','ui.js','models.js','glyph-runtime.js','glyph-worker.js','cnn-runtime.js','sw.js'])copyFileSync(join(here,f),join(out,f))
const candidateSha=process.env.CANDIDATE_SHA
if(!/^[0-9a-f]{40}$/.test(candidateSha||''))throw Error('Pin CANDIDATE_SHA to the actual candidate commit')
writeFileSync(join(out,'manifest.js'),'export const provenance='+JSON.stringify({baseline:'598b4fc885f7acadebd696141800fcd5080f16a0',candidate:candidateSha,modelPages:'a6369a5e366e606b92f528b281611e00b8912e49',modelRelease:'cd7bd71671cdd47afe878712'})+'\n')
console.log('Read-only qualification preview generated; no production runtime changed.')

// Only transport imports change; source recognition/acquisition algorithms are identical.
const v73=process.env.V73_DIR||join(dirname(candidate),'v73')
for(const f of ['scanner-collective-writing.js','scanner-context-v62.js']){
 const source=readFileSync(join(v73,'src',f),'utf8')
 let patched=source.replaceAll(/(['"])\.\//g,'$1../v73/src/').replace("import {startGlyphResearch,readPageTinyHandwriting} from '../v73/src/scanner-glyph-ocr-client-v19.js';","import {startGlyphResearch} from './glyph-runtime.js';\nimport {readPageTinyHandwriting} from '../v73/src/scanner-glyph-ocr-client-v19.js';").replace("import {startGlyphResearch} from '../v73/src/scanner-glyph-ocr-client-v19.js';","import {startGlyphResearch} from './glyph-runtime.js';")
 if(f==='scanner-collective-writing.js'){
  const patch=(a,b)=>{if(!patched.includes(a))throw Error('Reader patch no longer matches: '+a);patched=patched.replaceAll(a,b)}
  patch("import {requestCandidate} from '../v73/src/cp29/local-d9jk2.js';","import {readCnn} from './cnn-runtime.js';")
  patch("const {poses}=await requestCandidate('read-key-handwriting',{nativePage:page,crops},signal);","let poses;try{({poses}=await readCnn(page,crops,signal));}catch(e){for(const b of audit)if(b.papers)b.failure='cnn-runtime';throw e;}")
  patch("if(poses?.length!==crops.length)throw Error('Missing handwriting poses');","if(poses?.length!==crops.length){for(const b of audit)if(b.papers)b.failure='cnn-result';throw Error('Missing handwriting poses');}")
  patch("let k=0;\n  for(const i of active)","let k=0;for(const b of audit)b.cnnEvaluations=0;for(const [i,item] of items.entries())if(hasBox(item))audit[i].cnnEvaluations=poses.slice(active.indexOf(item)*8,active.indexOf(item)*8+8).filter(Boolean).length;\n  for(const i of active)")
  patch("if(h.failed){worker.close();worker=null;throw Error('Handwriting OCR unavailable');}","if(h.failed){for(const b of audit)if(b.papers)b.failure='tiny-runtime';worker.close();worker=null;throw Error('Handwriting OCR unavailable');}")
  patch("const evidence=attachHandwritingShadow(h.observation,template).observation.items;","let evidence;try{evidence=attachHandwritingShadow(h.observation,template).observation.items;}catch(e){for(const b of audit)if(b.papers)b.failure='evidence-assembly';throw e;}")
  patch("const byId=new Map(evidence.map(i=>{","const byId=new Map(evidence.map(i=>{")
  patch("async crops=>(await requestCandidate('read-key-handwriting',{nativePage:page,crops},signal)).poses","async crops=>(await readCnn(page,crops,signal)).poses")
 }
 writeFileSync(join(out,f),patched)
}
let engine=readFileSync(join(v73,'src/ocr/tiny-engine.js'),'utf8').replaceAll("new URL('../../assets/","new URL('../v73/assets/").replace("new URL('../../',import.meta.url)","new URL('../v73/',import.meta.url)").replace("const canvas=(w,h)=>new OffscreenCanvas(w,h);","const canvas=(w,h)=>{if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};")
// Bound live canvas backing stores and dispose tensors even on exceptional inference.
function enginePatch(a,b){if(!engine.includes(a))throw Error('Tiny lifetime patch no longer matches');engine=engine.replace(a,b)}
enginePatch("for(let i=0;i<n;i++)a.set(tensor(resize(part[i],Math.min(w,widths[i]),h),false,w),i*3*h*w);","for(let i=0;i<n;i++){const c=resize(part[i],Math.min(w,widths[i]),h);try{a.set(tensor(c,false,w),i*3*h*w)}finally{c.width=c.height=1}}")
enginePatch("const input=new ort.Tensor('float32',a,[n,3,h,w]),outputs=await rec.run({[rec.inputNames[0]]:input}),t=outputs[rec.outputNames[0]];\n  for(let i=0;i<n;i++)results.push(decode(t,i,w/Math.min(w,widths[i])));for(const o of Object.values(outputs))o.dispose();input.dispose();","const input=new ort.Tensor('float32',a,[n,3,h,w]);let outputs;try{outputs=await rec.run({[rec.inputNames[0]]:input});const t=outputs[rec.outputNames[0]];for(let i=0;i<n;i++)results.push(decode(t,i,w/Math.min(w,widths[i])))}finally{for(const o of Object.values(outputs||{}))o.dispose();input.dispose()}")
enginePatch("const bounds=[];\n const images=crops.map","const bounds=[],allocated=[];\n try{const images=crops.map")
enginePatch("const c=canvas(width,height),g=c.getContext('2d'),d=g.createImageData(width,height);\n  for(let i=0;i<pixels.length;i++)","const c=canvas(width,height);allocated.push(c);const g=c.getContext('2d'),d=g.createImageData(width,height);\n  for(let i=0;i<pixels.length;i++)")
enginePatch("bounds.push(cut.box);return cut.image;","if(cut.image!==c)allocated.push(cut.image);bounds.push(cut.box);return cut.image;")
enginePatch("});\n}\n\n// V72 digit specialist","});}finally{for(const c of allocated)c.width=c.height=1}\n}\n\n// V72 digit specialist")
writeFileSync(join(out,'tiny-engine.js'),engine)
// The dedicated worker uses the same pinned model with the preview-only resource cleanup.
const gw=join(out,'glyph-worker.js')
writeFileSync(gw,readFileSync(gw,'utf8').replace('../v73/src/ocr/tiny-engine.js','./tiny-engine.js'))
const af=join(dest,'audit14.js')
const audit=readFileSync(af,'utf8').replace("return {...a,x,y,w:cv.width,h:cv.height,crop:cv.toDataURL(),writing:kind==='NR'?item.image:undefined}","try{return {...a,x,y,w:cv.width,h:cv.height,crop:cv.toDataURL(),writing:kind==='NR'?item.image:undefined}}finally{cv.width=cv.height=1}")
if(!audit.includes('finally{cv.width=cv.height=1}'))throw Error('Audit canvas patch no longer matches')
writeFileSync(af,audit)
const assets={'../v73/precache.generated.js':createHash('sha256').update(readFileSync(join(v73,'precache.generated.js'))).digest('hex')}
for(const f of readdirSync(out,{recursive:true}).filter(f=>!f.endsWith('sw.js')&&!f.endsWith('offline-manifest.js')&&/\.(js|html)$/.test(f)))assets[f]=createHash('sha256').update(readFileSync(join(out,f))).digest('hex')
writeFileSync(join(out,'offline-manifest.js'),'export const assets='+JSON.stringify(assets)+';\nexport const build='+JSON.stringify(createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,24))+';\n')
