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
 assert.ok(q[0].slots.every(s=>s.method==='adaptive-spatial'))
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
test('supported weak outline requires a clear mark elsewhere and low rival ink',()=>{
 const {g,ring}=raster(),row=[ring(130,170,true),ring(160,170,true)]
 for(let d=0;d<10;d++)for(let j=0;j<4;j++)row.push(ring(100+30*j,200+30*d,true,d===j+1?0:255))
 const p=row[31];p.unreadable=p.supportedSite=true
 const read=()=>readResponses(g,{mc:[],nr:[row]}).nr[0].slots[1]
 assert.equal(read().method,'registered-outline')
 ring(p.x,p.y,true,0)
 assert.notEqual(read().method,'registered-outline')
})
