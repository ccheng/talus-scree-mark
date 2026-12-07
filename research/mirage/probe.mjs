import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH);
const name=process.argv[2],root=resolve('mirage-r1-runtime');
const server=createServer(async(req,res)=>{
 try{const f=req.url==='/'?'index.html':req.url.slice(1);
 if(!['index.html','probe.js','cactus.js','cactus.wasm','mirage.cact'].includes(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':f.endsWith('.html')?'text/html':'application/octet-stream');
 res.end(await readFile(resolve(root,f)));}catch(e){res.writeHead(500);res.end(String(e))}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
const report={browser:name,provenance:JSON.parse(await readFile(root+'/provenance.json','utf8')),requests:[],results:[]};
try{
 browser=await pw[name].launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844}});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 context.on('request',r=>report.requests.push(r.url().replace(origin,'LOCAL')));
 const p=await context.newPage();await p.goto(origin);await p.waitForFunction(()=>typeof window.loadMirage==='function');
 report.load=await p.evaluate(()=>window.loadMirage());
 const before=report.requests.length;
 await context.setOffline(true);
 for(const [mode,sections] of [['identity',['text']],['page',['text']],['mc',['text']],['nr',['text']],['nr',['objects','text']],['identity',['text']]]){
  const result=await p.evaluate(({mode,sections})=>window.runMirage({mode,sections}),{mode,sections});
  assert(result.result&&typeof result.result==='object');report.results.push(result);
  console.log('MIRAGE_R1 '+JSON.stringify({mode,sections,ms:result.ms,heapBytes:result.heapBytes,keys:Object.keys(result.result),text:result.result.text}));
 }
 assert.equal(report.requests.length,before,'inference made a network request');
 assert(report.results.some(r=>Array.isArray(r.result.text)&&r.result.text.length>0),'no OCR output on any synthetic input');
 report.offlineInference=true;
}catch(e){report.error=String(e);throw e}
finally{await writeFile('mirage-r1-'+name+'.json',JSON.stringify(report,null,2));await browser?.close();server.close()}
