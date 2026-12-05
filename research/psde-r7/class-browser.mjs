// Local-only Chromium experiment. All fixtures preloaded before warm offline test.
import {createServer} from 'node:http';
import {createReadStream,readFileSync,statSync,writeFileSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]),resultPath=process.argv[3],pw=await import(pathToFileURL(process.argv[4]));
const cases=JSON.parse(readFileSync(resolve(root,'fixtures/cases.json'),'utf8'));
const manifest=JSON.parse(readFileSync(resolve(root,'provision.json'),'utf8'));
const requests=[],blocked=[],errors=[];
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.onnx':'application/octet-stream'};
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'),p=resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
 if(req.method!=='GET'||!p.startsWith(root+sep)){res.writeHead(403);res.end();return;}
 try{
  const s=statSync(p);if(!s.isFile())throw Error('not file');
  requests.push({path:u.pathname,bytes:s.size});
  res.writeHead(200,{'Content-Type':types[extname(p)]??'application/octet-stream','Content-Length':s.size,'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'","Cross-Origin-Resource-Policy":"same-origin"});
  createReadStream(p).pipe(res);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await pw.chromium.launch({headless:true});
const context=await browser.newContext({serviceWorkers:'block'});
await context.route('**/*',async route=>{const r=route.request();if(!r.url().startsWith(origin+'/')||r.method()!=='GET'){blocked.push({url:r.url(),method:r.method()});return route.abort();}return route.continue();});
const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const out={scope:'Chromium WASM on CI, synthetic blank images, local static provisioning, warm offline inference only; no physical Safari qualification',manifest,rows:[]};
const save=()=>writeFileSync(resultPath,JSON.stringify({...out,requests,blocked,errors},null,2));
const mode=process.argv[5];
function score(c,r){
 const kinds=[...new Set(c.expected.map(t=>t.kind))];
 const expected=c.partial.length||kinds.length>1?'AMBIGUOUS':kinds[0]??'NONE';
 return {expected,predicted:r.predicted,correct:expected===r.predicted,eligible:expected!=='AMBIGUOUS',abstained:r.predicted==='ABSTAIN',nativePrediction:c.native?.kind??null};
}
try{
 await page.goto(origin+'/');await page.waitForFunction(()=>!!window.r7,{},{timeout:30000});
 out.init=await page.evaluate(({cases,mode})=>window.r7.init(cases,mode),{cases,mode});console.log('R7_CLASS_INIT '+JSON.stringify(out.init));save();
 for(const c of cases){const r=await page.evaluate(c=>window.r7.infer(c),c),row={id:c.id,arm:c.arm,source:c.source,partial:c.partial,native:c.native,...r,score:score(c,r)};out.rows.push(row);console.log('R7_CLASS_CASE '+JSON.stringify(row));save();}
 const c=cases.find(c=>c.id==='unlabelled-nr-oracle-nr'),before=requests.length;
 await context.setOffline(true);
 const r=await page.evaluate(c=>window.r7.infer(c),c);
 out.offline={...r,score:score(c,r),requestsAfterOffline:requests.length-before,repeatSameOutput:r.predicted===out.rows.find(v=>v.id===c.id).predicted};
 console.log('R7_CLASS_OFFLINE '+JSON.stringify(out.offline));assert.equal(out.offline.requestsAfterOffline,0);assert.equal(blocked.length,0);save();
 await page.evaluate(()=>window.r7.dispose());
}catch(e){out.failure=String(e);save();throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));save();}
