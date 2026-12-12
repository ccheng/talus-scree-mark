/* Local-only classic worker; vendored Cactus runtime is present only in the isolated preview. */
self.onmessage=async({data})=>{
 try{
  const {rgb,width,height}=data;if(!(rgb instanceof Uint8Array)||rgb.length!==width*height*3||width<8||height<8||width*height>2000000)throw Error('Invalid crop');
  const base=new URL('../../assets/mirage/',self.location.href);
  importScripts(new URL('cactus.js',base).href);
  const [wasm,weights]=await Promise.all(['cactus.wasm','mirage.cact'].map(async name=>{const r=await fetch(new URL(name,base),{credentials:'same-origin',redirect:'error'});if(!r.ok)throw Error('Local assistance assets unavailable');return new Uint8Array(await r.arrayBuffer())}));
  const M=await self.createCactus({wasmBinary:wasm});
  const p=M._malloc(weights.length);if(!p)throw Error('Local model allocation failed');
  try{M.HEAPU8.set(weights,p);if(M._cactus_load(p,BigInt(weights.length))<0)throw Error('Local model load failed')}finally{M._free(p)}
  if(!(M._cactus_models()&4))throw Error('Incorrect model');
  const cap=16*1024*1024,options=new TextEncoder().encode(JSON.stringify({sections:['text'],max_text_lines:128,text_conf:.1,max_objects:100,max_tokens:512})),a=M._malloc(rgb.length),b=M._malloc(cap),c=M._malloc(options.length+1);
  try{
   if(!a||!b||!c)throw Error('Local assistance memory unavailable');
   M.HEAPU8.set(rgb,a);M.HEAPU8.set(options,c);M.HEAPU8[c+options.length]=0;
   const t=performance.now(),n=M._cactus_describe(a,width,height,c,0,0,b,cap);
   if(n<=0)throw Error('Local text recognition failed');
   const q=JSON.parse(M.UTF8ToString(b));if(!Array.isArray(q.text))throw Error('Invalid model response');
   // Only structural labels, not free text or photographs, cross back to the editor.
   const text=q.text.slice(0,300).filter(t=>/^\s*(?:(?:NR|Response|Numeric)\s*)?[1-9][0-9]{0,2}[.)]?\s*$/i.test(t.string??'')).map(t=>({string:t.string,bbox:t.bbox}));
   self.postMessage({text,ms:performance.now()-t,heapBytes:M.HEAPU8.buffer.byteLength});
  }finally{if(a)M._free(a);if(b)M._free(b);if(c)M._free(c)}
 }catch{self.postMessage({error:'Local text assistance unavailable. Continue with the ordinary visual review.'})}
};
