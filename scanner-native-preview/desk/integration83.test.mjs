import test from 'node:test'
import assert from 'node:assert/strict'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {prepare,locate} from './unified80.js'
import {discover,layout} from './regions78.js'
import {analyse} from './held83.js'

// Repeated round glyphs with adjacent narrow strokes above a valid MC block.
// One crowded glyph needs a saved OCR hint. Four trigger baseline filtering.
function sheet(crowded=0){
 const width=1530,height=1800,values=new Uint8Array(width*height).fill(255)
 for(let i=0;i<9;i++)for(let j=0;j<4;j++){
  if(!i&&!crowded)continue
  const x=200+j*42,y=i?270+i*56:100
  for(let u=-11;u<=11;u++)for(let v=-11;v<=11;v++){
   const d=Math.hypot(u,v)
   if(Math.abs(d-10)<1.1||i&&j===i%4&&d<=10)values[(y+v)*width+x+u]=0
  }
  if(!i&&j<crowded)for(let v=-8;v<=8;v++)values[(y+v)*width+x+15]=0
 }
 return {width,height,values}
}
function image(g){
 const pixels=new Uint8ClampedArray(g.values.length*4).fill(255)
 g.values.forEach((v,i)=>{if(!v)pixels.fill(0,i*4,i*4+3)})
 return {width:g.width,height:g.height,pixels}
}
const hints=[{x:200,y:100,radius:11,ocr:true}]
const model={blocks:discover(sheet()),revision:81,hints}
test('direct page and diagnostics respect contextual rejection without a pool',()=>{
 const g=sheet(4),sites=classifySites(g)
 assert.equal(sites.text.length,4)
 assert.equal(layout(discover(g,sites.usable)).mc.length,8)
 assert.equal(layout(locate(g,model)).mc.length,8)
 const replay=analyse(image(g),model,'Different region count')
 assert.equal(replay.report.detected.mc,1)
 assert.equal(replay.report.status,'Layout registered during replay')
})
test('a saved OCR hint needs local strokes and reaches direct alignment',()=>{
 const g=sheet(1)
 assert.equal(classifySites(g).text.length,0)
 assert.equal(classifySites(g,hints).text.length,1)
 assert.equal(layout(locate(g,model)).mc.length,8)
 assert.equal(layout(locate(sheet(),{...model,hints:[{...hints[0],y:326}]})).mc.length,8)
})
for(const n of [1,3])test('key discovery removes crowded text with '+n+' sheet(s)',async()=>{
 const g=sheet(4)
 const p=await prepare(g,n,async i=>{assert.ok(Number.isInteger(i)&&i>=1&&i<=n);return image(sheet(4))},()=>{},new AbortController().signal)
 assert.equal(layout(p.blocks).mc.length,8)
})
import {verifiedSites} from './unified80.js'
test('a recurring pool cannot put a rejected text contour back as a projected bubble',()=>{
 const g=sheet()
 for(let v=-8;v<=8;v++)g.values[(326+v)*g.width+215]=0
 const {usable,raw,text}=classifySites(g,[{...hints[0],y:326}])
 assert.equal(text.length,1)
 const pool=raw.map(t=>({...t,votes:5}))
 assert.equal(verifiedSites(g,usable,pool).length,1)
 assert.equal(verifiedSites(g,usable,pool,raw).length,0)
 const out=locate(g,{...model,hints:[{...hints[0],y:326}],pool,dims:'1530x1800'})
 assert.equal(layout(out).mc[0][0].unreadable,true)
})
test('unrecognized profiles cannot claim successful layout replay',()=>{
 const report=analyse(image(sheet()),{...model,revision:99},'Different region count').report
 assert.equal(report.status,'No regional profile')
})
import {summary} from './held83.js'
import {pageEvidence} from './regions78.js'
test('print conflicts block both the replay and the actual page check',()=>{
 const g=sheet()
 const peer=Array.from({length:8},()=>Array.from({length:336},(_,i)=>Number(i<40)))
 const p={...model,peers:[peer,peer]}
 assert.throws(()=>pageEvidence(g,locate(g,p),p),/printed version/)
 const {report}=analyse(image(g),p,'Check the printed version')
 assert.equal(report.status,'Check the printed version')
 assert.deepEqual(report.printComparison,{rows:8,matched:0,peers:2})
 assert.match(summary(report),/0 of 8 multiple-choice rows/)
 assert.doesNotMatch(JSON.stringify(report),/windows|pixels|answers|glyphs|nameImage/)
})
test('excluded papers retain the reason even if registration now succeeds',()=>{
 const {report}=analyse(image(sheet()),model,'Excluded during page verification')
 assert.match(summary(report),/remains on hold/)
 assert.equal(report.status,'Layout registered during replay')
 assert.equal(analyse(image(sheet()),{...model,source:'blank'},'').report.status,'Attach and confirm a key')
})
test('equal counts with a displaced block report measured distance, no labels or answers',()=>{
 const p=structuredClone(model)
 for(const t of p.blocks[0].rows.flat())t.x+=100
 p.blocks[0].name='private'
 const {report}=analyse(image(sheet()),p,'Region moved or missing')
 assert.equal(report.status,'Region moved or missing')
 assert.match(summary(report),/100 pixels/)
 assert.ok(!JSON.stringify(report).includes('private'))
})
