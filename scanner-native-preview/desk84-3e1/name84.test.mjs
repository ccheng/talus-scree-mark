import test from 'node:test'
import assert from 'node:assert/strict'
import {cropFrame,rotateFrame,nameGeometry,slotBounds,cleanStrip,regionName,turnFor,nameReadFrom,recognizeName} from './name84.js'
const f={width:2,height:3,pixels:Uint8Array.from([1,2,3,4,5,6])}
test('rotation exact for both sides and invertible without changing original',()=>{
 assert.deepEqual([...rotateFrame(f,'cw').pixels],[5,3,1,6,4,2]);assert.deepEqual([...rotateFrame(f,'ccw').pixels],[2,4,6,1,3,5])
 assert.deepEqual(rotateFrame(rotateFrame(f,'cw'),'ccw'),f);assert.deepEqual([...f.pixels],[1,2,3,4,5,6])
})
test('automatic default chosen from actual side, explicit rotation overrides it',()=>{
 assert.equal(turnFor(30,200,'left'),'cw');assert.equal(turnFor(30,200,'right'),'ccw');assert.equal(turnFor(200,30),'none')
 const rows=[40,65,86,115].map(y=>[{x:100,y},{x:112,y}])
 const left=nameGeometry({rows,side:'left'}),right=nameGeometry({rows,side:'right'})
 assert.equal(left.rect[3],102);assert.equal(left.turn,'cw');assert.equal(right.turn,'ccw')
 assert.ok(left.centers.every((v,i)=>!i||v>left.centers[i-1]));assert.equal(nameGeometry({rows,side:'left',turn:'ccw'}).turn,'ccw')
 const b=slotBounds(right.centers,right.rect[3]);assert.equal(b.length,4);assert.ok(b.every(([x,y])=>y>x))
})
test('registered crop luminance, white clipping, source unchanged',()=>{
 const pixels={data:Uint8ClampedArray.from([255,0,0,255,0,0,0,255])},im={width:2,height:1,pixels}
 assert.deepEqual([...cropFrame(im,[-1,0,4,1]).pixels],[255,76,0,255])
})
test('remove strong frame lines and separators, retain interior glyph strokes and original',()=>{
 const width=80,height=20,pixels=new Uint8Array(width*height).fill(255)
 for(let x=0;x<width;x++){pixels[x]=0;pixels[(height-1)*width+x]=0}
 for(let y=0;y<height;y++)for(const x of [0,20,40,60,79])pixels[y*width+x]=0
 for(let y=4;y<16;y++)pixels[y*width+10]=0
 const frame={width,height,pixels},copy=new Uint8Array(pixels),p=cleanStrip(frame,[10,30,50,70])
 assert.ok(p.removed.horizontal>=2);assert.ok(p.removed.vertical>=5)
 assert.equal(p.pixels[6*width+20],255);assert.equal(p.pixels[6*width+10],0);assert.deepEqual(pixels,copy)
})
test('no grid removal from ordinary short handwritten strokes and no change to blank',()=>{
 const width=80,height=20,pixels=new Uint8Array(width*height).fill(255);pixels[6*width+20]=0
 assert.deepEqual(cleanStrip({width,height,pixels},[10,30,50,70]).pixels,pixels)
})
test('alphabetic sequence is passed to exact rec API, not digit-only output',async()=>{
 const frame={width:20,height:8,pixels:new Uint8Array(160).fill(255)}
 let seen
 const e={async readTiny(input){seen=input;return [{string:'ALICE',score:.9}]}}
 const r=await recognizeName(e,frame)
 assert.equal(r.text,'ALICE');assert.equal(seen.mode,'rec');assert.equal(seen.pixels,frame.pixels);assert.deepEqual(r.glyphs,[])
})
test('new reads retain previous evidence and independent readings',()=>{
 const prior={image:'old',text:'old'},next=nameReadFrom({name:'A',nameImage:'upright',nameOrientation:'upright',nameOCRImage:'clean',writtenName:'A',bubbleName:'B'},prior)
 assert.equal(next.previous,prior);assert.equal(next.image,'upright');assert.equal(next.ocrImage,'clean');assert.equal(next.bubbles,'B');assert.equal(next.writing,'A')
})

