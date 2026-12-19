import test from 'node:test'
import assert from 'node:assert/strict'
import {readResponses} from './recognition15.js'
const raster=()=>{
 const width=900,height=800,values=new Uint8Array(width*height).fill(255)
 const ring=(x,y,glyph,fill=255,stroke=false)=>{
  const p={x,y,radius:10}
  for(let u=-11;u<=11;u++)for(let v=-11;v<=11;v++){
   const d=Math.hypot(u,v),i=(y+v)*width+x+u
   if(Math.abs(d-10)<1.2)values[i]=0
   else if(d<=8)values[i]=stroke&&Math.abs(u)>1?255:fill
   if(glyph&&Math.abs(u)<1&&Math.abs(v)<3)values[i]=0
  }
  return p
 }
 return {g:{width,height,values},ring}
}
test('printed glyph calibration accepts isolated pencil and keeps empty and competing rows',()=>{
 const {g,ring}=raster(),mc=[]
 for(let i=0;i<12;i++)mc.push(Array.from({length:4},(_,j)=>ring(120+36*j,60+i*36,true,
  i===8?(j===2?160:255):i===9?255:i===10?(j<2?0:255):i===11?(j===1?170:255):j===i%4?0:255,i===11)))
 const q=readResponses(g,{mc,nr:[],methods:mc.map(()=> 'printed')}).mc
 assert.equal(q[8].value,'C')
 assert.equal(q[8].method,'adaptive-spatial')
 assert.equal(q[9].value,' ')
 assert.ok(q[10].reason)
 assert.notEqual(q[11].value,'B')
})
test('NR light pencil was binary blank; existing adaptive consensus can read each digit',()=>{
 const {g,ring}=raster(),nr=[]
 for(let i=0;i<3;i++){
  const x=70+i*230,y=210,word=[3,-1,7,1]
  const row=[ring(x+30,y-30,true,i===0?164:0),ring(x+60,y-30,true)]
  for(let d=0;d<10;d++)for(let j=0;j<4;j++)row.push(ring(x+30*j,y+30*d,true,i===2?255:d===word[j]?(i===0?164:0):255))
  if(i===2){ // remove the decimal mark too
   const p=row[0]
   for(let v=-8;v<=8;v++)for(let u=-8;u<=8;u++)if(Math.hypot(u,v)<=8)g.values[(p.y+v)*g.width+p.x+u]=255
  }
  nr.push(row)
 }
 const q=readResponses(g,{mc:[],nr}).nr
 assert.equal(q[0].value,'3.71')
 assert.equal(q[1].value,'3.71')
 assert.equal(q[2].value,'    ')
 assert.ok(q[0].slots.every(s=>s.recovered))
 assert.ok(q[0].slots[0].fractions[3]<.43)
})
test('two faint marks do not receive automatic credit',()=>{
 const {g,ring}=raster(),mc=[]
 for(let i=0;i<8;i++)mc.push(Array.from({length:4},(_,j)=>ring(120+36*j,60+36*i,true,i===7?(j<2?165:255):j===i%4?0:255)))
 const q=readResponses(g,{mc,nr:[],methods:mc.map(()=> 'printed')}).mc
 assert.ok(q[7].reason)
})

test('a dark choice with a broad light competing mark is withheld',()=>{
 const {g,ring}=raster(),mc=[]
 for(let i=0;i<8;i++)mc.push(Array.from({length:4},(_,j)=>ring(120+36*j,60+36*i,true,i===7?(j===0?0:j===1?165:255):j===i%4?0:255)))
 const q=readResponses(g,{mc,nr:[],methods:mc.map(()=> 'printed')}).mc
 assert.ok(q[7].reason)
})
test('broad pale ink needs isolated support and cannot override a rival',()=>{
 const {g,ring}=raster(),mc=[]
 for(let i=0;i<12;i++)mc.push(Array.from({length:4},(_,j)=>ring(120+36*j,60+i*36,true,
  i<9?(j===i%4?0:255):j===2?(i===10?195:212):i===10&&j===0?0:255,i===11)))
 const q=readResponses(g,{mc,nr:[],methods:mc.map(()=> 'printed')}).mc
 assert.equal(q[9].value,'C')
 assert.ok(q[10].reason)
 assert.notEqual(q[11].value,'C')
})
test('registered blank without outline is sampled; affirmative invalid geometry is held',()=>{
 const {g,ring}=raster(),row=[ring(130,170,true),ring(160,170,true)]
 for(let d=0;d<10;d++)for(let j=0;j<4;j++)row.push(ring(100+30*j,200+30*d,true,d===j+1?0:255))
 const p=row[31];p.registered=true;p.projected=true;p.ringDetected=false
 for(let v=-11;v<=11;v++)for(let u=-11;u<=11;u++)g.values[(p.y+v)*g.width+p.x+u]=255
 const read=()=>readResponses(g,{mc:[],nr:[row]}).nr[0]
 assert.equal(read().value,'1234')
 p.unreadable=true
 assert.equal(read().reason,'missing')
})
import {qualify} from './recognition15.js'
const evidence=(symbol,x,local=x,score=x)=>({symbol,p:{registered:true},x,local,score,binary:score,mean:x+.04,witness:true,controlCount:3,
 spatial:{spread:.27},coverage12:.23,minorSpread:.12,edgeDelta:.04*x})
test('ordinary evidence with low binary coverage does not require OCR or a majority of dark pixels',()=>{
 const group=Array.from({length:10},(_,i)=>evidence(String(i),i===3?.24:i===6?.025:.009,i===3?.238:i===6?.024:.009,i===3?.225:.03))
 const out=qualify(group,{reason:'uncertain',fractions:group.map(c=>c.score)},.012)
 assert.equal(out.value,'3')
 assert.equal(out.qualification[3].regime,'ordinary')
 assert.ok(out.qualification[3].dominance>9)
})
test('light mark boundary is continuous; independently dark choices stay multiple',()=>{
 const read=(a,b)=>qualify([evidence('A',a),evidence('B',b)],{scores:[a,b],reason:'uncertain'},.012)
 assert.equal(read(.09,.009).value,'A')
 assert.equal(read(.09,.02).reason,'uncertain')
 assert.equal(read(.15,.02).value,'A')
 const multiple=read(.90,.80)
 assert.equal(multiple.reason,'multiple');assert.equal(multiple.marks,'AB')
 assert.equal(read(.9,.12).reason,'uncertain')
})

test('ordinary textured fill is released without OCR; true multiple still held',()=>{
 const a=evidence('A',.24,.24,.23),b=evidence('B',.02),c=evidence('C',.01)
 a.edgeDelta=.44*a.x
 a.minorSpread=.20
 assert.equal(qualify([a,b,c],{reason:'uncertain',scores:[a.score,b.score,c.score]},.012).value,'A')
 const d=evidence('D',.82)
 assert.equal(qualify([a,b,c,d],{reason:'uncertain',scores:[a.score,b.score,c.score,d.score]},.012).reason,'multiple')
})
test('sub-light residual cannot itself veto an ordinary mark, but does not become a mark',()=>{
 const a=evidence('A',.52),b=evidence('B',.06),c=evidence('C',.01)
 assert.equal(qualify([a,b,c],{reason:'uncertain',scores:[a.score,b.score,c.score]},.012).value,'A')
 const blank=qualify([evidence('A',.035),evidence('B',.01)],{value:' ',scores:[.035,.01]},.012)
 assert.equal(blank.reason,'uncertain')
 assert.match(blank.veto,/blank-review boundary/)
})
