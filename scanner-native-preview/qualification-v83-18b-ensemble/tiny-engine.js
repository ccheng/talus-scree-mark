// Independent browser implementation of Paddle OCR model inference.
// DB connected-component bounding boxes: conservative axis-aligned variant,
// not claimed bit-for-bit equivalent to upstream polygon unclip.
let ort;const asset=name=>new URL('../v73/assets/tiny-ocr/'+name,import.meta.url).href;
let rec,det,dict,meta;

const opts={executionProviders:['wasm'],graphOptimizationLevel:'all'};
const clock=()=>performance.now();
const canvas=(w,h)=>{if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
async function fetchJSON(f){const r=await fetch(asset(f),{redirect:'error',credentials:'same-origin'});if(!r.ok)throw Error('OCR asset missing');return r.json()}
// Scanner inference reads only pinned local model bytes. The ordinary app
// service worker verifies JS modules in the shell manifest before use.
const scannerDigests=Object.freeze({
 'tsilva.onnx':'6d08004733080e83d458f5a5cb61c61344d4d526ee7914b4110779b9debad5ef',
 'provenance.json':'f180b137c03d9059c98b4ca0bb6de0a3b2a34fe68d59ffd5974d1d3c8908af3f',
 'dict.json':'b9bf03b8b02c9c22f6af847769269d5c1f877cfc8914bbaecac6a44d7a6061de',
 'rec-inference.onnx':'9ef676d6ed3c88256a2d92c640c44f25b0c40947e111b14b8be8f594091563e6',
 'det-inference.onnx':'193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8',
 'ort-wasm-simd-threaded.wasm':'71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4'
});
async function cachedScannerAsset(name,release){
 if(!/^[a-f0-9]{24}$/.test(release??'')||!scannerDigests[name])throw Error('Tiny OCR release unavailable');
 const scope=new URL('../v73/',import.meta.url).href;
 const r=await caches.match(asset(name),{cacheName:'scree-mark-shell:'+scope+':'+release});
 if(!r?.ok||r.redirected)throw Error('Tiny OCR asset not cached');
 const bytes=await r.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(digest!==scannerDigests[name])throw Error('Tiny OCR asset integrity failed');
 return bytes;
}
export async function loadTiny({scanner=false,releaseId,recognitionOnly=false}={}){
 const t=clock();ort=await import(asset('ort.wasm.min.mjs'));ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=asset('');
 if(scanner){
  const read=name=>cachedScannerAsset(name,releaseId);
  const json=async name=>JSON.parse(new TextDecoder().decode(await read(name)));
  meta=await json('provenance.json');dict=await json('dict.json');
  ort.env.wasm.wasmBinary=await read('ort-wasm-simd-threaded.wasm');
  rec=await ort.InferenceSession.create(new Uint8Array(await read('rec-inference.onnx')),opts);
  if(!recognitionOnly)det=await ort.InferenceSession.create(new Uint8Array(await read('det-inference.onnx')),opts);
 }else{
  meta=await fetchJSON('provenance.json');dict=await fetchJSON('dict.json');
  rec=await ort.InferenceSession.create(asset('rec-inference.onnx'),opts);if(!recognitionOnly)det=await ort.InferenceSession.create(asset('det-inference.onnx'),opts);
 }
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
function decode(t,i,scale){
 const tokens=[],numericFrames=[];
 const [N,T,C]=t.dims;if(t.dims.length!==3||i>=N||![dict.length+1,dict.length+2].includes(C))throw Error('Unexpected CTC '+t.dims+' dict '+dict.length);
 let s='',sum=0,count=0,last=-1;
 for(let j=0;j<T;j++){
  const off=(i*T+j)*C;let best=0;for(let k=1;k<C;k++)if(t.data[off+k]>t.data[off+best])best=k;
  if(T<=256){const scores=Array.from('0123456789.',c=>t.data[off+dict.indexOf(c)+1]);numericFrames.push({step:j,x:(j+.5)*scale/T,ctcBlank:t.data[off],scores,top:best===0?'ctc-blank':/^[0-9.]$/.test(dict[best-1]??'')?dict[best-1]:'other',topScore:t.data[off+best]});}
  if(best!==0&&best!==last){const label=dict[best-1]??' ';
   if(/^[0-9.]$/.test(label)){
    const scores=Array.from('0123456789.',c=>t.data[off+dict.indexOf(c)+1]);
    tokens.push({label,score:t.data[off+best],scores,x:(j+.5)*scale/T,step:j});
   }
   s+=label;sum+=t.data[off+best];count++;}last=best;
 }
 return {string:s,score:count?sum/count:0,tokens,numericFrames:T<=256?numericFrames:null};
}
async function recognize(cs,batch=1){
 const shape=meta.models.rec.inputs[0].dims,h=Number(shape[2])||48,fixed=Number(shape[3])||0,fixedBatch=Number(shape[0])||0,results=[];
 if(fixedBatch===1)batch=1;
 for(let start=0;start<cs.length;start+=batch){
  const part=cs.slice(start,start+batch),widths=part.map(c=>Math.min(960,Math.max(8,Math.ceil(h*c.width/c.height)))),w=fixed||Math.max(48,Math.ceil(Math.max(...widths)/16)*16),n=part.length,a=new Float32Array(n*3*h*w);
  for(let i=0;i<n;i++){const c=resize(part[i],Math.min(w,widths[i]),h);try{a.set(tensor(c,false,w),i*3*h*w)}finally{c.width=c.height=1}}
  const input=new ort.Tensor('float32',a,[n,3,h,w]);let outputs;try{outputs=await rec.run({[rec.inputNames[0]]:input});const t=outputs[rec.outputNames[0]];for(let i=0;i<n;i++)results.push(decode(t,i,w/Math.min(w,widths[i])))}finally{for(const o of Object.values(outputs||{}))o.dispose();input.dispose()}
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

export async function readTiny({pixels,width,height,mode='full'}){
 if(!(pixels instanceof Uint8Array)||pixels.length!==width*height||width<8||height<8||width*height>3000000)throw Error('Invalid authoring crop');
 const c=canvas(width,height),g=c.getContext('2d'),d=g.createImageData(width,height);for(let i=0;i<pixels.length;i++){d.data[4*i]=d.data[4*i+1]=d.data[4*i+2]=pixels[i];d.data[4*i+3]=255;}g.putImageData(d,0,0);
 if(mode==='rec'){const q=trim(c),r=(await recognize([q.image],1))[0];return r.score>=.5&&r.string?[{...r,bbox:norm(q.box,c)}]:[];}
 return full(c,6);
}

// Unconditioned recognition: no expected glyph enters inference or crop selection.
// Only a single ASCII alphanumeric/decimal glyph may leave this interface.
export async function readTinyGlyphBatch(crops){
 if(!Array.isArray(crops)||!crops.length||crops.length>12)throw Error('Invalid glyph batch');
 const bounds=[],allocated=[];
 try{const images=crops.map(({pixels,width,height,sequence,preserveFrame})=>{
  if(!(pixels instanceof Uint8Array)||!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||width>(sequence===true?192:96)||height>96||pixels.length!==width*height)throw Error('Invalid glyph crop');
  const c=canvas(width,height);allocated.push(c);const g=c.getContext('2d'),d=g.createImageData(width,height);
  for(let i=0;i<pixels.length;i++){d.data[4*i]=d.data[4*i+1]=d.data[4*i+2]=pixels[i];d.data[4*i+3]=255;}
  g.putImageData(d,0,0);const cut=sequence===true&&preserveFrame===true?{image:c,box:[0,0,width,height]}:trim(c);
  if(cut.image!==c)allocated.push(cut.image);bounds.push(cut.box);return cut.image;
 });
 return (await recognize(images,Math.min(6,images.length))).map((r,i)=>{
  const t=String(r.string??'').trim(),score=Number.isFinite(r.score)&&r.score>=0&&r.score<=1?r.score:null;
  const [left,,rightEdge]=bounds[i],numericFrames=r.numericFrames?.map(v=>({...v,x:(left+(rightEdge-left)*v.x)/crops[i].width}))??null;
  if(crops[i].sequence===true){
   const [l,,right]=bounds[i];
   const tokens=/^[0-9.]{1,4}$/.test(t)&&r.tokens.length===t.length?r.tokens.map(v=>({...v,x:(l+(right-l)*v.x)/crops[i].width})):[];
   return {numericFrames,tokens,sequence:/^[0-9.]{1,4}$/.test(t)?t:null,status:!t?'empty':/^[0-9.]{1,4}$/.test(t)?'sequence':'other',score,...(crops[i].preserveFrame===true?{length:Math.min(32,[...t].length),numericOnly:/^[0-9.]+$/.test(t)}:{})};
  }
  return {numericFrames,glyph:/^[A-Za-z0-9.]$/.test(t)?t:null,status:!t?'empty':/^[A-Za-z0-9.]$/.test(t)?'glyph':'other',score};
 });}finally{for(const c of allocated)c.width=c.height=1}
}

// V72 digit specialist shares the bundled runtime. No network fallback.
export async function loadSpecialist(release){
 const runtime=await import(asset('ort.wasm.min.mjs'));
 runtime.env.wasm.numThreads=1;runtime.env.wasm.proxy=false;runtime.env.wasm.wasmPaths=asset('');
 runtime.env.wasm.wasmBinary=await cachedScannerAsset('ort-wasm-simd-threaded.wasm',release);
 const model=await runtime.InferenceSession.create(new Uint8Array(await cachedScannerAsset('tsilva.onnx',release)),opts);
 return async data=>{
  const outputs=await model.run({images:new runtime.Tensor('float32',data,[1,1,28,28])});
  const logits=outputs.logits.data;
  if(logits.length!==10||!logits.every(Number.isFinite))throw Error('Invalid digit scores');
  const max=Math.max(...logits),values=Array.from(logits,v=>Math.exp(v-max)),sum=values.reduce((x,y)=>x+y);
  return values.map(v=>v/sum);
 };
}