import {manualCenters,selectedName,nameTrace} from './name84.js'
const asRGBA=frame=>({width:frame.width,height:frame.height,pixels:{data:Uint8ClampedArray.from({length:frame.pixels.length*4},(_,i)=>i%4===3?255:frame.pixels[Math.floor(i/4)])}})
const boxed=()=>{
 const width=81,height=25,pixels=new Uint8Array(width*height).fill(255)
 for(let x=0;x<width;x++){pixels[x]=0;pixels[(height-1)*width+x]=0}
 for(let y=0;y<height;y++)for(const x of [0,20,40,60,80])pixels[y*width+x]=0
 for(let y=6;y<19;y++)pixels[y*width+10]=0
 return {width,height,pixels}
}
const capture=f=>({width:f.width,height:f.height,pixels:[...f.pixels]})
test('manual boxed vertical name recognizes regular grid after rotation and removes separators',()=>{
 const original=boxed(),raw=rotateFrame(original,'ccw')
 const p=selectedName(asRGBA(raw),[0,0,raw.width,raw.height],'cw')
 assert.deepEqual(p.original,original);assert.deepEqual(p.centers,[10,30,50,70])
 assert.equal(p.cleaned.pixels[10*81+20],255);assert.equal(p.cleaned.pixels[10*81+10],0)
 assert.equal(p.original.pixels[10*81+20],0)
})
test('manual crop without a repeated edge-to-edge grid does not invent slots',()=>{
 const f=boxed();for(let y=0;y<f.height;y++)f.pixels[y*f.width+40]=255
 assert.deepEqual(manualCenters(f),[])
 const blank={width:81,height:25,pixels:new Uint8Array(2025).fill(255)}
 assert.deepEqual(manualCenters(blank),[])
})
test('trace stores bit-exact submitted sequence and glyph payloads and raw unfiltered API outputs',async()=>{
 const p=selectedName(asRGBA(boxed()),[0,0,81,25],'none'),t=nameTrace(p,capture)
 const glyphFrames=[{width:2,height:2,pixels:Uint8Array.of(1,2,3,4)},{width:2,height:2,pixels:Uint8Array.of(9,8,7,6)}]
 const sequence=[{string:'N00R',score:.83,tokens:[{label:'0',score:.61}]}],outputs=[{glyph:'0',score:.95,status:'glyph'},{glyph:'R',score:.9,status:'glyph'}]
 const e={async readTiny(input){assert.deepEqual(t.sequence.input,capture(input));assert.equal(t.sequence.state,'submitted');assert.equal(input.mode,'rec');return sequence},async readTinyGlyphBatch(inputs){assert.deepEqual(t.glyphs.map(g=>g.input),inputs.map(capture));assert.ok(t.glyphs.every(g=>g.state==='submitted'));return outputs}}
 const r=await recognizeName(e,p.cleaned,p.centers,t,capture,()=>glyphFrames)
 assert.deepEqual(t.sequence.output,sequence);assert.deepEqual(t.glyphs.map(g=>g.output),outputs);assert.equal(r.glyphs[0].letter,null);assert.equal(r.glyphs[1].letter,'R')
 sequence[0].string='mutated';outputs[0].glyph='X';assert.equal(t.sequence.output[0].string,'N00R');assert.equal(t.glyphs[0].output.glyph,'0')
 assert.equal(t.sequence.state,'returned');assert.deepEqual(t.acquired,capture(p.raw))
})
test('trace distinguishes no submission, failure and empty successful output',async()=>{
 const p=selectedName(asRGBA(boxed()),[0,0,81,25],'none'),t=nameTrace(p,capture)
 assert.equal(t.sequence.state,'not submitted');assert.equal(t.sequence.input,undefined)
 const result=await recognizeName({async readTiny(){throw Error('sequence failure')},async readTinyGlyphBatch(){throw Error('glyph failure')}},p.cleaned,p.centers,t,capture,()=>[f])
 assert.equal(result.sequenceError,'sequence failure');assert.equal(t.sequence.state,'error');assert.equal(t.glyphs[0].state,'error')
 const t2=nameTrace(p,capture);await recognizeName({async readTiny(){return []}},p.cleaned,[],t2,capture)
 assert.equal(t2.sequence.state,'returned');assert.deepEqual(t2.sequence.output,[]);assert.deepEqual(t2.glyphs,[])
})
test('regional trace is preserved through normal saved name record and history',()=>{
 const t={schema:1,sequence:{state:'returned'}},prior={text:'old',image:'old'}
 const r=nameReadFrom({name:'S',nameImage:'new',nameTraces:[t]},prior)
 assert.deepEqual(r.traces,[t]);assert.equal(r.previous,prior)
})
