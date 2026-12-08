import {createClassifier,locateDigits,reconstructWithConsensus,corroborate} from './semantic-lattice.js';
import {ellipseCandidates} from './pixels.js';
import {discoverCorrective} from './semantic-corrective.js';
import {corroborateStructure} from './semantic-structure.js';
import {hog324} from './hog.js';
import {infer} from '../cpas-recognition/digit-cnn.js';
const hashes={'psa-mc/glyph-bank.f32':'7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b','psa-mc/glyph-bank.json':'82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4','cpas/adapted.f32':'cd0bb644a9d9a311d927f4e454eb1b1e4302978f64c95e3c9280858081d6563a'};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function asset(path){
 const response=await fetch(new URL('../../assets/'+path,import.meta.url));
 if(!response.ok)throw Error('Bundled digit model unavailable');
 const bytes=await response.arrayBuffer();
 if(hex(await crypto.subtle.digest('SHA-256',bytes))!==hashes[path])throw Error('Digit model integrity failure');
 return bytes;
}
function floats(bytes){const v=new DataView(bytes),out=Float32Array.from({length:bytes.byteLength/4},(_,i)=>v.getFloat32(i*4,true));if(!out.every(Number.isFinite))throw Error('Invalid model');return out}
let classify;
self.onmessage=async({data:m})=>{const id=m?.id;try{
 if(m.type==='init'){classify=null;const [b,metaBytes,c]=await Promise.all(Object.keys(hashes).map(asset));const meta=JSON.parse(new TextDecoder().decode(metaBytes));if(meta.dimension!==324||meta.labels?.length!==540||meta.labels.some(x=>!/^[0-9A-E]$/.test(x)))throw Error('Invalid labels');classify=createClassifier({hog324,infer,bank:floats(b),weights:floats(c),labels:meta.labels});self.postMessage({id,type:'ready'});}
 else if(m.type==='discover'){if(!classify||!(m.pixels instanceof ArrayBuffer))throw Error('Digit worker unavailable');const raster=new Uint8Array(m.pixels);self.postMessage({id,type:'result',result:discoverCorrective(raster,m.width,m.height,classify,{locateDigits,reconstructWithConsensus,ellipseCandidates,corroborate,corroborateStructure,anchors:m.anchors,peers:m.peers})});}
 else throw Error('Unknown request');
}catch(error){self.postMessage({id,type:'error',message:String(error.message??error)});}};
