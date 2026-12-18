import * as mcRules from './mc82.js'
import {any} from './nr-order.js'
import {openSource} from './photo82.js'
import {contextSites,textHints,prepare,locate,additionalPage as legacy,scanBatch as baseline} from './unified80.js'
import {align,discover,inspect,layout,read,extra,regionalBatch} from './regions78.js?v=81'
import {makeTemplate} from './batch76.js'
import {toGrayImage} from '../v73/src/omr-image.js'
import {recurring,printWindows} from '../v73/src/scanner-collective.js'
import {confirmRecoveredKey} from './key82.js'

const dims=g=>g.width+'x'+g.height
const sites=b=>b.flatMap(t=>t.rows.flat().map(({x,y,radius})=>({x,y,radius})))
// Synthetic children only measure detector stability. Never feed them to recurring().
export function probe(g,blocks){
 const {width:w,height:h,values:v}=g
 const trials=[]
 for(const [kind,dx,dy,gain] of [['translation',3,-2,1],['contrast',0,0,.78],['skew',0,0,1]]){
  const values=new Uint8Array(v.length).fill(255)
  for(let y=0;y<h;y++){
   const shift=dx+(kind==='skew'?Math.round((y-h/2)*.003):0)
   if(y+dy<0||y+dy>=h)continue
   for(let x=Math.max(0,-shift);x<Math.min(w,w-shift);x++)
    values[(y+dy)*w+x+shift]=255-(255-v[y*w+x])*gain
  }
  try{align(blocks,discover({width:w,height:h,values}));trials.push({kind,stable:true})}
  catch(e){trials.push({kind,stable:false,reason:e.message})}
 }
 return trials
}
function initialize(g,model,source){
 return {...model,revision:81,source,keySize:dims(g),history:[{at:Date.now(),action:source}],evidence:[],synthetic:probe(g,model.blocks),peers:[]}
}
async function fingerprint(g){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',g.values))).join('-')
}
async function observation(g,blocks){
 if(blocks.recovered||blocks.short)return
 return {id:await fingerprint(g),size:dims(g),points:sites(blocks),
 windows:printWindows(g,layout(blocks)).map(w=>Array.from(w))}
}
export function refine(p,o){
 if(!o||p.revision!==81||p.evidence.length>=17||p.evidence.some(s=>s.id===o.id))return
 if(o.size!==(p.dims||p.evidence[0]?.size||o.size))return
 p.evidence.push({id:o.id,size:o.size,points:o.points})
 p.peers.push(o.windows)
 p.peers=p.peers.slice(-17)
 const pool=recurring(p.evidence.map(s=>s.points))
 if(pool.length){
  // Preserve the frozen cross-page registration and only supplement absent sites.
  const base=p.basePool??=[]
  p.pool=base.concat(pool.filter(t=>!base.some(q=>Math.hypot(q.x-t.x,q.y-t.y)<t.radius)))
  p.dims=o.size
 }
 p.history.push({at:Date.now(),action:'accepted geometry',samples:p.evidence.length})
}
export async function additionalPage(image,p,answers,ocr,preview=false){
 if(p.revision!==81)return legacy(image,p,answers,ocr,preview)
 if(p.source==='blank')throw Error('Attach and confirm a key first.')
 let geometry
 const result=await extra(image,p,answers,{locate(g,m){return geometry=locate(g,m)}},ocr,preview)
 if(!result.versionReview)result.sample=await observation(toGrayImage(image),geometry)
 return result
}
export async function scanBatch(a,key,stack,signal,progress,confirm,records,ocr,diagnostics){
 if(!a.v81)return baseline(a,key,stack,signal,progress,confirm,records,ocr,diagnostics)
 const samples=[]
 const strategy={openSource,locate,async observe(g,b){if(samples.length<17)samples.push(await observation(g,b))},async prepare(g,count,page,...args){

  const seen=new Set()
  const model=await prepare(g,count,page,...args,async gray=>{
   const id=await fingerprint(gray)
   if(seen.has(id))return false
   seen.add(id)
   return true
  })
  return initialize(g,{...model,basePool:model.pool},'stack')
 }}
 const result=await regionalBatch(key,stack,signal,progress,confirm,records,ocr,strategy)
 const p=records.profile
 p.peers=[]
 for(const sample of samples)refine(p,sample)
 return result
}
export async function createProfile(key,blank,prior,signal){
 const image=key||blank,g=toGrayImage(image)
 const input=await contextSites(g,signal),found=discover(g,input.usable)
 const blocks=prior?align(prior.blocks,found):found
 if(!prior)await inspect(image,blocks,signal)
 const l=layout(blocks),p=initialize(g,{blocks,hints:textHints(input)},key?(blank?'key + blank':'key'):'blank')
 if(prior)p.history.unshift(...prior.history)
 if(!key)return {profile:p,questions:[]}
 if(blank){
  const bg=toGrayImage(blank),sitesInBlank=await contextSites(bg,signal),ref=align(blocks,discover(bg,sitesInBlank.usable))
  p.hints=textHints(sitesInBlank)
  p.blankSize=dims(bg)
  p.blankSites=sites(ref)
  if(!ref.short){p.dims=p.blankSize;p.pool=p.basePool=p.blankSites}
 }
 const template=makeTemplate(l),reading=read(g,l,false)
 const observations=[...reading.mc,...reading.nr].map((q,i)=>({...template.items[i],multi:mcRules.multi(q),rawText:q.value,review:!!q.reason,status:q.reason?'ambiguous':q.value?.trim()?'single':'blank'}))
 const pending=confirmRecoveredKey({template,observations,keyImage:key,studentReference:blank||key,referenceSource:'supplied'},signal)
 const dialog=document.querySelector('.recovered-key-dialog')
 dialog.querySelector('h2').textContent='Verify profile key'
 dialog.querySelector('p').textContent='Check every question and answer. No student will be marked.'+(blank?' Compare the blank and key.':'')
 dialog.querySelector('button[type=submit]').textContent='Save verified key'
 if(!blank){
  const details=dialog.querySelector('details')
  details.querySelector('summary').textContent='Answer key'
  details.lastElementChild.remove()
 }
 const answers=await pending
 const questions=template.items.map(t=>({id:t.id,...mcRules.settings(answers,t.id),anyOrder:any(answers,t.id),type:t.kind.toUpperCase(),key:t.kind==='nr'?answers[t.id].padEnd(4):answers[t.id]}))
 if(l.wr.length&&!confirm('Confirm teacher score maxima '+l.wr.map(r=>r.length-2).join(', ')))throw Error('Cancelled')
 l.wr.forEach((r,i)=>questions.push({id:'WR'+(i+1),type:'WR',key:'',max:r.length-2}))
 return {profile:p,questions}
}
