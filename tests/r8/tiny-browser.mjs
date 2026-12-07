import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
const root=resolve(process.argv[2]),pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH),browser=await pw[process.env.CP29_BROWSER].launch({headless:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.wasm':'application/wasm','.json':'application/json','.png':'image/png'};
const server=createServer((req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);const f=statSync(p).isDirectory()?resolve(p,'index.html'):p;assert(f.startsWith(root+'/'));res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(readFileSync(f));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const context=await browser.newContext(),external=[];await context.route('**/*',route=>{if(!route.request().url().startsWith(url+'/')){external.push(route.request().url());return route.abort()}return route.continue()});
try{
 const page=await context.newPage();await page.goto(url+'/');await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:120000});
 await page.waitForFunction(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>Boolean(await (await caches.open(k)).match(new URL('assets/tiny-ocr/rec-inference.onnx',location.href)))))).some(Boolean)},{},{timeout:120000});
 const run=()=>page.evaluate(async()=>{
  const {startAuthoringAdvice,authoringBackend}=await import('/src/ocr/adapter.js');if(authoringBackend!=='tiny')throw Error('Wrong authoring backend');
  const c=document.createElement('canvas');c.width=612;c.height=792;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,612,792);g.fillStyle='black';g.font='bold 28px Arial';g.fillText('NR 4',170,80);
  const image={width:612,height:792,pixels:g.getImageData(0,0,612,792)},job=startAuthoringAdvice(image,[1,0,0,0,1,0,0,0,1],{x:100,y:20,width:220,height:120});return job.result;
 });
 if(process.env.CP29_BROWSER==='webkit'){await new Promise(r=>server.close(r));}else await context.setOffline(true);const result=await run();assert(result.tokens.some(t=>t.key==='nr:4'),JSON.stringify(result));
 // Reload offline and instantiate a new worker; not merely warm inference.
 await page.reload();const reopened=await run();assert(reopened.tokens.some(t=>t.key==='nr:4'),JSON.stringify(reopened));assert.deepEqual(external,[]);
 console.log('TINY_R7_OFFLINE '+JSON.stringify({browser:process.env.CP29_BROWSER,first:result,reopened,external}));
}finally{await browser.close();if(server.listening)await new Promise(r=>server.close(r))}
