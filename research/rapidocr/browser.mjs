// Independent browser implementation of Paddle OCR model inference.
// DB connected-component bounding boxes: conservative axis-aligned variant,
// not claimed bit-for-bit equivalent to upstream polygon unclip.
import * as ort from './ort.wasm.min.mjs';
let rec,det,dict,meta;
ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=new URL('./',location.href).href;
const opts={executionProviders:['wasm'],graphOptimizationLevel:'all'};
const clock=()=>performance.now();
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
async function fetchJSON(f){return (await fetch(f)).json()}
window.loadOCR=async()=>{
 const t=clock();meta=await fetchJSON('provenance.json');dict=await fetchJSON('dict.json');
 rec=await ort.InferenceSession.create('rec-inference.onnx',opts);det=await ort.InferenceSession.create('det-inference.onnx',opts);
 return {ms:clock()-t,meta};
};
function tensor(c,detector=false,padW=c.width){
 const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data,area=padW*h,a=new Float32Array(3*area);
 const mean=[.485,.456,.406],std=[.229,.224,.225];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++){
  const v=d[(y*w+x)*4+2-k]/255;
  a[k*area+y*padW+x]=detector?(v-mean[k])/std[k]:(v-.5)/.5;
 }
 return a;
}
function crop(src,b){
 const c=canvas(Math.max(1,b[2]-b[0]),Math.max(1,b[3]-b[1]));c.getContext('2d').drawImage(src,b[0],b[1],c.width,c.height,0,0,c.width,c.height);return c;
}
function resize(c,w,h){const r=canvas(w,h);r.getContext('2d').drawImage(c,0,0,w,h);return r}
function trim(c){
 // Recognition-only window may contain white margin; find dark print extent.
 // Never use expected text, label or score to choose a crop.
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x=c.width,y=c.height,X=-1,Y=-1;
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){const k=(j*c.width+i)*4;if(Math.min(d[k],d[k+1],d[k+2])<120){x=Math.min(x,i);y=Math.min(y,j);X=Math.max(X,i);Y=Math.max(Y,j)}}
 if(X<x||Y<y)return {image:c,box:[0,0,c.width,c.height]};
 const b=[Math.max(0,x-2),Math.max(0,y-2),Math.min(c.width,X+3),Math.min(c.height,Y+3)];return {image:crop(c,b),box:b};
}
function decode(t,i){
 const [N,T,C]=t.dims;if(t.dims.length!==3||i>=N||![dict.length+1,dict.length+2].includes(C))throw Error('Unexpected CTC '+t.dims+' dict '+dict.length);
 let s='',sum=0,count=0,last=-1;
 for(let j=0;j<T;j++){
  const off=(i*T+j)*C;let best=0;for(let k=1;k<C;k++)if(t.data[off+k]>t.data[off+best])best=k;
  if(best!==0&&best!==last){s+=dict[best-1]??' ';sum+=t.data[off+best];count++;}last=best;
 }
 return {string:s,score:count?sum/count:0};
}
async function recognize(cs,batch=1){
 const shape=meta.models.rec.inputs[0].dims,h=Number(shape[2])||48,fixed=Number(shape[3])||0,fixedBatch=Number(shape[0])||0,results=[];
 if(fixedBatch===1)batch=1;
 for(let start=0;start<cs.length;start+=batch){
  const part=cs.slice(start,start+batch),widths=part.map(c=>Math.min(960,Math.max(8,Math.ceil(h*c.width/c.height)))),w=fixed||Math.max(48,Math.ceil(Math.max(...widths)/16)*16),n=part.length,a=new Float32Array(n*3*h*w);
  for(let i=0;i<n;i++)a.set(tensor(resize(part[i],Math.min(w,widths[i]),h),false,w),i*3*h*w);
  const input=new ort.Tensor('float32',a,[n,3,h,w]),outputs=await rec.run({[rec.inputNames[0]]:input}),t=outputs[rec.outputNames[0]];
  for(let i=0;i<n;i++)results.push(decode(t,i));for(const o of Object.values(outputs))o.dispose();input.dispose();
 }
 return results;
}
function components(t,src){
 const H=t.dims.at(-2),W=t.dims.at(-1),a=t.data,seen=new Uint8Array(W*H),q=new Int32Array(W*H),boxes=[];
 for(let i=0;i<seen.length;i++){
  if(seen[i]||a[i]<.3)continue;seen[i]=1;let head=0,tail=1;q[0]=i;let x=W,y=H,X=0,Y=0,sum=0;
  while(head<tail){const j=q[head++],u=j%W,v=(j/W)|0;x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v);sum+=a[j];
   for(const z of [u>0?j-1:-1,u+1<W?j+1:-1,v>0?j-W:-1,v+1<H?j+W:-1])if(z>=0&&!seen[z]&&a[z]>=.3){seen[z]=1;q[tail++]=z}}
  const bw=X-x+1,bh=Y-y+1;if(bw<3||bh<3||tail<5||sum/tail<.5)continue;
  const pad=Math.max(2,Math.min(bw,bh)*.5),b=[Math.max(0,Math.floor((x-pad)*src.width/W)),Math.max(0,Math.floor((y-pad)*src.height/H)),Math.min(src.width,Math.ceil((X+1+pad)*src.width/W)),Math.min(src.height,Math.ceil((Y+1+pad)*src.height/H))];
  if(b[2]-b[0]>3&&b[3]-b[1]>3)boxes.push(b);
 }
 return boxes.sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,300);
}
function norm(b,c){return b.map((v,i)=>Math.round(1000*v/(i%2?c.height:c.width)))}
async function full(c,batch){
 const factor=Math.min(1,1280/Math.max(c.width,c.height)),w=Math.max(32,Math.round(c.width*factor/32)*32),h=Math.max(32,Math.round(c.height*factor/32)*32);
 const input=new ort.Tensor('float32',tensor(resize(c,w,h),true),[1,3,h,w]),outputs=await det.run({[det.inputNames[0]]:input}),t=outputs[det.outputNames[0]],boxes=components(t,c);for(const o of Object.values(outputs))o.dispose();input.dispose();
 const rr=await recognize(boxes.map(b=>crop(c,b)),batch);
 return rr.map((r,i)=>({...r,bbox:norm(boxes[i],c)})).filter(r=>r.string&&r.score>=.5);
}
async function image(f){const im=await createImageBitmap(await(await fetch(f)).blob()),c=canvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);im.close();return c}
window.prepareOCR=async files=>{window.ocrImages=await Promise.all(files.map(image))};
window.inferOCR=async(mode,batch)=>{
 const cs=window.ocrImages,t=clock();let rows;
 if(mode==='full')rows=await Promise.all([]),rows=[await full(cs[0],batch)];
 else {const crops=cs.map(trim),r=await recognize(crops.map(c=>c.image),batch);rows=r.map((v,i)=>v.score>=.5&&v.string?[{...v,bbox:norm(crops[i].box,cs[i])}]:[])}
 window.ocrImages=null;return {ms:clock()-t,rows,heapBytes:performance.memory?.usedJSHeapSize??null};
};
