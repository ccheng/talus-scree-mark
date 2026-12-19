// Deterministic synthetic raster qualification with independently specified
// mark sets. Use BASELINE_DIR to point at the frozen V83.17 desk checkout.
// Classroom PDFs and response values are never used here.
import {readResponses,policy} from './recognition15.js'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const baseline=process.env.BASELINE_DIR?(await import(pathToFileURL(resolve(process.env.BASELINE_DIR,'recognition15.js')))).readResponses:null
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)}
const categories=['ordinary','light','very-light','blank','erasure','stray','missing-ring','faint-ring','multiple','unequal-multiple','ambiguous','invalid']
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
   const theta=rng()*Math.PI
   for(let j=-radius-2;j<=radius+2;j++)for(let i=-radius-2;i<=radius+2;i++){
    const d=Math.hypot(i,j),u=i*Math.cos(theta)+j*Math.sin(theta),v=-i*Math.sin(theta)+j*Math.cos(theta)
    let ink=0
    if(Math.abs(d-radius)<1.1)ink=outline==='missing'?0:outline==='faint'?.035:.9
    if(d<=radius*.80){
     const glyph=letter&&Math.abs(i)<Math.max(.75,radius*.09)&&Math.abs(j)<radius*(.18+.06*(letter%3))
     ink=glyph?.74:0
     if(shape==='fill')ink=Math.max(ink,level*(.92+.16*rng()))
     if(shape==='partial'&&u<radius*.05)ink=Math.max(ink,level)
     if(shape==='line'&&Math.abs(v)<radius*.10)ink=Math.max(ink,level)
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
    case 'ordinary':mark(a,.22+.73*rng(),rng()<.25?'partial':'fill');break
    case 'light':mark(a,.085+.065*rng());if(rng()<.5)settings[b].level=.008+.018*rng();break
    case 'very-light':mark(a,.035+.045*rng());break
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
const dev=dataset(12345,false)
const combinations=[.06,.08,.10].flatMap(light=>[.13,.15,.18].flatMap(ordinary=>[6,10,14].map(ratio=>({light,ordinary,ratio}))))
const sweeps=combinations.map(limits=>({limits,...evaluate(dev,readResponses,limits).totals}))
const fixed=sweeps.find(s=>Object.keys(policy).every(k=>s.limits[k]===policy[k]))
console.log('DEV',JSON.stringify(sweeps));console.log('PROPOSED',JSON.stringify(fixed))
console.log('DEVDETAIL',JSON.stringify(evaluate(dev,readResponses,policy).stats))
if(process.env.DEVRECORDS==='1')console.log('DEVRECORDS',JSON.stringify(evaluate(dev,readResponses,policy).records))
if(process.env.HOLDOUT==='1'){
 const holdout=dataset(Number(process.env.TEST_SEED||678901),true)
 const result=evaluate(holdout,readResponses,policy),old=baseline?evaluate(holdout,baseline,policy):null
 console.log('HOLDOUT',JSON.stringify({candidate:result.totals,baseline:old?.totals,categories:result.stats,baselineCategories:old?.stats}))
 if(process.env.RECORDS==='1')console.log('RECORDS',JSON.stringify({candidate:result.records,baseline:old?.records}))
}
