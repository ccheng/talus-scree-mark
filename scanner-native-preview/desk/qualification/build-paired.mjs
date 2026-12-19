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
const omrOnly=process.argv.includes('--omr-only')
const trial=process.argv.find(a=>a.startsWith('--blank-trial='))?.slice(14)
if(trial&&!omrOnly)throw Error('Blank trial requires OMR-only evidence mode')
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Frozen benchmark instrumentation no longer matches: '+a);return s.replace(a,b)}
for(const [name,dir] of [['baseline17',oldPath],['candidate181',newPath],...(trial?[['candidate182',trial]]:[])]){
 const dest=join(out,name);mkdirSync(dest,{recursive:true})
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='sw.js')){
  let src=readFileSync(join(dir,file),'utf8').replaceAll('../v73/','../../v73/')
  if(omrOnly && (file==='regions78.js'||file==='batch76.js')){
   // Diagnostic copies only: replace the imported reader with a fail-closed
   // inert writer. Do not invoke models or supply synthetic handwriting data.
   const imp=/import \{[^}]*writingReader[^}]*\} from ['"][^'"]+['"];?/
   const match=src.match(imp)
   if(!match)throw Error('Writer import did not match in '+file)
   const names=match[0].match(/\{([^}]+)\}/)[1].split(',').map(x=>x.trim())
   if(names.length!==1)throw Error('Unexpected shared handwriting import: '+match[0])
   src=src.replace(imp,"const writingReader=()=>({read:async()=>[],close(){}})")
   // Skip the caller itself. No handwriting status or evidence is attached.
   if(file==='regions78.js')src=replace(src,'if(l.nr.length)try{','if(false)try{')
   else {
    const i=src.indexOf('export async function additionalPage(')
    if(i<0)throw Error('Missing legacy additionalPage')
    src=src.slice(0,i)+replace(src.slice(i),'try{\n  const hands=await writer.read','if(false)try{\n  const hands=await writer.read')
   }
  }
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
   if(omrOnly){
    src=replace(src,'const reading=result.reading?.[kind.toLowerCase()]?.[idx]','const reading=result.reading?.[kind.toLowerCase()]?.[idx]\n     if(reading?.hand||[\'handwriting\',\'fused\'].includes(item.nrEvidence))row.omrIsolationFailed=true')
    src=replace(src,'return {pages,totals:summary(pages),diagnostics:diagnostics(pages)}',"if(pages.some(p=>p.omrIsolationFailed))throw Error('OMR-only isolation failed')\n return {pages,totals:summary(pages),diagnostics:diagnostics(pages),evidenceMode:'omr-only',version:'"+name+"'}")
   }
   // Pair audit owns the complete crops. Avoid duplicate automatic captures.
   src=replace(src,'row.audit.push(capture(image,result,item))','if(pair.audit)row.audit.push(pair.audit)')
   src=replace(src,name==='baseline17'?'if(remainingSamples>0&&reading&&(kind===\'NR\'||kind===\'MC\'&&reading.recovered)){':"if(reading&&(kind==='NR'||kind==='MC')){",'if(false){')
  }
  writeFileSync(join(dest,file),src)
 }
}
for(const name of ['index.html','pair83.js','paired-ui.js'])copyFileSync(join(here,name),join(out,name))
if(omrOnly){
 const ui=join(out,'paired-ui.js'),html=join(out,'index.html')
 let s=readFileSync(ui,'utf8')
 s=replace(s,"import {ensureModelRelease} from './models.js'\n",'')
 s=replace(s,"  $('status').textContent='Checking existing local handwriting models…'\n  await ensureModelRelease(ctl.signal)\n",'')
 s=replace(s,'comparison=compareRuns(before,after);render()', "if(before.evidenceMode!=='omr-only'||after.evidenceMode!=='omr-only')throw Error('OMR-only isolation missing');comparison=compareRuns(before,after);render()")
 s=replace(s,"<h3>Handwriting acquisition (NR responses)</h3><p>'+['before','after'].map(k=>esc(k)+': '+esc(JSON.stringify(comparison.handwriting[k]))).join(' · ')+'</p>","<h3>OMR-only comparison</h3><p>No handwriting acquisition or evidence in either run.</p>")
 if(trial){
  s=replace(s,'let db,docs,ctl,comparison','let db,docs,ctl,comparison,comparisons')
  s=replace(s,"<section><h2>Paired results</h2>","<section><h2>Paired results</h2><label>Comparison <select id=\"which\"><option value=\"0\">V83.17 → V83.18a.1</option><option value=\"1\">V83.18a.1 → blank trial</option><option value=\"2\">V83.17 → blank trial</option></select></label>")
  s=replace(s," const target=$('changes')"," const which=$('which');which.value=String(comparisons.indexOf(comparison));which.onchange=()=>{comparison=comparisons[Number(which.value)];render(all)}\n const target=$('changes')")
  s=replace(s,"[['V83.17',r.old],['V83.18a.1',r.now]]","[[comparison.baseline,r.old],[comparison.candidate,r.now]]")
  s=replace(s,"[['V83.17',r.old],['V83.18a.1',r.now]]","[[comparison.baseline,r.old],[comparison.candidate,r.now]]")
  s=replace(s,"safeSummary(comparison,reference),'paired-qualification-counts.json'","{schema:'scree-omr-qualification-1',evidenceMode:'omr-only',comparisons:comparisons.map(c=>safeSummary(c,reference))},'omr-qualification-counts.json'")
  s=replace(s,"comparison=compareRuns(before,after);render()","const trial=await import('./candidate182/fresh83.js');const third=await trial.benchmark(structuredClone(doc),files,open,ctl.signal,progress('V83.18a.2 blank trial'));ctl.signal.throwIfAborted();comparisons=[compareRuns(before,after),compareRuns(after,third),compareRuns(before,third)];comparison=comparisons[0];render()")
 }
 writeFileSync(ui,s)
 s=readFileSync(html,'utf8').replace(/<meta name="scree-release"[^>]*>\n?/,'')
 s=s.replace('V83.17 vs V83.18a.1.', 'OMR only: V83.17 vs V83.18a.1. Handwriting excluded from both runs.')
 if(trial)s=s.replace('OMR only: V83.17 vs V83.18a.1.','OMR only: V83.17, V83.18a.1, and a V83.18a.2 blank-only trial.').replace('Run both versions','Run OMR comparison')
 writeFileSync(html,s)
}else copyFileSync(join(here,'models.js'),join(out,'models.js'))
console.log('Diagnostic preview built; no app database writes or deployment performed.')
