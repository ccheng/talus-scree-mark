// Diagnostic-only same-symbol control-envelope experiment. No production change.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
if(!process.env.CANDIDATE_DIR)throw Error('Supply frozen V83.18a.1 CANDIDATE_DIR')
const dir=resolve(process.env.CANDIDATE_DIR),tmp=mkdtempSync(tmpdir()+'/scree-blank-')
process.on('exit',()=>rmSync(tmp,{recursive:true,force:true}))
mkdirSync(tmp+'/desk');symlinkSync(resolve(dir,'../v73'),tmp+'/v73')
const patch=(s,a,b)=>{if(!s.includes(a))throw Error('Frozen source differs: '+a);return s.replace(a,b)}
let src=readFileSync(dir+'/recognition15.js','utf8')
const anchor='c.delta={signal:c.x,spread:Math.abs(c.local-c.x)+Math.abs(a.mean-b.mean)+(single ? .08 : 0)}'
src=patch(src,anchor,anchor+'\n  c.blankPeers=peers.length>=6?peers.map(q=>Math.max(c.mean-q.mean,c.spatial.mean-q.spatial.mean,(c.score-q.score)*.6)):[]')
src=patch(src,'coverage:c.coverage12,blankLike:!!c.blankLike','coverage:c.coverage12,blankPeer:!!(limits.peerBlank&&c.blankPeers?.slice(0,Math.ceil(c.blankPeers.length*limits.peerBlank)).some(x=>x<=limits.tolerance)),blankLike:!!c.blankLike')
src=patch(src,'e.observed>=Math.max(.024,2*(noise??.012))','e.observed>=Math.max(.024,2*(noise??.012))&&!(limits.peerBlank&&initial.value===\' \'&&e.blankPeer&&e.observed<.045)')
writeFileSync(tmp+'/desk/recognition15.js',src)
const {readResponses,policy}=await import(pathToFileURL(tmp+'/desk/recognition15.js'))

