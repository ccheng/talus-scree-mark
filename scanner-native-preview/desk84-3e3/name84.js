// Name-only preprocessing. Never mutates acquisition pixels or answer readers.
export const turnFor=(w,h,side='left')=>h>w*1.3?(side==='right'?'ccw':'cw'):'none'
export function rotateFrame(frame,turn='none'){
 const {width:w,height:h,pixels}=frame
 if(!['cw','ccw','half','none'].includes(turn))throw Error('Unknown name orientation')
 const width=turn==='cw'||turn==='ccw'?h:w,height=turn==='cw'||turn==='ccw'?w:h,out=new Uint8Array(width*height)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [u,v]=turn==='cw'?[h-1-y,x]:turn==='ccw'?[y,w-1-x]:turn==='half'?[w-1-x,h-1-y]:[x,y]
  out[v*width+u]=pixels[y*w+x]
 }
 return {width,height,pixels:out}
}
export function cropFrame(image,[x,y,w,h]){
 if(w<1||h<1||w*h>3000000)throw Error('Invalid name crop')
 const pixels=new Uint8Array(w*h).fill(255),d=image.pixels.data
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
  if(x+u<0||x+u>=image.width||y+v<0||y+v>=image.height)continue
  const i=((y+v)*image.width+x+u)*4
  pixels[v*w+u]=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2])
 }
 return {width:w,height:h,pixels}
}
export function canvasOf(frame){
 const c=document.createElement('canvas');c.width=frame.width;c.height=frame.height
 const ctx=c.getContext('2d'),d=ctx.createImageData(c.width,c.height)
 for(let i=0;i<frame.pixels.length;i++){d.data.fill(frame.pixels[i],i*4,i*4+3);d.data[i*4+3]=255}
 ctx.putImageData(d,0,0);return c
}
// Derive each writing slot from registered physical bubble row centres, not horizontal bubble pitch.
export function nameGeometry(b){
 const a=b.rows[0],z=b.rows.at(-1),d=a[1].x-a[0].x
 const ys=b.rows.map(r=>r[0].y),first=ys[1]-ys[0],last=ys.at(-1)-ys.at(-2)
 const x=b.side==='right'?Math.max(a.at(-1).x,z.at(-1).x)+.55*d:Math.min(a[0].x,z[0].x)-2*d
 const y=Math.round(ys[0]-first/2),h=Math.round(ys.at(-1)+last/2)-y
 const rect=[Math.round(x),y,Math.round(1.45*d),h],turn=b.turn==='ccw'?'ccw':b.turn==='cw'?'cw':b.side==='right'?'ccw':'cw'
 const physical=ys.map(v=>v-y)
 const centers=turn==='cw'?physical.reverse().map(v=>h-1-v):physical
 return {rect,turn,centers}
}
export function slotBounds(centers,w){
 if(!centers?.length)return []
 return centers.map((x,i)=>[Math.max(0,Math.round(i?(centers[i-1]+x)/2:x-(centers[1]-x||w)/2)),Math.min(w,Math.round(i<centers.length-1?(x+centers[i+1])/2:x+(x-centers[i-1]||w)/2))])
}
// Only remove near-full-length printed lines at the strip edges or cell boundaries.
// Do not erase arbitrary long character strokes in the centre of a cell.
export function cleanStrip(frame,centers=[]){
 const {width:w,height:h,pixels}=frame,out=new Uint8Array(pixels),bounds=slotBounds(centers,w)
 const horizontal=[],vertical=[]
 const density=(n,vertical)=>{let k=0,len=vertical?h:w;for(let i=0;i<len;i++)if(pixels[vertical?i*w+n:n*w+i]<135)k++;return k/len}
 for(let y=0;y<h;y++)if((y<h*.24||y>=h*.76)&&density(y,false)>=.83)horizontal.push(y)
 const boundaries=[0,w-1,...bounds.flat()]
 const tolerance=Math.max(2,Math.round(h*.12))
 for(let x=0;x<w;x++)if(boundaries.some(b=>Math.abs(x-b)<=tolerance)&&density(x,true)>=.73)vertical.push(x)
 for(const y of horizontal)out.fill(255,y*w,(y+1)*w)
 for(const x of vertical)for(let y=0;y<h;y++)out[y*w+x]=255
 return {width:w,height:h,pixels:out,removed:{horizontal:horizontal.length,vertical:vertical.length}}
}
// Only infer manual slot boundaries when a repeated, frame-spanning printed grid is present.
export function manualCenters(frame){
 const {width:w,height:h,pixels}=frame,runs=[]
 for(let x=0;x<w;x++){
  let dark=0;for(let y=0;y<h;y++)if(pixels[y*w+x]<135)dark++
  if(dark/h<.73)continue
  const last=runs.at(-1);if(last&&last[1]===x-1)last[1]=x;else runs.push([x,x])
 }
 const lines=runs.filter(([l,r])=>r-l+1<=Math.max(3,h*.15)).map(([l,r])=>(l+r)/2)
 if(lines.length<3||lines[0]>h*.25||w-1-lines.at(-1)>h*.25)return []
 const gaps=lines.slice(1).map((x,i)=>x-lines[i]),pitch=gaps.reduce((a,b)=>a+b,0)/gaps.length
 if(pitch<h*.35||pitch>h*2||gaps.some(d=>Math.abs(d-pitch)>pitch*.18))return []
 return gaps.map((d,i)=>lines[i]+d/2)
}
export function selectedName(image,rect,turn){
 const raw=cropFrame(image,rect),original=rotateFrame(raw,turn),centers=manualCenters(original)
 return {raw,original,cleaned:cleanStrip(original,centers),centers,turn,geometry:centers.length?'detected regular grid':'manual crop; no reliable grid'}
}
export function regionName(image,b){
 const {rect,turn,centers}=nameGeometry(b),raw=cropFrame(image,rect),original=rotateFrame(raw,turn)
 return {raw,original,cleaned:cleanStrip(original,centers),centers,turn,geometry:'registered name rows'}
}
export function makeGlyphs(frame,centers){
 const src=canvasOf(frame)
 return slotBounds(centers,frame.width).map(([l,r])=>{
  const inset=Math.max(1,Math.round((r-l)*.04)),left=l+inset,width=Math.max(1,r-l-2*inset)
  const height=frame.height,scale=Math.min(1,96/Math.max(width,height))
  const c=document.createElement('canvas');c.width=Math.max(8,Math.round(width*scale));c.height=Math.max(8,Math.round(height*scale))
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(src,left,0,width,height,0,0,c.width,c.height)
  const d=ctx.getImageData(0,0,c.width,c.height).data
  return {width:c.width,height:c.height,pixels:Uint8Array.from({length:c.width*c.height},(_,i)=>d[i*4])}
 })
}
// Capture at the API boundary, before each call. PNG is lossless grayscale evidence.
export function frameEvidence(frame){
 return {image:canvasOf(frame).toDataURL(),width:frame.width,height:frame.height}
}
export function nameTrace(prepared,snapshot=frameEvidence){
 return {schema:1,engine:'TinyOCR cd7bd71671cdd47afe878712',turn:prepared.turn,geometry:prepared.geometry,
  acquired:snapshot(prepared.raw),upright:snapshot(prepared.original),prepared:snapshot(prepared.cleaned),
  removed:prepared.cleaned.removed,centers:[...prepared.centers],sequence:{state:'not submitted'},glyphs:[]}
}
const cloneOutput=value=>JSON.parse(JSON.stringify(value??null))
export async function recognizeName(engine,frame,centers=[],trace=null,snapshot=frameEvidence,glyphFactory=makeGlyphs){
 let text,sequenceError,glyphError
 const input={width:frame.width,height:frame.height,pixels:frame.pixels,mode:'rec'}
 if(trace)trace.sequence={state:'submitted',input:snapshot(input)}
 try{
  const raw=await engine.readTiny(input);text=raw?.[0]
  if(trace)Object.assign(trace.sequence,{state:'returned',output:cloneOutput(raw)})
 }catch(e){sequenceError=e.message;if(trace)Object.assign(trace.sequence,{state:'error',error:e.message});else throw e}
 const glyphs=[]
 try{
  const boxes=centers.length?glyphFactory(frame,centers):[]
  for(let i=0;i<boxes.length;i+=12){
   const batch=boxes.slice(i,i+12),entries=trace?batch.map((b,j)=>({slot:i+j+1,state:'submitted',input:snapshot(b)})):[]
   if(trace)trace.glyphs.push(...entries)
   try{
    const raw=await engine.readTinyGlyphBatch(batch)
    glyphs.push(...raw)
    if(trace)entries.forEach((entry,j)=>Object.assign(entry,{state:'returned',output:cloneOutput(raw[j])}))
   }catch(e){entries.forEach(entry=>Object.assign(entry,{state:'error',error:e.message}));throw e}
  }
 }catch(e){glyphError=e.message}
 if(trace)trace.glyphError=glyphError
 return {trace,sequenceError,glyphError,text:text?.string||'',score:text?.score??null,glyphs:glyphs.map(({glyph,score})=>({letter:/^[A-Za-z]$/.test(glyph||'')?glyph.toUpperCase():null,score}))}
}
export function nameReadFrom(result,prior){
 const read={text:result.name||'',fused:true,image:result.nameImage,rawImage:result.nameRawImage,writing:result.writtenName,glyphs:result.nameGlyphs,bubbles:result.bubbleName,orientation:result.nameOrientation,ocrImage:result.nameOCRImage,ocrStatus:result.nameOCRStatus,traces:result.nameTraces,fusion:result.nameFusion,bubbleImage:result.nameBubbleImage}
 if(prior)read.previous=prior
 return read
}

