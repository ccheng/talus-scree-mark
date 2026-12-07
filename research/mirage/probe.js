// Minimal independently authored ABI probe; reference: upstream cactus.h and public Mirage WASM demo.
// All inputs are generated locally. No network inference or user-supplied input.
let runtime;
const cap=16*1024*1024;
const elapsed=t=>performance.now()-t;
function cstring(M,s){const b=new TextEncoder().encode(s);const p=M._malloc(b.length+1);if(!p)throw Error('alloc options');M.HEAPU8.set(b,p);M.HEAPU8[p+b.length]=0;return p}
window.loadMirage=async()=>{
 const t=performance.now();
 const [wasm,weights]=await Promise.all(['cactus.wasm','mirage.cact'].map(async f=>{const r=await fetch('./'+f);if(!r.ok)throw Error(f+' '+r.status);return new Uint8Array(await r.arrayBuffer())}));
 const downloaded=elapsed(t),start=performance.now();
 const M=await globalThis.createCactus({wasmBinary:wasm});
 const p=M._malloc(weights.length);if(!p)throw Error('alloc weights');
 try{M.HEAPU8.set(weights,p);if(M._cactus_load(p,BigInt(weights.length))<0)throw Error(M.UTF8ToString(M._cactus_last_error()));}
 finally{M._free(p)}
 if(!(M._cactus_models()&4))throw Error('wrong model family');
 runtime=M;
 return {downloadMs:downloaded,instantiateLoadMs:elapsed(start),heapBytes:M.HEAPU8.buffer.byteLength,assetBytes:weights.length+wasm.length};
};
function fixture(){
 const c=document.createElement('canvas');c.width=1224;c.height=1584;const g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.strokeStyle='black';g.lineWidth=2;
 g.font='32px Arial';g.fillText('SYNTHETIC ASSESSMENT',75,75);
 g.font='23px Arial';g.textAlign='center';g.textBaseline='middle';
 for(let q=1;q<=14;q++){
  const x=q<=9?115:445,y=145+((q<=9?q-1:q-10)*52);
  g.fillText(String(q)+'.',x-30,y);
  for(let k=0;k<4;k++){const a=x+35+k*42;g.beginPath();g.arc(a,y,14,0,Math.PI*2);g.stroke();g.font='18px Arial';g.fillText('ABCD'[k],a,y);g.font='23px Arial';}
 }
 for(let q=1;q<=4;q++){
  const x=75+(q-1)*275,y=770;g.fillText('NR '+q,x+80,y-60);
  for(let col=0;col<4;col++){
   const a=x+col*43;g.strokeRect(a-19,y-22,38,44);
   for(let n=0;n<10;n++){const b=y+85+n*43;g.beginPath();g.arc(a,b,14,0,Math.PI*2);g.stroke();g.font='18px Arial';g.fillText(String(n),a,b);}
   if(col===1||col===2){g.beginPath();g.arc(a,y+43,6,0,Math.PI*2);g.stroke();g.fillText('.',a,y+42);}
  }g.font='23px Arial';
 }
 return c;
}
function pixels(mode){
 const c=fixture(),r={page:[0,0,1224,1584],mc:[60,100,620,520],nr:[850,680,255,575],identity:[65,105,650,175]}[mode];
 const crop=document.createElement('canvas');crop.width=r[2];crop.height=r[3];const g=crop.getContext('2d');g.drawImage(c,...r,0,0,r[2],r[3]);
 const d=g.getImageData(0,0,r[2],r[3]).data,rgb=new Uint8Array(r[2]*r[3]*3);
 for(let i=0,j=0;i<d.length;i+=4){rgb[j++]=d[i];rgb[j++]=d[i+1];rgb[j++]=d[i+2]}
 return {rgb,w:r[2],h:r[3]};
}
window.runMirage=({mode,sections=['text'],maxText=128})=>{
 const M=runtime;if(!M)throw Error('load first');
 const {rgb,w,h}=pixels(mode),p=M._malloc(rgb.length),o=M._malloc(cap);
 let s=0;
 try{
  if(!p||!o)throw Error('alloc image/output');
  s=cstring(M,JSON.stringify({sections,max_text_lines:maxText,text_conf:.1,max_objects:100,max_tokens:512}));
  M.HEAPU8.set(rgb,p);const t=performance.now();
  const n=M._cactus_describe(p,w,h,s,0,0,o,cap);
  const ms=elapsed(t);if(n<=0)throw Error(M.UTF8ToString(M._cactus_last_error())||'describe failed '+n);
  const result=JSON.parse(M.UTF8ToString(o));
  return {mode,sections,w,h,ms,heapBytes:M.HEAPU8.buffer.byteLength,result};
 }finally{if(p)M._free(p);if(s)M._free(s);if(o)M._free(o)}
};
