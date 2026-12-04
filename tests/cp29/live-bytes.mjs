// Compare every public preview asset byte-for-byte to the pinned deployment.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.argv[2];
assert(root,'Provide the pinned deployment preview directory');
const target='https://ccheng.github.io/talus-scree-mark/r123-preview/';
const release=process.env.CP29_LIVE_RELEASE;
assert.match(release??'',/^[0-9a-f]{24}$/);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const html=await readFile(join(root,'index.html'),'utf8');
assert.equal(html.match(/<meta name="scree-release" content="([^"]+)"/)?.[1],release);
const paths=(await readdir(root,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>join(e.parentPath??e.path,e.name).slice(root.length+1)).sort();
assert(paths.includes('index.html')&&paths.includes('sw.js')&&paths.includes('precache.generated.js')&&paths.includes('manifest.webmanifest'));
async function check(path){
 const relative=path.split('/').map(encodeURIComponent).join('/');
 const url=new URL(relative,target);
 url.searchParams.set('qualification-release',release);
 const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)});
 assert.equal(response.status,200,path+' HTTP status');
 const bytes=Buffer.from(await response.arrayBuffer());
 assert.equal(sha(bytes),sha(await readFile(join(root,path))),path+' public bytes differ from pinned deployment');
}
for(let i=0;i<paths.length;i+=6)await Promise.all(paths.slice(i,i+6).map(check));
console.log('CP29_LIVE_BYTES '+JSON.stringify({release,verifiedFiles:paths.length,byteIdentical:true,base:target}));
