import {createCamera} from '../../v73/src/camera.js'
import {importWorkingImage} from '../../v73/src/image.js'
import {fitProjective,cross} from '../../v73/src/projective.js'
import {openPdf} from '../../v73/src/pdf-input.js'

const magic='ScreePhoto82\n',maxBytes=150*1024*1024
const rect=(w,h)=>[{x:0,y:0},{x:w-1,y:0},{x:w-1,y:h-1},{x:0,y:h-1}]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function canvas(image){
 const c=document.createElement('canvas')
 c.width=image.width;c.height=image.height
 c.getContext('2d').putImageData(image.pixels,0,0)
 return c
}
function rotate(image){
 const c=document.createElement('canvas')
 c.width=image.height;c.height=image.width
 const ctx=c.getContext('2d')
 ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(canvas(image),0,0)
 return {...image,width:c.width,height:c.height,pixels:ctx.getImageData(0,0,c.width,c.height)}
}
export function transform(image,points,w,h){
 if(points.length!==4||!Number.isInteger(w)||!Number.isInteger(h)||Math.max(w,h)!==1980||Math.min(w,h)<600)throw Error('Check the paper dimensions.')
 const area=image.width*image.height
 for(let i=0;i<4;i++){
  const p=points[i],q=points[(i+1)%4]
  if(!(p.x>=0&&p.x<image.width&&p.y>=0&&p.y<image.height)||distance(p,q)<240||
    !(cross(p,q,points[(i+2)%4])>.095*area))throw Error('Include the whole sheet. Keep each corner on its matching edge and move closer if needed.')
 }
 const matrix=fitProjective(rect(w,h),points)
 if(!matrix)throw Error('Cannot correct this angle. Retake from directly above.')
 return matrix
}
// Fit each paper boundary from perpendicular intensity crossings. Retain the
// rough proposal if the background lacks a continuous edge on any side.
function edgeFit(points,w,h,d){
 const lines=[]
 for(let i=0;i<4;i++){
  const p=points[i],q=points[(i+1)%4],len=distance(p,q)
  const a=(p.y-q.y)/len,b=(q.x-p.x)/len,values=[]
  for(let j=1;j<60;j++){
   const x=p.x+(q.x-p.x)*j/60,y=p.y+(q.y-p.y)*j/60
   let prev
   for(let t=-10;t<=10;t++){
    const u=Math.round(x+t*a),v=Math.round(y+t*b)
    if(u<0||v<0||u>=w||v>=h)continue
    const gray=d[4*(v*w+u)+1]
    if(prev&&prev.gray<155&&gray>=155&&gray-prev.gray>40){
     const f=(155-prev.gray)/(gray-prev.gray)
     values.push([j/60,a*(prev.u+(u-prev.u)*f)+b*(prev.v+(v-prev.v)*f)])
     break
    }
    prev={gray,u,v}
   }
  }
  if(values.length<40)return points
  const mean=k=>values.reduce((s,v)=>s+v[k],0)/values.length
  const m=mean(0),n=mean(1)
  const slope=values.reduce((s,[x,y])=>s+(x-m)*(y-n),0)/values.reduce((s,[x])=>s+(x-m)**2,0)
  if(values.filter(([x,y])=>Math.abs(y-n-slope*(x-m))>1.5).length>5)return points
  const A=a-b*slope/len,B=b+a*slope/len
  lines.push([A,B,n-slope*m+(A-a)*p.x+(B-b)*p.y])
 }
 return lines.map(([a,b,c],i)=>{
  const [u,v,z]=lines[(i+3)%4],det=a*v-b*u
  return {x:(v*c-b*z)/det,y:(a*z-u*c)/det}
 })
}
// Proposal only. The operator sees and approves every quadrilateral.
export function propose(image){
 const {width:w,height:h,pixels:{data:d}}=image,full=rect(w,h)
 const best=[Infinity,Infinity,Infinity,Infinity],points=[]
 let bright=0,total=0
 for(let y=2;y<h-2;y+=5)for(let x=2;x<w-2;x+=5){
  total++
  const i=4*(y*w+x)
  if((d[i]+2*d[i+1]+d[i+2])<700)continue
  bright++
  const scores=[x+y,y-x,-x-y,x-y]
  for(let j=0;j<4;j++)if(scores[j]<best[j]){best[j]=scores[j];points[j]={x,y}}
 }
 if(bright>.92*total||bright<.2*total)return full
 try{const refined=edgeFit(points,w,h,d);transform(image,refined,1530,1980);return refined}catch{return full}
}
export function normalize(image,meta){
 const {width:w,height:h,points}=meta, [a,b,c,d,e,f,g,k,l]=transform(image,points,w,h)
 const pixels=new ImageData(w,h),out=pixels.data,src=image.pixels.data,W=image.width
 let dark=0,edges=0,ink=0
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const z=g*x+k*y+l
  const u=Math.min(W-1,Math.max(0,(a*x+b*y+c)/z)),v=Math.min(image.height-1,Math.max(0,(d*x+e*y+f)/z))
  const X=Math.min(W-2,u|0),Y=Math.min(image.height-2,v|0),tx=u-X,ty=v-Y
  const j=4*(Y*W+X),r=j+4*W
  for(let t=0;t<3;t++)out[i+t]=(1-ty)*((1-tx)*src[j+t]+tx*src[j+4+t])+ty*((1-tx)*src[r+t]+tx*src[r+4+t])
  out[i+3]=255
  const value=out[i+1]
  if(value<90)dark++
  if(value<170)ink++
  if(x&&Math.abs(value-out[i-3])>42)edges++
 }
 const warnings=[]
 if(ink<w*h*.001||edges<w*h*.0004)warnings.push('Few sharp marks detected. Check focus and glare.')
 if(dark>w*h*.23)warnings.push('Large dark areas. Check shadows and page edges.')
 if(Math.min(...points.map((p,i)=>distance(p,points[(i+1)%4])))<850)warnings.push('Low detail. Move closer for more reliable recognition.')
 return {width:w,height:h,pixels,pdfCorners:rect(w,h),warnings,source:'photo',pdfPage:{width:w/2.5,height:h/2.5,units:'pt',origin:'top-left',orientation:w>h?'landscape':'portrait'}}
}
// Backups carry the oriented working frame and its approved mapping, never a PDF re-encoding.
export async function openSource(file,signal){
 signal.throwIfAborted()
 if(await file.slice(0,magic.length).text()!==magic)return openPdf(file,signal)
 if(file.size>maxBytes)throw Error('Split this photo stack into smaller groups.')
 const header=await file.slice(magic.length,magic.length+131072).text()
 const end=header.indexOf('\n')
 if(end<0)throw Error('Missing photo metadata.')
 const pages=JSON.parse(header.slice(0,end))
 if(!Array.isArray(pages)||!pages.length||pages.length>100)throw Error('Invalid photo count.')
 let at=magic.length+end+1
 for(const p of pages){
  if(!Number.isSafeInteger(p.size)||p.size<=0)throw Error('Invalid frame size.')
  p.start=at;at+=p.size
 }
 if(at!==file.size)throw Error('Incomplete photo stack.')
 return {count:pages.length,close:async()=>{},async render(n){
  const p=pages[n-1]
  if(!p)throw Error('Missing photo.')
  const frame=await importWorkingImage(file.slice(p.start,p.start+p.size,'image/png'),signal)
  return normalize(frame,p)
 }}
}

