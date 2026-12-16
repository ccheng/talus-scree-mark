import {test} from 'node:test'
import assert from 'node:assert/strict'
import {discover} from './printed77.js'
import {raster} from '../../scanner-development-tests/v61-raster.mjs'

test('reject empty raster',()=>{
 assert.throws(()=>discover({width:100,height:100,values:new Uint8Array(10000).fill(255)}))
})
test('detect mixed panels independent of question count',()=>{
 const g=raster()
 // Normalize horizontal pitch and vertical pitch independently using a generated lattice.
 g.values.fill(255)
 function ring(x,y){
  for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
   if(Math.abs(Math.hypot(i,j)-10)<1.1)g.values[(y+i)*g.width+x+j]=0
  }
 }
 for(let i=0;i<8;i++)for(let j=0;j<4;j++)ring(300+j*30,100+i*44)
 for(let i=-1;i<10;i++)for(let j=0;j<4;j++)if(i>=0||j===1||j===2)ring(700+j*30,150+i*30)
 for(let j=0;j<5;j++)ring(120+j*30,800)
 ring(300,800)
 const l=discover(g)
 assert.deepEqual([l.mc.length,l.nr.length,l.wr.length,l.wr[0].length-2],[8,1,1,4])
})
