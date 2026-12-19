import {provisional,makeTemplate} from './batch76.js'
import {attach} from './mc82.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {locate,verifiedSites,additionalPage} from './unified80.js'
import {discover,read,layout} from './regions78.js'
import {circles,recurring,numberedLayout} from '../v73/src/scanner-collective.js'

function page(dx=0,omit=false,print=false){
 const width=1600,height=2000,values=new Uint8Array(width*height).fill(255)
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  if(omit&&i===1&&j===1)continue
  const x=240+j*42+dx,y=300+i*56
  for(let u=-11;u<=11;u++)for(let v=-11;v<=11;v++){
   const d=Math.hypot(u,v)
   if(Math.abs(d-10)<1.1||j===i%4&&d<=10||print&&Math.abs(u)<2&&Math.abs(v)<5)values[(y+v)*width+x+u]=0
  }
 }
 return {width,height,values}
}
function profile(){
 const pool=recurring([0,1,2].map(d=>circles(page(d))))
 return {blocks:discover(page()),dims:'1600x2000',pool,student:numberedLayout(pool,{})}
}
test('distinct student coordinate system and offset recovery retain exact grading order',()=>{
 const model=profile()
 for(const r of model.student.mc)for(const p of r)p.x+=70
 const out=locate(page(90),model)
 assert.equal(out.registration.method,'template offset')
 assert.equal(out.recovered,true)
 assert.equal(read(page(90),layout(out)).mc.map(q=>q.value).join(''),'ABCDABCD')
})
test('a physically absent ring cannot borrow a mark or a blank from the bank',()=>{
 const g=page(0,true),model=profile()
 assert.deepEqual(verifiedSites(g,circles(g),model.pool),[])
 const out=locate(g,model)
 assert.ok(out.recovered)
 const {mc}=read(g,layout(out))
 assert.equal(mc[1].unreadable,true)
 assert.equal(mc[1].value,undefined)
 assert.equal(mc.filter(q=>q.unreadable).length,1)
 const template=makeTemplate(layout(out))
 const keys=attach(Object.fromEntries(template.items.map(t=>[t.id,t.id==='MC2'?'AB':'A'])),{MC2:{mcMode:'any'}})
 const grade=provisional(template,keys,{mc,nr:[]},true)
 assert.equal(grade.pending,1)
 assert.equal(grade.items[1].pending,true)
 assert.equal(grade.items[1].points,0)
})
test('contradictory interior print cannot fall back to geometric agreement',()=>{
 assert.throws(()=>locate(page(0,false,true),profile()),/print/)
})
test('unsupported replacement profiles never fall through to Standard',async()=>{
 await assert.rejects(additionalPage(null,{revision:99},{}),/Unsupported/)
})
test('implausible radii excluded from template correspondence',()=>{
 const g=page(),raw=[...circles(g),{x:600,y:600,radius:1}]
 const out=locate(g,profile(),{raw,usable:raw,text:[]})
 assert.ok(out.registration)
 assert.ok(g.context.recovery.compatible<g.context.recovery.landmarks)
})
