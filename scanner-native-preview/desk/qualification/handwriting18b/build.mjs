import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync,readdirSync,copyFileSync,existsSync} from 'node:fs'
const [frozen,candidate,out]=process.argv.slice(2).map(x=>resolve(x))
if(!frozen||!candidate||!out||existsSync(out))throw Error('Use frozen desk, candidate desk, NEW output directory (sibling v73)')
const here=dirname(fileURLToPath(import.meta.url)),dest=join(out,'candidate')
mkdirSync(dest,{recursive:true})
for(const f of readdirSync(candidate).filter(f=>f.endsWith('.js')&&f!=='sw.js')){
 const s=readFileSync(join(candidate,f),'utf8').replaceAll('../v73/','../../v73/')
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
for(const f of ['index.html','modes.js','ui.js','models.js'])copyFileSync(join(here,f),join(out,f))
const candidateSha=process.env.CANDIDATE_SHA
if(!/^[0-9a-f]{40}$/.test(candidateSha||''))throw Error('Pin CANDIDATE_SHA to the actual candidate commit')
writeFileSync(join(out,'manifest.js'),'export const provenance='+JSON.stringify({baseline:'598b4fc885f7acadebd696141800fcd5080f16a0',candidate:candidateSha,modelPages:'a6369a5e366e606b92f528b281611e00b8912e49',modelRelease:'cd7bd71671cdd47afe878712'})+'\n')
console.log('Read-only qualification preview generated; no production runtime changed.')
