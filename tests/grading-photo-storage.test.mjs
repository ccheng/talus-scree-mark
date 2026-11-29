import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeStoredPhoto,decodeStoredPhoto} from '../app/src/grading-store.js';
test('photo storage representation preserves exact bytes and reads legacy Blob/null records',async()=>{
 const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,2,255,1]);
 const legacy={id:'capture',photo:new Blob([bytes],{type:'image/png'})};
 const encoded=await encodeStoredPhoto(legacy);
 assert.equal(encoded.photo.encoding,'arraybuffer-v1');
 assert.equal(encoded.photo.type,'image/png');
 assert.deepEqual(new Uint8Array(encoded.photo.bytes),bytes);
 const restored=decodeStoredPhoto(structuredClone(encoded));
 assert.equal(restored.photo.type,'image/png');
 assert.deepEqual(new Uint8Array(await restored.photo.arrayBuffer()),bytes);
 assert.equal(decodeStoredPhoto(legacy),legacy);
 const deleted={id:'deleted',photo:null};
 assert.equal(await encodeStoredPhoto(deleted),deleted);
 assert.equal(decodeStoredPhoto(deleted),deleted);
 assert.throws(()=>decodeStoredPhoto({photo:{encoding:'arraybuffer-v1',type:'image/png',bytes:[]}}));
});
