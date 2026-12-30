import test from 'node:test'
import assert from 'node:assert/strict'
import {nameBubbleSlots} from './name-bubbles84.js'
import {sample} from '../v73/src/scanner-collective.js'
import {fuseName} from './name-fusion84.js'
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
function fixture(words,{blankOption=true,registered=true}={}){
 const symbols=(blankOption?'*':'')+letters,r=10,pitch=28,width=(symbols.length+1)*pitch,height=(words.length+1)*pitch
 const values=new Uint8Array(width*height).fill(255)
 const rows=words.map((marks,i)=>Array.from(symbols,(symbol,j)=>{
  const p={x:(j+1)*pitch,y:(i+1)*pitch,radius:r,registered,ringDetected:true}
  for(let y=-r-1;y<=r+1;y++)for(let x=-r-1;x<=r+1;x++){
   const h=Math.hypot(x,y),k=(p.y+y)*width+p.x+x
   if(Math.abs(h-r)<.9)values[k]=35
   // Printed-label strokes, intentionally repeated across physical slots.
   if(symbol!=='*'&&Math.abs(x)<=3&&y===j%5-2)values[k]=95
   if(marks.includes(symbol)&&h<.83*r)values[k]=marks.includes('+')?175:75
  }
  return p
 }))
 return {g:{width,height,values},rows,index:s=>symbols.indexOf(s)}
}
const read=f=>nameBubbleSlots(f.g,f.rows)
test('full 27-site name rows, broad grey pencil below binary threshold and dark marks',()=>{
 const f=fixture(['A+','L+','S','I','H','Z',''])
 const b=read(f)
 assert.deepEqual(b.map(s=>s.letter??s.state),['A','L','S','I','H','Z','blank'])
 assert.ok(sample(f.g,f.rows[0][f.index('A')],'nr')<.28)
 assert.equal(fuseName(b,'',[]).text,'ALSIHZ')
})
test('26-site rows and explicit 27th blank option',()=>{
 const a=read(fixture(['A','Z',''],{blankOption:false}))
 assert.deepEqual(a.map(s=>s.letter??s.state),['A','Z','blank'])
 const b=read(fixture(['*','A','Z','']))
 assert.deepEqual(b.map(s=>s.letter??s.state),['blank','A','Z','blank'])
})
test('missing filled contour and an unrelated projected contour no longer veto supported rows',()=>{
 const f=fixture(['S','I','H',''])
 for(const s of ['S','Q'])Object.assign(f.rows[0][f.index(s)],{projected:true,ringDetected:false})
 assert.equal(read(f)[0].letter,'S')
 assert.equal(read(f)[1].letter,'I')
 assert.equal(read(f)[2].letter,'H')
})
test('legacy projected geometry, unsupported and cropped rows are not guessed',()=>{
 const f=fixture(['A','B','C','D','E',''])
 Object.assign(f.rows[0][f.index('A')],{projected:true,registered:false,ringDetected:false})
 f.rows[1].slice(0,18).forEach(p=>Object.assign(p,{projected:true,ringDetected:false}))
 f.rows[2][0].x=0
 f.rows[3][1].unreadable=true
 f.rows[4].splice(0,2)
 assert.deepEqual(read(f).map(s=>s.state),['missing','missing','missing','missing','missing','ambiguous'])
})
test('genuine double marks, blank plus letter and competing faint ink never become clear',()=>{
 const f=fixture(['AB','*C','DE+','F','G',''])
 const s=read(f)
 assert.deepEqual(s.slice(0,3).map(x=>x.state),['ambiguous','ambiguous','ambiguous'])
 assert.ok(s.slice(0,3).every(x=>!x.letter))
 assert.equal(s[3].letter,'F')
})
test('name-only sampling does not alter pixels or registered geometry',()=>{
 const f=fixture(['A','B','C',''])
 const old=structuredClone({g:f.g,rows:f.rows});read(f);assert.deepEqual(f.g,old.g);assert.deepEqual(f.rows,old.rows)
})
test('legacy complete observed rows still use qualified marks',()=>{
 const f=fixture(['A','B','C',''],{registered:false});assert.deepEqual(read(f).map(s=>s.letter??s.state),['A','B','C','blank'])
})

test('MC/NR recognition is byte-for-byte equivalent to the e7 baseline on a mixed raster',async()=>{
 const base=await import('../desk84-3e7/recognition15.js')
 const next=await import('./recognition15.js')
 const f=fixture(['A','B','C','D','E','F','G','H','I','J','K','L'])
 const mc=f.rows.slice(0,4).map(r=>r.slice(1,6))
 const nr=[f.rows[0].slice(1,3).concat(f.rows.slice(1,11).flatMap(r=>r.slice(7,11)))]
 const layout={mc,nr,methods:['printed','empty','printed','empty']}
 const a=base.readResponses(f.g,layout),b=next.readResponses(f.g,layout)
 assert.deepEqual(b,a);read(f);assert.deepEqual(next.readResponses(f.g,layout),a)
})
