// Synthetic mixed-page recovery controls. No student inputs.
import assert from 'node:assert/strict'
import {makeTemplate,provisional} from './batch76.js'
import {discover,layout,read,reviewNeeds} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {register,recurring,rim} from '../v73/src/scanner-collective.js'
import test from 'node:test'
import {analyse} from './held83.js'
import {approvedPage} from '../v73/src/scanner-review-v71.js'

function sheet(page,mode='key',shift=0){
 const width=1600,height=2000,values=new Uint8Array(width*height).fill(255)
 const ink=(x,y)=>values[y*width+x+shift]=0
 function ring(x,y,fill=false){
  for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
   const d=Math.hypot(i,j)
   if(Math.abs(d-10)<1.1||fill&&d<=10)ink(x+i,y+j)
  }
 }
 if(page===1){
  for(let i=0;i<10;i++)for(let j=0;j<27;j++)ring(180+30*j,100+30*i)
  for(let b=0;b<5;b++)for(let i=0;i<(b===4?4:5);i++)for(let j=0;j<4;j++)
   ring(170+280*b+j*38,650+55*i,j===(i+(mode==='key'?0:1))%4)
 }else for(let i=0;i<5;i++){
  for(let j=0;j<5;j++)ring(170+30*j,1050+80*i)
  ring(350,1050+80*i)
 }
 for(let b=0;b<(page===1?5:1);b++)for(let i=-1;i<10;i++)for(let j=0;j<4;j++){
  if(i<0&&(j===0||j===3))continue
  const target=b===0&&i===2&&j===0
  const x=170+280*b+j*38+(mode==='local-shift'&&b===0?38:0),y=(page===1?1160:230)+i*38+(mode==='fragmented'&&b===0&&i===2&&j<2?(j?-3:3):0)
  if(target&&mode==='absent'||mode==='missing-grid'&&b===0)continue
  ring(x,y,i===(mode==='key'?[8,3,5,7]:[2,4,6,1])[j])
  if(target&&mode==='stroke')for(let k=0;k<24;k++)ink(x-k,y)
  if(target&&mode==='broad')for(let k=0;k<22;k++)for(let u=-11;u<=11;u++)ink(x-k,y+u)
 }
 if(mode==='extra')for(let i=0;i<4;i++)for(let j=0;j<4;j++)ring(850+j*38,1710+i*55)
 return {width,height,values}
}
function image(g){
 const pixels=new Uint8ClampedArray(g.values.length*4).fill(255)
 g.values.forEach((v,i)=>{if(!v)pixels.fill(0,4*i,4*i+3)})
 return {pixels,width:g.width,height:g.height}
}
for(const page of [1,2]){
 const blocks=discover(sheet(page)),l=layout(blocks)
 const pool=recurring([0,1,2].map(dx=>classifySites(sheet(page,'clean',dx)).usable))
 const model={blocks,pool,dims:'1600x2000',revision:81}
 test('mixed page '+page+' restores a broad fill from student observations only',()=>{
  const g=sheet(page,'broad',5),input=classifySites(g)
  assert.throws(()=>discover(g,input.usable),/Incomplete numerical/)
  assert.throws(()=>locate(g,{...model,pool:[]}))
  assert.throws(()=>locate(g,{...model,pool:pool.map(p=>({...p,votes:2}))}))
  const out=locate(g,model),r=read(g,layout(out))
  assert.equal(out.registration.method,'template')
  assert.ok(out.registration.anchors<=256)
  assert.equal(out.registration.projected,1)
  assert.equal(out.recovered,true)
  assert.equal(r.mc.map(t=>t.value).join(''),page===1?'BCDABBCDABBCDABBCDABBCDA':'')
  assert.deepEqual(r.nr.map(t=>t.value),Array(page===1?5:1).fill('2461'))
  assert.equal(rim(g,layout(out).nr[0][10]),23)
  assert.equal(out.filter(b=>['name','wr'].includes(b.kind)).flatMap(b=>b.rows.flat()).filter(p=>p.projected).length,0)
  const replay=analyse(image(g),model,'Incomplete numerical panel').report
  assert.ok(!replay.inspectionRequired)
  assert.equal(replay.recovery.method,out.registration.method)
  const confirmation={batchConfirmed:true,inspected:new Set(),excluded:new Set()}
  const held={page,reading:true,evidence:'inspect'}
  assert.equal(approvedPage(held,confirmation),false)
  confirmation.inspected.add(page)
  assert.equal(approvedPage(held,confirmation),true)
  confirmation.excluded.add(page)
  assert.equal(approvedPage(held,confirmation),false)
 })
 test('mixed page '+page+' preserves direct registration and holds contradictory forms',()=>{
  assert.equal(locate(sheet(page,'clean',5),model).registration.method,'template')
  for(const mode of ['missing-grid','extra','local-shift'])assert.throws(()=>locate(sheet(page,mode,5),model),undefined,mode)
  const g=sheet(page,'broad',5),input=classifySites(g)
  const q=layout(blocks).nr[0][10]
  const rejected={...q,x:q.x+5}
  const local=locate(g,model,{...input,raw:input.raw.concat(rejected),text:[rejected]})
  assert.ok(read(g,layout(local)).nr[0].unreadable)
 })
 test('mixed page '+page+' reuses the V76 offset solver',()=>{
  const g=sheet(page,'broad',21)
  const result=locate(g,model)
  assert.equal(result.registration.method,'template offset')
  assert.equal(read(g,layout(result)).nr[0].value,'2461')
 })
}
test('recovery preserves approved MC exclusions and isolates an uncertain name and flags an unverified score',()=>{
 for(const page of [1,2]){
  const blocks=discover(sheet(page))
  const pool=recurring([0,1,2].map(dx=>classifySites(sheet(page,'clean',dx)).usable))
  const model={blocks,pool,dims:'1600x2000',revision:81}
  const g=sheet(page,'broad',5)
  if(page===1){
   blocks.find(b=>b.kind==='mc').skip=[0]
   assert.equal(layout(locate(g,model)).mc.length,23)
  }
  const p=blocks.find(b=>b.kind===(page===1?'name':'wr')).rows[0][0]
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++)
   g.values[(Math.floor(p.y)+j)*g.width+Math.floor(p.x)+5+i]=255
  if(page===2)assert.equal(reviewNeeds(locate(g,model)).responseReview,1)
  else{
   const out=locate(g,model)
   assert.deepEqual(reviewNeeds(out),{identityReview:true,responseReview:0})
   assert.equal(read(g,layout(out)).nr[0].value,'2461')
   assert.ok(out.recovered)
  }
 }
})
test('a damaged multiple-choice position cannot change the MC reader or item order',()=>{
 const blocks=discover(sheet(1))
 const pool=recurring([0,1,2].map(dx=>classifySites(sheet(1,'clean',dx)).usable))
 const g=sheet(1,'clean',5)
 for(let i=0;i<22;i++)for(let j=-11;j<=11;j++)g.values[(650+j)*g.width+213-i]=0
 const out=locate(g,{blocks,pool,dims:'1600x2000',revision:81})
 assert.equal(out.recovered,true)
 assert.deepEqual(layout(out).methods,layout(blocks).methods)
 assert.equal(read(g,layout(out)).mc.map(t=>t.value).join(''),'BCDABBCDABBCDABBCDABBCDA')
})
for(const page of [1,2])test('isolated missing digit goes to review on page '+page,()=>{
 const blocks=discover(sheet(page))
 const pool=recurring([0,1,2].map(dx=>classifySites(sheet(page,'clean',dx)).usable))
 const g=sheet(page,'absent',5),model={blocks,pool,dims:'1600x2000',revision:81}
 const out=locate(g,model),l=layout(out),r=read(g,l)
 assert.equal(out.recovered,true)
 assert.deepEqual(reviewNeeds(out),{identityReview:false,responseReview:1})
 assert.equal(r.nr[0].value,undefined)
 const answers=Object.fromEntries([...l.mc.map((_,i)=>['MC'+(i+1),'A']),...l.nr.map((_,i)=>['NR'+(i+1),'2461'])])
 const {items}=provisional(makeTemplate(l),answers,r,true)
 const first=items.find(t=>t.id==='NR1')
 assert.equal(first.pending,true)
 assert.equal(first.points,0)
 assert.equal(first.unresolved,true)
 assert.ok(items.filter(t=>/^NR/.test(t.id)&&t!==first).every(t=>t.points===1))
 assert.equal(analyse(image(g),model,'Incomplete numerical panel').report.responseReview,1)
 // A second unsupported digit must never pass as the same local defect.
 const p=l.nr[0][15]
 for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++)g.values[(Math.round(p.y)+j)*g.width+Math.round(p.x)+i]=255
 assert.equal(read(g,layout(locate(g,model))).nr[0].unreadable,true)
})
test('a missing name column or whole name block goes to identity review',()=>{
 const blocks=discover(sheet(1)),pool=recurring([0,1,2].map(dx=>classifySites(sheet(1,'clean',dx)).usable))
 for(const width of [30,900]){
  const g=sheet(1,'clean')
  for(let y=50;y<420;y++)g.values.fill(255,y*g.width+165,y*g.width+165+width)
  const out=locate(g,{blocks,pool,dims:'1600x2000',revision:81})
  assert.equal(reviewNeeds(out).identityReview,true)
  assert.deepEqual(read(g,layout(out)).nr.map(t=>t.value),Array(5).fill('2461'))
 }
})
test('approved template reads a fragmented digit row without student block discovery',()=>{
 const blocks=discover(sheet(1)),dims='1600x2000'
 const evidence=[0,1,2].map(dx=>({id:'id'+dx,size:dims,points:discover(sheet(1,'clean',dx)).flatMap(b=>b.rows.flat())}))
 const model={blocks,dims,evidence,revision:81}
 const before=structuredClone(model)
 assert.throws(()=>discover(sheet(1,'fragmented',5)),/Incomplete numerical/)
 const g=sheet(1,'fragmented',5),out=locate(g,model)
 assert.equal(g.discovery,undefined)
 assert.equal(g.context.recovery.source,'approved observations')
 assert.equal(out.registration.projected,0)
 assert.deepEqual(read(g,layout(out)).nr.map(q=>q.value),Array(5).fill('2461'))
 const replay=analyse(image(g),model,'Incomplete numerical panel').report
 assert.equal(replay.method,'template')
 assert.equal(replay.discoveryFailure,undefined)
 assert.equal(replay.panel,undefined)
 assert.deepEqual(model,before)
})
test('the confirmed key fixes ordering and rejects extra options, score strips and rows',()=>{
 const model={revision:81,blocks:discover(sheet(1)),keySize:'1600x2000'}
 for(const offset of [4,6]){
  const g=sheet(1,'clean'),input=classifySites(g)
  const extra={x:170+38*offset,y:650,radius:10}
  const single={...input,usable:[...input.usable,extra]}
  if(offset===4)assert.equal(reviewNeeds(locate(g,model,single)).responseReview,1)
  else assert.throws(()=>locate(g,model,single),/unexpected/)
  assert.throws(()=>locate(g,model,{...input,usable:[...single.usable,{...extra,y:705}]}),/unexpected/)
  assert.equal(g.discovery,undefined)
 }
 for(const mode of ['extra','missing-grid','local-shift']){
  const g=sheet(1,mode)
  assert.throws(()=>locate(g,model))
  assert.equal(g.discovery,undefined)
 }
 const g=sheet(1,'clean'),input=classifySites(g)
 const interiors=input.usable.map(p=>({...p,radius:p.radius/2}))
 const out=locate(g,model,{...input,usable:[...interiors,...input.usable]})
 assert.equal(out.registration.projected,0)
 assert.equal(g.context.recovery.source,'confirmed key')
})
