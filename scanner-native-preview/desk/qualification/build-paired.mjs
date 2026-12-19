// Build a diagnostic-only preview from two frozen desk snapshots.
// Usage: node build-paired.mjs BASELINE_DESK CANDIDATE_DESK OUTPUT_QUALIFICATION
// OUTPUT_QUALIFICATION must be new, beneath a preview directory with sibling v73.
import {mkdirSync,readFileSync,writeFileSync,readdirSync,copyFileSync,existsSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const [oldPath,newPath,outPath]=process.argv.slice(2)
if(!oldPath||!newPath||!outPath)throw Error('Supply baseline desk, candidate desk and new output directory')
const out=resolve(outPath),here=dirname(fileURLToPath(import.meta.url))
if(existsSync(out))throw Error('Output must be new')
if(!existsSync(resolve(out,'../v73/src/pdf-input.js')))throw Error('Pinned sibling v73 is required')
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Frozen benchmark instrumentation no longer matches: '+a);return s.replace(a,b)}
for(const [name,dir] of [['baseline17',oldPath],['candidate181',newPath]]){
 const dest=join(out,name);mkdirSync(dest,{recursive:true})
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='sw.js')){
  let src=readFileSync(join(dir,file),'utf8').replaceAll('../v73/','../../v73/')
  if(file==='fresh83.js'){
   // Capture at the actual grading boundary. Never change recognition,
   // registration, grade rules or source mapping in the frozen versions.
   src=replace(src,"jobs.push({v,p,group,qs});pages.push(...group)","for(const r of group)r.pairIds=qs.filter(([q])=>!q.disabled).map(([q])=>q.id)\n  jobs.push({v,p,group,qs});pages.push(...group)")
   src=replace(src,'row.audit=[];row.acceptedAudit=[];', 'row.pairItems=[];row.audit=[];row.acceptedAudit=[];')
   src=replace(src,'const reading=result.reading?.[kind.toLowerCase()]?.[idx]',`const reading=result.reading?.[kind.toLowerCase()]?.[idx]
     const pending=item.pending||!Number.isFinite(item.points)
     const value=typeof item.effective==='string'?item.effective:typeof item.raw==='string'?item.raw:typeof reading?.value==='string'?reading.value:null
     const pair={id:q.id,pending,value,points:pending?null:item.points,reason:item.trace?.reason||item.reason||null}
     // Capture errors are surfaced in the audit, not treated as recognition failures.
     try{pair.audit=capture(image,result,item)}catch(e){pair.auditError='Crop unavailable'}
     row.pairItems.push(pair)`)
   // Pair audit owns the complete crops. Avoid duplicate automatic captures.
   src=replace(src,'row.audit.push(capture(image,result,item))','if(pair.audit)row.audit.push(pair.audit)')
   src=replace(src,name==='baseline17'?'if(remainingSamples>0&&reading&&(kind===\'NR\'||kind===\'MC\'&&reading.recovered)){':"if(reading&&(kind==='NR'||kind==='MC')){",'if(false){')
  }
  writeFileSync(join(dest,file),src)
 }
}
for(const name of ['index.html','pair83.js','paired-ui.js','models.js'])copyFileSync(join(here,name),join(out,name))
console.log('Diagnostic preview built; no app database writes or deployment performed.')
