import {createServer} from 'node:http';import {readFile,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import assert from 'node:assert/strict';
const pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH),name=process.argv[2],root=resolve('mirage-r1-runtime');
const shard=Number(process.argv[3]??0),parts=Number(process.argv[4]??1);
const pages=JSON.parse(await readFile(root+'/r2-inputs.json','utf8')).filter((_,i)=>i%parts===shard);
const allowed=new Set(['r2.html','r2-browser.js','cactus.js','cactus.wasm','mirage.cact',...pages.flatMap(p=>p.arms.map(a=>a.file))]);
const server=createServer(async(req,res)=>{try{const f=req.url.slice(1)||'r2.html';if(!allowed.has(f)){res.writeHead(404);return res.end()}
res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':f.endsWith('.html')?'text/html':f.endsWith('.jpg')?'image/jpeg':'application/octet-stream');res.end(await readFile(resolve(root,f)))}catch(e){res.writeHead(500);res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;const report={browser:name,shard,parts,rows:[],externalRequests:[],provenance:JSON.parse(await readFile(root+'/provenance.json','utf8'))},dest='mirage-r2-'+name+'-'+shard+'.json';
try{browser=await pw[name].launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});await context.route('**/*',r=>{const url=r.request().url();if(url.startsWith(origin+'/'))return r.continue();report.externalRequests.push(url);return r.abort()});
const p=await context.newPage();await p.goto(origin);await p.waitForFunction(()=>typeof window.loadMirage==='function');report.load=await p.evaluate(()=>window.loadMirage());
for(const page of pages){const row={family:page.family,partition:page.partition,matrix:page.matrix,arms:[]};report.rows.push(row);
for(const a of page.arms){await context.setOffline(false);await p.evaluate(f=>window.prepareImage(f),a.file);await context.setOffline(true);const v=await p.evaluate(()=>window.infer());row.arms.push({...a,...v});}
await writeFile(dest,JSON.stringify(report));console.log('MIRAGE_R2_PAGE '+JSON.stringify({family:row.family,arms:row.arms.length,ms:Math.round(row.arms.reduce((s,a)=>s+a.ms,0)),heapBytes:Math.max(...row.arms.map(a=>a.heapBytes))}));}
assert.equal(report.externalRequests.length,0);report.completed=true;
}catch(e){report.error=String(e);throw e}finally{await writeFile(dest,JSON.stringify(report));await browser?.close();server.close()}
