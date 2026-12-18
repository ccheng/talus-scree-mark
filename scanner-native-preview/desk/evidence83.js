// Preserve physical slots while aligning sequence OCR to a possibly incomplete name.
export function reconcileName(bubbles,writing,confidence=[],ocrConfidence=[]){
 const clean=s=>s.toUpperCase().replace(/[^A-Z ?'-]/g,'?').trim()
 const a=clean(bubbles),b=clean(writing),n=a.length,m=b.length
 if(!n||!m)return a||b
 const cost=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>i+j))
 const penalty=(i,j)=>a[i]===b[j]?0:a[i]==='?'||b[j]==='?'?.25:1
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)
  cost[i][j]=Math.min(cost[i-1][j]+1,cost[i][j-1]+1,cost[i-1][j-1]+penalty(i-1,j-1))
 let out='',i=n,j=m
 while(i||j){
  if(i&&j&&cost[i][j]===cost[i-1][j-1]+penalty(i-1,j-1)){
   const x=a[--i],y=b[--j]
   const preferOCR=x==='?'||x===' '||confidence[i]==='weak'||(Number.isFinite(confidence[i])&&ocrConfidence[j]>confidence[i])
   out=(y==='?'||y===' '?x:preferOCR?y:x)+out
  }else if(i&&cost[i][j]===cost[i-1][j]+1)out=a[--i]+out
  else out=b[--j]+out
 }
 return out.trim()
}
export function patch(g,x,y,w,h){
 const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h)
 const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height)
 for(let i=0;i<c.width*c.height;i++){
  const X=Math.round(x)+i%c.width,Y=Math.round(y)+Math.floor(i/c.width)
  const v=X<0||X>=g.width?255:g.values[Y*g.width+X]??255
  im.data.fill(v,i*4,i*4+3);im.data[4*i+3]=255
 }
 ctx.putImageData(im,0,0);return c.toDataURL()
}
export function evidence(g,row,nr){
 const step=row.step||Math.abs(row[1].x-row[0].x)
 const xs=row.map(p=>p.x),ys=row.map(p=>p.y)
 const x=Math.min(...xs),y=Math.min(...ys)
 const grid=patch(g,x-.6*step,y-.6*step,Math.max(...xs)-x+1.2*step,Math.max(...ys)-y+1.2*step)
 return nr?{bubbleImage:grid,image:patch(g,x-.65*step,y-2.65*step,4.3*step,2.12*step)}:{image:grid}
}
export function collect(g,l,reading){
 if(typeof document==='undefined')return
 for(const k of ['mc','nr'])l[k].forEach((row,i)=>{
  const result=reading[k][i]
  if(k!=='nr'&&!result.reason)return
  const proof=result.evidence=evidence(g,row,k==='nr')
  if(!result.reason)return
  const step=row.step||Math.abs(row[1].x-row[0].x)
  const x=Math.round(Math.min(...row.map(p=>p.x))-.6*step),y=Math.round(Math.min(...row.map(p=>p.y))-.6*step)
  const cv=document.createElement('canvas')
  cv.width=Math.round(Math.max(...row.map(p=>p.x))-x+.6*step)
  cv.height=Math.round(Math.max(...row.map(p=>p.y))-y+.6*step)
  const ctx=cv.getContext('2d'),im=ctx.createImageData(cv.width,cv.height)
  for(let i=0;i<cv.width*cv.height;i++){
   const X=x+i%cv.width,Y=y+Math.floor(i/cv.width)
   im.data.fill(X<0||X>=g.width?255:g.values[Y*g.width+X]??255,4*i,4*i+3);im.data[4*i+3]=255
  }
  ctx.putImageData(im,0,0);ctx.strokeStyle='#00a99a';ctx.lineWidth=1.4
  for(const p of row){ctx.beginPath();ctx.arc(Math.round(p.x)-x,Math.round(p.y)-y,p.radius*((k==='nr'||result.printed) ? .76 : .62),0,2*Math.PI);ctx.stroke()}
  proof.sampleProof=cv.toDataURL()
 })
}
export function unused(rows,id){
 return rows.length>0&&rows.every(r=>r.grade?.status==='provisional'&&r.grade.items.find(c=>c.id===id)?.blankWR===true)
}

// Read the same rotated crop twice with TinyOCR. The sequence can bridge
// adjacent boxes. Single-glyph results retain a score and a physical position.
export async function nameGlyphs(engine,canvas,count){
 const results=[],boxes=[],pitch=canvas.width/count
 for(let i=0;i<count;i++){
  const scale=Math.min(1,96/Math.max(pitch,canvas.height))
  const width=Math.max(8,Math.round(.88*pitch*scale)),height=Math.max(8,Math.round(.88*canvas.height*scale))
  const tile=document.createElement('canvas');tile.width=width;tile.height=height
  const ctx=tile.getContext('2d')
  ctx.drawImage(canvas,(i+.06)*pitch,.06*canvas.height,.88*pitch,.88*canvas.height,0,0,width,height)
  const data=ctx.getImageData(0,0,width,height).data
  boxes.push({width,height,pixels:Uint8Array.from({length:width*height},(_,k)=>data[4*k])})
 }
 for(let i=0;i<boxes.length;i+=12)results.push(...await engine.readTinyGlyphBatch(boxes.slice(i,i+12)))
 return results.map(({glyph,score})=>({letter:/^[A-Za-z]$/.test(glyph||'')?glyph.toUpperCase():null,score}))
}
export function mergeBoxes(raw,strengths,writing,glyphs){
 const start=raw.length-raw.trimStart().length
 const slots=[...raw].map((x,i)=>{
  const g=glyphs[i]
  if(!g?.letter||g.score<.5)return x
  if(x==='?'||strengths[i]==='weak'||(x===' '&&writing.toUpperCase().includes(g.letter)))return g.letter
  return x
 })
 const value=slots.join('').trim()
 return reconcileName(value,writing,strengths.slice(start))
}