export function acquire(title,sizes=[]){
 const box=document.createElement('dialog'),ctl=new AbortController()
 box.className='photo82'
 box.innerHTML=`<h2></h2><p role="status"></p>
 <div class="row"><button id="open82">Open camera</button><label>Choose JPEG, PNG or photographic PDF<input id="pick82" type="file" accept="image/jpeg,image/png,application/pdf" multiple></label></div>
 <video muted playsinline hidden></video><button id="snap82" hidden>Take photo</button>
 <div id="edit82" hidden><p>Rotate upright. Drag each circle to its paper corner. Check all four edges.</p>
 <div class="row"><button id="rotate82">Rotate 90°</button><button id="full82">Full frame</button><button id="auto82">Find edges</button>
 <label>Paper <select id="size82"><option value="letter">Letter</option><option value="a4">A4</option><option value="frame">Frame ratio</option><option value="profile">Saved profile</option></select></label></div></div>
 <canvas hidden></canvas><p id="quality82"></p>
 <div class="row"><button id="retry82" hidden>Discard frame</button><button id="back82" hidden>Adjust corners</button><button class="primary" id="preview82" hidden>Preview correction</button><button class="primary" id="keep82" hidden>Keep page</button></div>
 <div id="list82"></div><div class="row"><button id="undo82" disabled>Remove last</button><button id="stop82">Cancel</button><button id="done82" class="primary" disabled>Use pages</button></div>`
 document.body.append(box)
 const q=s=>box.querySelector(s),video=q('video'),cv=q('canvas'),ctx=cv.getContext('2d'),size=q('select')
 q('h2').textContent=title
 const pages=[],queue=[]
 let frame,points,meta,drag=-1,locked=false,pdf,next=1
 const message=t=>q('[role=status]').textContent=t
 const camera=createCamera(video,({status,message:t})=>{
  video.hidden=status==='closed';q('#snap82').hidden=status!=='ready'
  if(t)message(t)
  controls()
 })
 function controls(){
  const active=camera.state!=='closed',edit=!!frame&&!meta
  q('#open82').disabled=q('#pick82').disabled=!!frame||active||locked
  q('#edit82').hidden=q('#preview82').hidden=!edit
  q('#keep82').hidden=q('#back82').hidden=!meta
  q('#retry82').hidden=!frame&&!active
  q('#done82').disabled=q('#undo82').disabled=!pages.length||!!frame||active||locked
  cv.hidden=!frame
  q('#list82').textContent=pages.length+' pages kept. Add pages in reading order.'
  for(const id of ['#keep82','#back82','#retry82','#preview82'])q(id).disabled=locked
 }
 function draw(){
  cv.width=frame.width;cv.height=frame.height
  ctx.putImageData(frame.pixels,0,0)
  const r=cv.width*.023
  ctx.strokeStyle='#006d69';ctx.lineWidth=r*.22;ctx.beginPath()
  points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke()
  for(const {x,y} of points){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#ffffffab';ctx.fill();ctx.stroke()}
 }
 function reset(im){
  // Composite transparent PNGs over paper white once, before detection and storage.
  const rgba=im.pixels.data
  for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]!==255){
   const alpha=rgba[i+3]/255
   for(let j=0;j<3;j++)rgba[i+j]=255-(255-rgba[i+j])*alpha
   rgba[i+3]=255
  }
  frame=im;meta=null;points=propose(im)
  const s=sizes[pages.length%sizes.length]
  size.querySelector('[value=profile]').disabled=!s
  size.value=s?'profile':im.source==='camera'||points[0].x>0||Math.abs(Math.min(im.width,im.height)/Math.max(im.width,im.height)-.773)<.01?'letter':'frame'
  q('#quality82').textContent=''
  message('Page '+(pages.length+1)+' · Select the physical paper size for angled photos.')
  draw();controls()
 }
 function position(e){
  const r=cv.getBoundingClientRect()
  return {x:Math.max(0,Math.min(cv.width-1,Math.round((e.clientX-r.left)*cv.width/r.width))),y:Math.max(0,Math.min(cv.height-1,Math.round((e.clientY-r.top)*cv.height/r.height)))}
 }
 cv.onpointerdown=e=>{
  if(meta||!frame||locked)return
  const p=position(e),dist=points.map(v=>distance(v,p))
  drag=dist.indexOf(Math.min(...dist));cv.setPointerCapture(e.pointerId)
 }
 cv.onpointermove=e=>{if(drag>=0&&cv.hasPointerCapture(e.pointerId)){points[drag]=position(e);draw()}}
 cv.onlostpointercapture=()=>drag=-1
 q('#rotate82').onclick=()=>reset(rotate(frame))
 q('#full82').onclick=()=>{points=rect(frame.width,frame.height);draw()}
 q('#auto82').onclick=()=>{points=propose(frame);draw()}
 q('#preview82').onclick=()=>{
  try{
   const w=frame.width,h=frame.height
   let ratio=size.value==='letter'?8.5/11:size.value==='a4'?210/297:Math.min(w,h)/Math.max(w,h)
   const landscape=distance(points[0],points[1])+distance(points[2],points[3])>distance(points[1],points[2])+distance(points[3],points[0])
   let dims=landscape?[1980,Math.round(1980*ratio)]:[Math.round(1980*ratio),1980]
   if(size.value==='profile')dims=sizes[pages.length%sizes.length].split('x').map(Number)
   const info={points,width:dims[0],height:dims[1],source:frame.source||'photographic PDF'}
   const result=normalize(frame,info)
   meta={...info,warnings:result.warnings}
   cv.width=result.width;cv.height=result.height;ctx.putImageData(result.pixels,0,0)
   q('#quality82').textContent=result.warnings.join(' ')
   message('Check focus, glare, orientation and all margins before keeping this page.')
   controls()
  }catch(e){message(e.message)}
 }
 q('#back82').onclick=()=>{meta=null;draw();controls()}
 async function advance(){
  frame=meta=null;locked=true;controls()
  try{
   if(pdf&&next>pdf.count){await pdf.close();pdf=null}
   if(!pdf&&queue.length){
    const f=queue.shift()
    if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){pdf=await openPdf(f,ctl.signal);next=1}
    else reset(await importWorkingImage(f,ctl.signal))
   }
   if(pdf)reset(await pdf.render(next++))
   if(!frame)message('Add another page or use the pages below.')
  }catch(e){message(e.message);queue.length=0;await pdf?.close();pdf=null}
  finally{locked=false;controls()}
 }
 q('#pick82').onchange=e=>{queue.push(...e.target.files);e.target.value='';advance()}
 q('#open82').onclick=()=>camera.open()
 q('#snap82').onclick=()=>{try{const im=camera.capture();if(im)reset(im)}catch(e){message(e.message)}}
 q('#retry82').onclick=()=>{camera.close();advance()}
 q('#undo82').onclick=()=>{pages.pop();controls()}
 q('#keep82').onclick=async()=>{
  if(locked)return
  locked=true;controls()
  try{
   const blob=await new Promise(resolve=>canvas(frame).toBlob(resolve,'image/png'))
   ctl.signal.throwIfAborted()
   if(!blob||blob.size>20*1024*1024||pages.length>=100||pages.reduce((s,p)=>s+p.blob.size,blob.size)>maxBytes-131072)throw Error('Stack too large. Discard this frame and save a smaller group.')
   pages.push({blob,info:{...meta,size:blob.size}})
   await advance()
  }catch(e){message(e.message);locked=false;controls()}
 }
 return new Promise(resolve=>{
  const stop=()=>camera.close('Camera stopped. Reopen when ready.')
  const visibility=()=>{if(document.hidden&&camera.state!=='closed')stop()}
  document.addEventListener('visibilitychange',visibility,{signal:ctl.signal})
  window.addEventListener('pagehide',stop,{signal:ctl.signal})
  function finish(file){
   ctl.abort();camera.close();box.remove();resolve(file)
  }
  box.oncancel=e=>{e.preventDefault();finish()}
  q('#stop82').onclick=()=>finish()
  q('#done82').onclick=()=>finish(new File([magic,JSON.stringify(pages.map(p=>p.info))+'\n',...pages.map(p=>p.blob)],'photos.scree82',{type:'application/x-scree-photo'}))
  message('Use a dark surface, even light and a clear border around the sheet. Photos stay on this device.')
  controls();box.showModal()
 })
}
