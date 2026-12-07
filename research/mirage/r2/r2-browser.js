let M;const cap=16*1024*1024;
function cstring(s){const b=new TextEncoder().encode(s),p=M._malloc(b.length+1);if(!p)throw Error('options allocation');M.HEAPU8.set(b,p);M.HEAPU8[p+b.length]=0;return p}
window.loadMirage=async()=>{
 const t=performance.now();const [wasm,weights]=await Promise.all(['cactus.wasm','mirage.cact'].map(async f=>{const r=await fetch(f);if(!r.ok)throw Error(f+' '+r.status);return new Uint8Array(await r.arrayBuffer())}));
 M=await createCactus({wasmBinary:wasm});const p=M._malloc(weights.length);if(!p)throw Error('weights allocation');
 try{M.HEAPU8.set(weights,p);if(M._cactus_load(p,BigInt(weights.length))<0)throw Error(M.UTF8ToString(M._cactus_last_error()))}finally{M._free(p)}
 if(!(M._cactus_models()&4))throw Error('wrong model');
 return {ms:performance.now()-t,heapBytes:M.HEAPU8.buffer.byteLength};
};
window.prepareImage=async file=>{const r=await fetch(file);if(!r.ok)throw Error(file+' '+r.status);const im=await createImageBitmap(await r.blob());const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);im.close();const a=g.getImageData(0,0,c.width,c.height).data,rgb=new Uint8Array(c.width*c.height*3);for(let i=0,j=0;i<a.length;i+=4){rgb[j++]=a[i];rgb[j++]=a[i+1];rgb[j++]=a[i+2]}window.input={rgb,w:c.width,h:c.height};};
window.infer=()=>{
 const {rgb,w,h}=window.input;const p=M._malloc(rgb.length),o=M._malloc(cap);let s=0;
 try{if(!p||!o)throw Error('allocation');s=cstring(JSON.stringify({sections:['text'],max_text_lines:128,text_conf:.1,max_tokens:512}));M.HEAPU8.set(rgb,p);
 const t=performance.now(),n=M._cactus_describe(p,w,h,s,0,0,o,cap),ms=performance.now()-t;
 if(n<=0)throw Error(M.UTF8ToString(M._cactus_last_error())||'inference '+n);
 const result=JSON.parse(M.UTF8ToString(o));if(!Array.isArray(result.text))throw Error('invalid output');
 return {w,h,ms,heapBytes:M.HEAPU8.buffer.byteLength,text:result.text};
 }finally{if(p)M._free(p);if(o)M._free(o);if(s)M._free(s);window.input=null}
};
