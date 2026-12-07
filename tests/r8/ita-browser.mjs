import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
const root=resolve(process.argv[2]),pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH),browser=await pw[process.env.CP29_BROWSER].launch({headless:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.wasm':'application/wasm','.json':'application/json','.png':'image/png'};
const server=createServer((req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);const f=statSync(p).isDirectory()?resolve(p,'index.html'):p;assert(f.startsWith(root+'/'));res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(readFileSync(f));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
try{const context=await browser.newContext();const page=await context.newPage();await page.goto(url+'/');await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:120000});await page.waitForFunction(()=>/^Offline ready/.test(document.querySelector('#offline-status')?.textContent),{},{timeout:120000});
 const result=await page.evaluate(async()=>{
  const {startTinyBatch}=await import('/src/ocr/tiny-batch.js');const {readLabel}=await import('/src/ocr/ita.js');
  const c=document.createElement('canvas');c.width=612;c.height=792;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,612,792);g.fillStyle='black';g.font='bold 18px Arial';g.fillText('12',55,90);g.fillText('4',105,150);
  const q=[{id:'a',role:'label',mode:'rec',region:{x:50,y:70,width:35,height:25}},{id:'b',role:'site:0',mode:'rec',region:{x:101,y:134,width:15,height:20}}];
  const r=await startTinyBatch({width:612,height:792,pixels:g.getImageData(0,0,612,792)},[1,0,0,0,1,0,0,0,1],q).result;
  return {label:readLabel(r,'a','mc'),reads:r};
 });assert.equal(result.label?.key,'number:12',JSON.stringify(result));assert.equal(result.reads[1].text[0]?.string,'4',JSON.stringify(result));console.log('ITA_BATCH '+JSON.stringify(result));
}finally{await browser.close();await new Promise(r=>server.close(r))}
