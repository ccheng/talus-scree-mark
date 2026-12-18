// Research only, generated ink. No persistence, scoring, imports of user data or production hooks.
import assert from 'node:assert/strict'
import {discover,layout,read} from './regions78.js'
import {locate} from './unified80.js'
import {classifySites} from '../v73/src/scanner-context-v62.js'
import {register,recurring,rim} from '../v73/src/scanner-collective.js'
import {fitGridAffine,applyAffine} from '../v73/src/scanner-grid-fit.js'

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
  const x=170+280*b+j*38+(mode==='local-shift'&&b===0?38:0),y=(page===1?1160:230)+i*38
  if(target&&mode==='absent'||mode==='missing-grid'&&b===0)continue
  ring(x,y,i===(mode==='key'?[8,3,5,7]:[2,4,6,1])[j])
  if(target&&mode==='stroke')for(let k=0;k<24;k++)ink(x-k,y)
  if(target&&mode==='broad')for(let k=0;k<22;k++)for(let u=-11;u<=11;u++)ink(x-k,y+u)
 }
 if(mode==='extra')for(let i=0;i<4;i++)for(let j=0;j<4;j++)ring(850+j*38,1710+i*55)
 return {width,height,values}
}
// Compare an existing bounded fit with the production full-layout veto.
// An affine fit alone is deliberately NOT a decision to accept a page.
function probe(ref,g,input){
 const pairs=[],used=new Set()
 for(const [b,block] of ref.entries())for(const [i,row] of block.rows.entries())for(const from of row){
  const to=input.usable.find(p=>Math.hypot(p.x-from.x,p.y-from.y)<from.radius && !used.has(p))
  if(to){pairs.push({row:b+'-'+i,from,to});used.add(to)}
 }
 const anchors=pairs.length<=256?pairs:Array.from({length:256},(_,i)=>pairs[Math.floor(i*pairs.length/256)])
 const fit=fitGridAffine(anchors,{tolerance:5})
 if(fit.status!=='fit')return {fit:fit.status}
 const mapped=ref.map(b=>({...b,rows:b.rows.map(row=>row.map(p=>({...p,...applyAffine(fit.matrix,p)})))}))
 const answer=read(g,layout(mapped))
 const target=mapped.find(b=>b.kind==='nr').rows[3][0]
 return {anchors:anchors.length,held:fit.heldOut.supported,total:fit.heldOut.total,rim:rim(g,target),nr:answer.nr.map(t=>t.value||'?').join('/'),mc:answer.mc.map(t=>t.value||'?').join('')}
}
for(const page of [1,2]){
 const ref=discover(sheet(page)),l=layout(ref)
 const pool=recurring([0,1,2].map(dx=>classifySites(sheet(page,'clean',dx)).usable))
 const model={blocks:ref,pool,dims:'1600x2000',revision:81}
 const sites=[...l.mc,...l.nr].flat()
 if(page===1){
  assert.equal(sites.length,306)
  const exact=sites.map((p,i)=>({from:p,to:p,row:String(i>>2)}))
  assert.equal(fitGridAffine(exact.slice(0,256)).status,'fit')
  assert.equal(fitGridAffine(exact.slice(0,257)).status,'insufficient-evidence')
  assert.equal(register(l,sites),null)
 }
 assert.deepEqual(['mc','nr','name','wr'].map(k=>ref.filter(b=>b.kind===k).length),page===1?[5,5,1,0]:[0,1,0,5])
 console.log(page,ref.map(b=>b.kind).join(','),sites.length,'direct on perfect MC/NR only:',!!register(l,sites))
 for(const mode of ['clean','stroke','broad','absent','missing-grid','extra','local-shift']){
  const g=sheet(page,mode,5),input=classifySites(g)
  let status
  try{status=locate(g,model,input).registration.method}catch(e){status=e.message.split('.')[0]}
  const obs=probe(ref,g,input)
  if(['clean','stroke','broad','extra'].includes(mode)){
   assert.equal(obs.nr,Array(page===1?5:1).fill('2461').join('/'))
   assert.equal(obs.mc,page===1?'BCDABBCDABBCDABBCDABBCDA':'')
  }
  if(mode==='broad'){
   assert.equal(status,'Incomplete numerical panel')
   assert.equal(obs.rim,23)
  }
  if(mode==='absent'||mode==='missing-grid')assert.ok(obs.nr.startsWith('?'))
  if(mode==='local-shift'){assert.equal(status,'Insufficient registration support');assert.ok(obs.nr.startsWith('?'))}
  if(mode==='extra')assert.equal(status,'Different region count')
  console.log(page,mode,status,JSON.stringify(obs))
 }
}
