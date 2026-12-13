// All assets are same-origin, verified before use. Inject loader only for offline test harness.
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
export async function browserAsset(path){const url=new URL('../../assets/'+path,import.meta.url);const response=await fetch(url,{credentials:'same-origin'});if(!response.ok)throw Error('CP29 asset unavailable: '+path);return new Uint8Array(await response.arrayBuffer());}
export async function verifiedAsset(load,path,sha,gitBlob=false){
 const bytes=await load(path);if(!(bytes instanceof Uint8Array))throw Error('Invalid asset bytes');
 let data=bytes;if(gitBlob){const prefix=new TextEncoder().encode('blob '+bytes.length+'\0');data=new Uint8Array(prefix.length+bytes.length);data.set(prefix);data.set(bytes,prefix.length);}
 if(hex(await crypto.subtle.digest(gitBlob?'SHA-1':'SHA-256',data))!==sha)throw Error('CP29 asset integrity: '+path);return bytes;
}
export const json=bytes=>JSON.parse(new TextDecoder().decode(bytes));
export function floats(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return Float32Array.from({length:bytes.length/4},(_,i)=>v.getFloat32(i*4,true));}

export async function loadVerifiedHandwriting(load=browserAsset){
 let weights,gate;
 try{weights=floats(await verifiedAsset(load,'cpas/adapted.f32','cd0bb644a9d9a311d927f4e454eb1b1e4302978f64c95e3c9280858081d6563a'));if(weights.length!==9098||!weights.every(Number.isFinite))throw Error('weights');}catch{const e=Error('Handwriting weights unavailable or invalid');e.modelStage='weights';throw e;}
 try{gate=json(await verifiedAsset(load,'cpas/handwriting-gate.json','ebd8d52b1db02c384ec467efa8f938c7edf4b5c3c6ceea0b19550f80cf291395'));if(!gate||typeof gate!=='object')throw Error('gate');}catch{const e=Error('Handwriting gate unavailable or invalid');e.modelStage='gate';throw e;}
 return {gate,weights};
}