// Fictional visual fixture only: uses the same registered crop path as real pages.
export function fictionalNamePage(word='NOORDAVIS'){
 const pitch=36,w=word.length*pitch,h=52,c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#333';ctx.lineWidth=2
 ctx.strokeRect(1,2,w-2,h-4)
 for(let i=1;i<word.length;i++){ctx.beginPath();ctx.moveTo(i*pitch,2);ctx.lineTo(i*pitch,h-2);ctx.stroke()}
 ctx.fillStyle='#171717';ctx.textAlign='center';ctx.font='italic 28px sans-serif'
 for(let i=0;i<word.length;i++)ctx.fillText(word[i],i*pitch+pitch/2,35)
 const page=document.createElement('canvas');page.width=1150;page.height=w+40
 const pc=page.getContext('2d');pc.fillStyle='white';pc.fillRect(0,0,page.width,page.height)
 pc.save();pc.translate(30,20+w);pc.rotate(-Math.PI/2);pc.drawImage(c,0,0);pc.restore()
 const rows=Array.from({length:word.length},(_,i)=>Array.from({length:26},(_,j)=>({x:102+pitch*j,y:20+pitch*(i+.5),radius:6})))
 for(let i=0;i<rows.length;i++)for(let j=0;j<26;j++){
  const p=rows[i][j];pc.beginPath();pc.arc(p.x,p.y,p.radius,0,2*Math.PI);pc.strokeStyle='#777';pc.lineWidth=1;pc.stroke()
  if(j===word.charCodeAt(word.length-1-i)-65){pc.fillStyle='#111';pc.fill()}
 }
 return {image:{width:page.width,height:page.height,pixels:pc.getImageData(0,0,page.width,page.height)},blocks:[{kind:'name',side:'left',rows},{kind:'mc',method:'empty',rows:[[{x:500,y:10,radius:6},{x:536,y:10,radius:6}]]}]}
}