function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)}
let categories=['ordinary','light','very-light','blank','erasure','stray','missing-ring','faint-ring','multiple','unequal-multiple','ambiguous','invalid']
function dataset(seed,holdout){
 const rng=random(seed),pages=[]
 for(let p=0;p<16;p++){
  const width=900,height=1200,values=new Uint8Array(width*height)
  const paper=holdout?235+Math.round(20*rng()):248+Math.round(7*rng())
  values.fill(paper)
  const l={mc:[],nr:[],methods:[]},ref=[]
  const radius=holdout?8+Math.round(4*rng()):10
  const draw=(x,y,letter,level,shape,outline,invalid=false)=>{
   const q={x,y,radius,registered:true,ringDetected:outline==='normal',projected:outline!=='normal',unreadable:invalid}
   const theta=rng()*Math.PI, glyphStrength=.45+.5*rng(), glyphWidth=.6+.6*rng(), glyphHeight=.14+.14*rng()
   for(let j=-radius-2;j<=radius+2;j++)for(let i=-radius-2;i<=radius+2;i++){
    const d=Math.hypot(i,j),u=i*Math.cos(theta)+j*Math.sin(theta),v=-i*Math.sin(theta)+j*Math.cos(theta)
    let ink=0
    if(Math.abs(d-radius)<1.1)ink=outline==='missing'?0:outline==='faint'?.035:.9
    if(d<=radius*.80){
     const glyph=letter&&Math.abs(i)<Math.max(.5,radius*.09*glyphWidth)&&Math.abs(j)<radius*(glyphHeight+.06*(letter%3))
     ink=glyph?glyphStrength:0
     if(shape==='fill')ink=Math.max(ink,level*(.92+.16*rng()))
     if(shape==='partial'&&u<radius*.05)ink=Math.max(ink,level)
     if(shape==='line'&&Math.abs(v)<radius*.10)ink=Math.max(ink,level)
     if(shape==='cross'&&(Math.abs(v)<radius*.12||Math.abs(u)<radius*.12))ink=Math.max(ink,level)
     if(shape==='tick'&&((u<0&&Math.abs(v-u*.6)<radius*.10)||(u>=0&&Math.abs(v+u*1.1)<radius*.10)))ink=Math.max(ink,level)
     if(shape==='uneven')ink=Math.max(ink,level*(.25+.75*(u/radius+.8)/1.6))
     if(shape==='erase'&&rng()<.30)ink=Math.max(ink,level*(.6+.8*rng()))
    }
    values[(y+j)*width+x+i]=Math.max(0,Math.min(255,Math.round(paper*(1-ink)+(holdout?4:2)*(rng()-.5))))
   }
   return q
  }
  const make=(kind,n,cat)=>{
   const marks=[],options=kind==='MC'?4:10,a=Math.floor(rng()*options),b=(a+1+Math.floor(rng()*(options-1)))%options
   const settings=Array.from({length:options},()=>({level:0,shape:'fill',outline:'normal'}))
   const mark=(i,level,shape='fill')=>{marks.push(i);settings[i]={...settings[i],level,shape}}
   switch(cat){
    case 'cross':mark(a,.55+.4*rng(),'cross');break
    case 'tick':mark(a,.55+.4*rng(),'tick');break
    case 'uneven':mark(a,.30+.65*rng(),'uneven');break
    case 'partial':mark(a,.30+.65*rng(),'partial');break
    case 'ordinary':mark(a,.22+.73*rng(),rng()<.25?'partial':'fill');break
    case 'light':mark(a,.085+.065*rng());if(rng()<.5)settings[b].level=.008+.018*rng();break
    case 'very-light':mark(a,.025+.055*rng());break
    case 'erasure':settings[a]={...settings[a],shape:'erase',level:.12+.30*rng()};break
    case 'stray':settings[a]={...settings[a],shape:'line',level:.4+.5*rng()};break
    case 'missing-ring':mark(a,.20+.7*rng());settings[a].outline='missing';settings[b].outline='missing';break
    case 'faint-ring':mark(a,.20+.7*rng());settings[a].outline='faint';break
    case 'multiple':mark(a,.65+.30*rng());mark(b,.60+.32*rng());break
    case 'unequal-multiple':mark(a,.8+.18*rng());mark(b,.10+.30*rng());break
    case 'ambiguous':mark(a,.42+.4*rng());settings[b]={...settings[b],shape:'erase',level:.18+.35*rng()};break
    case 'invalid':mark(a,.9);settings[b].invalid=true;break
   }
   return {settings,expect:marks.sort((x,y)=>x-y).map(i=>kind==='MC'?'ABCDE'[i]:String(i)).join('')||' ',cat}
  }
  // MC pages contain both empty and printed cohorts. NR panels have digits
  // independently chosen for each column. Ground truth comes from the drawing
  // commands, never from either recognizer.
  for(let i=0;i<24;i++){
   const cat=categories[(i+p)%categories.length],m=make('MC',i,cat),printed=i%2===0
   l.mc.push(m.settings.map((t,j)=>draw(65+32*j+300*(i%3),40+38*Math.floor(i/3),printed?j+1:0,t.level,t.shape,t.outline,t.invalid)))
   l.methods.push(printed?'printed':'empty');ref.push({kind:'MC',i,...m})
  }
  for(let k=0;k<5;k++){
   const x=55+(k%3)*285,y=435+Math.floor(k/3)*380,cols=Array.from({length:4},(_,j)=>make('NR',j,categories[(p+k*4+j)%categories.length]))
   const row=[draw(x+32,y-30,1,0,'fill','normal'),draw(x+64,y-30,1,0,'fill','normal')]
   for(let d=0;d<10;d++)for(let j=0;j<4;j++){
    const t=cols[j].settings[d];row.push(draw(x+j*32,y+d*30,d+1,t.level,t.shape,t.outline,t.invalid))
   }
   l.nr.push(row);cols.forEach((m,j)=>ref.push({kind:'NR',i:k,j,...m}))
  }
  pages.push({g:{width,height,values},l,ref})
 }
 return pages
}
function evaluate(pages,reader,limits){
 const stats={},records=[]
 for(const [page,{g,l,ref}] of pages.entries()){
  const out=reader(g,l,{limits})
  for(const t of ref){
   const q=t.kind==='MC'?out.mc[t.i]:out.nr[t.i].slots[t.j]
   // MC exact set qualification, NR multiple is reviewed (not a number);
   // legacy binary multiple can identify the exact set only if no uncertain rival.
   const scores=q.scores||q.fractions||[],[low,high]=q.printed?[.28,.56]:t.kind==='MC'?[.13,.52]:[.43,.55]
   const multi=q.qualification?q.marks:q.reason==='multiple'&&scores.every(s=>Number.isFinite(s)&&(s<=low||s>=high))?scores.map((s,i)=>s>=high?'ABCDE'[i]:'').join(''):undefined
   const invalid=t.settings.some(c=>c.invalid)
   const got=invalid?undefined:!q.reason?q.value:t.kind==='MC'&&q.reason==='multiple'&&multi?multi:undefined
   const expected=t.cat==='invalid'?undefined:t.kind==='NR'&&t.expect.length>1?undefined:t.expect
   const accept=got!==undefined,correct=accept&&got===expected
   const s=stats[t.cat]??={total:0,accepted:0,correct:0,wrong:0};s.total++;s.accepted+=Number(accept);s.correct+=Number(correct);s.wrong+=Number(accept&&!correct)
   records.push({page:page+1,kind:t.kind,row:t.i+1,column:t.j==null?undefined:t.j+1,category:t.cat,expected,got,decision:accept?(correct?'correct':'wrong'):'review',reason:q.veto||q.reason,evidence:q.qualification?.filter(e=>e.darkness>=.025)})
  }
 }
 const totals=Object.values(stats).reduce((a,v)=>Object.fromEntries(Object.keys(v).map(k=>[k,(a[k]||0)+v[k]])),{})
 return {totals,stats,records}
}


categories=[...categories,'cross','tick','uneven','partial']
for(const seed of [77531,628134,793521]){
 const pages=dataset(seed,true)
 for(const [peerBlank,tolerance] of [[0,0],[.75,.006],[.75,.012],[1,.006],[1,.012],[1,.02]]){
  const out=evaluate(pages,readResponses,{...policy,peerBlank,tolerance})
  console.log(JSON.stringify({seed,peerBlank,tolerance,totals:out.totals,stats:out.stats}))
 }
}
