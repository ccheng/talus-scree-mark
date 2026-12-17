import test from 'node:test'
import assert from 'node:assert/strict'
import {transform,propose} from './photo82.js'
import {project} from '../v73/src/projective.js'
const frame={width:1250,height:1620}
const corners=[{x:60,y:38},{x:1190,y:90},{x:1240,y:1590},{x:40,y:1500}]
test('output corners return to source pixels',()=>{
 const m=transform(frame,corners,1530,1980)
 for(const [i,[x,y]] of [[0,0],[1529,0],[1529,1979],[0,1979]].entries()){
  const p=project(m,x,y)
  assert.ok(Math.hypot(p.x-corners[i].x,p.y-corners[i].y)<1e-6)
 }
})
test('reject crossed, clipped, tiny and oversized mappings',()=>{
 const [a,b,c,d]=corners
 for(const q of [[a,c,b,d],[a,b,c,{x:-1,y:800}],[a,a,c,d]])assert.throws(()=>transform(frame,q,1530,1980))
 assert.throws(()=>transform(frame,corners,1980,6000))
})
test('propose paper against a dark surround',()=>{
 const data=new Uint8ClampedArray(4*frame.width*frame.height)
 for(let y=80;y<1520;y++)data.fill(255,4*(y*frame.width+100),4*(y*frame.width+1150))
 const p=propose({...frame,pixels:{data}})
 assert.ok(Math.abs(p[0].x-99.5)<1&&Math.abs(p[2].y-1519.5)<1)
})
