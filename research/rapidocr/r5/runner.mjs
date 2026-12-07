import {createServer} from 'node:http';import {readFile,writeFile,stat} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH),name=process.argv[2],variant=process.argv[3],root=resolve('mirage-r1-runtime'),shard=Number(process.argv[4]??0),parts=Number(process.argv[5]??1);
const pages=JSON.parse(await readFile(root+'/r2-inputs.json','utf8')).filter((_,i)=>i%parts===shard);
const mime={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname),f=p===root?root+'/ocr.html':p;assert(f.startsWith(root+'/'));res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(await readFile(f))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;const report={browser:name,variant,shard,rows:[],externalRequests:[]},dest='ocr-'+variant+'-'+name+'-'+shard+'.json';
try{
 browser=await pw[name].launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});await context.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();report.externalRequests.push(r.request().url());return r.abort()});
 const p=await context.newPage();p.on('pageerror',e=>console.log('OCR_PAGE_ERROR '+e.message));await p.goto(origin);await p.waitForFunction(()=>typeof window.loadOCR==='function');report.load=await p.evaluate(()=>window.loadOCR());
 for(const page of pages){
  const row={family:page.family,partition:page.partition,matrix:page.matrix,arms:[]};report.rows.push(row);
  for(const a of page.arms.filter(a=>['rectified-whole','geometry-guided','nr-local','nr-upper'].includes(a.arm))){
   await context.setOffline(false);await p.evaluate(f=>window.prepareOCR([f]),a.file);await context.setOffline(true);
   const v=await p.evaluate(()=>window.inferOCR('full',6));row.arms.push({...a,text:v.rows[0],ms:v.ms,heapBytes:v.heapBytes});
  }
  const individual=page.arms.filter(a=>a.arm==='individual');
  for(const batch of [1,6]){
   await context.setOffline(false);await p.evaluate(f=>window.prepareOCR(f),individual.map(a=>a.file));await context.setOffline(true);
   const v=await p.evaluate(b=>window.inferOCR('rec',b),batch);
   individual.forEach((a,i)=>row.arms.push({...a,arm:'rec-'+batch,text:v.rows[i],ms:v.ms/Math.max(1,individual.length),heapBytes:v.heapBytes}));
  }
  await writeFile(dest,JSON.stringify(report));console.log('OCR_PAGE '+JSON.stringify({variant,browser:name,family:row.family,arms:row.arms.length,ms:Math.round(row.arms.reduce((s,a)=>s+a.ms,0))}));
 }
 assert.equal(report.externalRequests.length,0);report.completed=true;
}catch(e){report.error=String(e);throw e}finally{await writeFile(dest,JSON.stringify(report));await browser?.close();server.close()}
