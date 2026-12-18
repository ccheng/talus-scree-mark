import {test} from 'node:test'
import assert from 'node:assert/strict'
import {discover,layout,align,read} from './regions78.js'
function form(shift=0,skip=false,change=false){
 const width=1600,height=2000,values=new Uint8Array(width*height).fill(255)
 function ring(x,y,fill=false,glyph=false){
  for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
   const d=Math.hypot(i,j)
   if(Math.abs(d-10)<1.1||fill&&d<=10||glyph&&Math.abs(j)<2&&Math.abs(i)<5)values[(y+i)*width+x+j+shift]=0
  }
 }
 for(let i=0;i<12;i++)for(let j=0;j<27;j++)ring(170+30*j,80+30*i)
 for(let i=0;i<7;i++)for(let j=0;j<4;j++){
  ring(180+j*42,600+50*(i+(i>3)),j===i%4)
  ring(530+j*30,600+i*44,j===2,!change)
 }
 for(const y of [570,1100])for(let i=-1;i<10;i++)for(let j=0;j<4;j++){
  if(i<0&&(j===0||j===3)||skip&&i===5&&j===2)continue
  ring(880+j*36,y+i*30,i===[3,-1,7,1][j])
 }
 for(let j=0;j<5;j++)ring(120+j*30,1600)
 ring(300,1600)
 return {width,height,values}
}
test('mixed layout, gap, vertically stacked panels, large fit and per-block readings',()=>{
 const ref=discover(form()),g=form(8),l=layout(align(ref,discover(g)))
 assert.deepEqual(ref.map(b=>b.method||b.kind),['wr','name','empty','printed','nr','nr'])
 assert.equal(l.mc.length,14)
 const q=read(g,l)
 assert.equal(q.mc.map(q=>q.value).join(''),'ABCDABCCCCCCCC')
 assert.deepEqual(q.nr.map(q=>q.value),['3.71','3.71'])
})
test('incomplete panel, changed print, blank page and unknown reader fail closed',()=>{
 assert.throws(()=>discover(form(0,true)))
 assert.throws(()=>align(discover(form()),discover(form(0,false,true))))
 const g=form();g.values.fill(255);assert.throws(()=>discover(g))
 const r=discover(form());r.find(b=>b.kind==='mc').method='unknown';assert.throws(()=>layout(r))
})
test('explicit exclusions persist, ambiguous marks stay unresolved, student blanks retain a slot',()=>{
 const g=form(),blocks=discover(g),m=blocks.find(b=>b.method==='printed')
 m.skip=[1]
 const l=layout(align(structuredClone(blocks),discover(g)))
 assert.equal(l.mc.length,13)
 const fill=(p,v)=>{for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)if(i*i+j*j<76)g.values[(Math.floor(p.y)+i)*g.width+Math.floor(p.x)+j]=v}
 fill(l.mc[7][1],0);fill(l.mc[8][2],255)
 const q=read(g,l)
 assert.ok(q.mc[7].reason)
 assert.equal(q.mc[8].value,' ')
})
test('short blocks use constrained translation with an inspection hold',()=>{
 const mc=discover(form()).find(b=>b.method==='empty')
 mc.rows=mc.rows.slice(0,2)
 assert.equal(align([mc],[mc]).short,true)
 const other=structuredClone(mc);other.rows[1][0].x+=6
 assert.throws(()=>align([mc],[other]))
})
test('concentric letter contours cannot split MC rows or create half-mark strips',()=>{
 const points=[],g=form()
 for(let col=0;col<5;col++)for(let row=0;row<(col===4?4:5);row++)for(let j=0;j<4;j++){
  const x=160+285*col+40*j,y=800+54*row
  points.push({x,y,radius:13})
  if(j!==row%4)points.push({x:x-.5,y,radius:6})
 }
 const blocks=discover(g,points)
 assert.deepEqual(blocks.map(b=>[b.kind,b.rows.length]),[5,5,5,5,4].map(n=>['mc',n]))
 assert.equal(g.discovery.nestedRemoved,72)
})
import {analyse} from './held83.js'
test('held diagnostics identify a broken digit row and distinguish a region-count mismatch',()=>{
 const image=g=>{
  const pixels=new Uint8ClampedArray(g.values.length*4).fill(255)
  g.values.forEach((v,i)=>{if(!v)pixels.fill(0,i*4,i*4+3)})
  return {width:g.width,height:g.height,pixels}
 }
 const blocks=discover(form())
 const partial=analyse(image(form(0,true)),{revision:78,blocks},'Incomplete numerical panel').report
 assert.equal(partial.panel.firstUnlinkedDigit,5)
 assert.equal(partial.expected.nr,2)
 assert.equal(partial.detected,undefined)
 const mismatch=analyse(image(form()),{revision:78,blocks:blocks.slice(1)},'Different region count').report
 assert.equal(mismatch.status,'Different region count')
 assert.equal(mismatch.expected.wr,0)
 assert.equal(mismatch.detected.wr,1)
})
import {registerStudent} from './regions78.js'
import {circles} from '../v73/src/scanner-collective.js'
test('recover strong filled sites only with local ring support and a matching page',()=>{
 const ref=discover(form()),g=form(6)
 const points=circles(g)
 const omit=(x,y)=>points.filter(p=>Math.hypot(p.x-x-6,p.y-y)>5)
 for(const [x,y] of [[880,660],[988,600],[952,780]]){
  const raw=omit(x,y)
  assert.throws(()=>align(ref,discover(g,raw)))
  const result=registerStudent(g,ref,raw)
  assert.equal(result.registration.projected,1)
  assert.equal(result.recovered,true)
  assert.equal(result.flatMap(b=>b.rows.flat()).filter(p=>p.projected).length,1)
  assert.throws(()=>registerStudent(g,ref.slice(1),raw))
 }
 assert.throws(()=>registerStudent(g,ref,omit(880,720)))
 assert.throws(()=>registerStudent(form(0,true),ref))
 assert.equal(registerStudent(g,ref).recovered,undefined)
})
import {locate} from './unified80.js'
test('pencil strokes joined to two filled rings survive complete raster discovery without a student pool',()=>{
 const blocks=discover(form()),g=form(4)
 for(const y of [660,1190])for(let x=863;x<=884;x++)g.values[y*g.width+x]=0
 assert.throws(()=>discover(g),/Incomplete numerical/)
 const result=locate(g,{blocks})
 assert.equal(result.registration.projected,2)
 assert.equal(result.recovered,true)
 assert.deepEqual(read(g,layout(result)).nr.map(q=>q.value),['3.71','3.71'])
 const pixels=new Uint8ClampedArray(g.values.length*4).fill(255)
 g.values.forEach((v,i)=>{if(!v)pixels.fill(0,i*4,i*4+3)})
 const replay=analyse({...g,pixels},{blocks,revision:81},'Incomplete numerical panel')
 assert.equal(replay.report.recoveredSites,2)
 assert.equal(replay.points.filter(p=>p.projected).length,2)
})
