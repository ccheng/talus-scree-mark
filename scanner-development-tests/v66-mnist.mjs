import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
function mnist(name,hash,header){
 const buf=readFileSync(process.argv[2]+'/t10k-'+name+'-ubyte.gz');
 assert.equal(createHash('md5').update(buf).digest('hex'),hash);
 return gunzipSync(buf).subarray(header);
}
export const images=mnist('images-idx3','9fb629c4189551a2d022fa330f9573f3',16);
export const labels=mnist('labels-idx1','ec29112dd5afa0611ce80d1b7f02629c',8);
