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
function iou(a,b){const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0])),h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),area=q=>(q[2]-q[0])*(q[3]-q[1]);return w*h/Math.max(1,area(a)+area(b)-w*h);}
function score(c,r){
 const valid=r.regions.filter(p=>p.box?.length===4&&p.box.every(Number.isFinite)&&p.box[0]<p.box[2]&&p.box[1]<p.box[3]);
 function match(p,typed){
  const edges=p.flatMap((v,i)=>c.expected.flatMap((t,j)=>{const q=iou(v.box,t.box);return q>=.5&&(!typed||v.kind===t.kind)?[{i,j,q}]:[];})).sort((a,b)=>b.q-a.q);
  const a=new Set(),b=new Set(),matches=[];for(const e of edges){if(a.has(e.i)||b.has(e.j))continue;a.add(e.i);b.add(e.j);matches.push(e);}
  return {proposals:p.length,matched:matches.length,missed:c.expected.length-matches.length,unmatched:p.length-matches.length,matches,expected:c.expected.length};
 }
 const typed=valid.filter(p=>p.kind!=='untyped'),untyped=valid.filter(p=>p.kind==='untyped');
 return {typed:match(typed,true),untyped:mode==='florence'?match(untyped,false):null,counts:{expectedMC:c.expected.filter(t=>t.kind==='MC').length,expectedNR:c.expected.filter(t=>t.kind==='NR').length,predMC:typed.filter(t=>t.kind==='MC').length,predNR:typed.filter(t=>t.kind==='NR').length},invalid:r.regions.length-valid.length,parseFailure:mode!=='florence'&&!Array.isArray(r.raw[0]?.parsed)};
}
try{
 await page.goto(origin+'/');await page.waitForFunction(()=>!!window.r7,{},{timeout:30000});
 out.init=await page.evaluate(({cases,mode})=>window.r7.init(cases,mode),{cases,mode});console.log('R7_CROP_INIT '+JSON.stringify(out.init));save();
 for(const c of cases){const r=await page.evaluate(c=>window.r7.infer(c),c),row={id:c.id,arm:c.arm,source:c.source,partial:c.partial,native:c.native,...r,score:score(c,r)};out.rows.push(row);console.log('R7_CROP_CASE '+JSON.stringify(row));save();}
 const c=cases.find(c=>c.id==='unlabelled-nr-oracle-nr'),before=requests.length;
 await context.setOffline(true);
 const r=await page.evaluate(c=>window.r7.infer(c),c);
 out.offline={...r,score:score(c,r),requestsAfterOffline:requests.length-before,repeatSameOutput:JSON.stringify(r.regions)===JSON.stringify(out.rows.find(v=>v.id===c.id).regions)};
 console.log('R7_CROP_OFFLINE '+JSON.stringify(out.offline));assert.equal(out.offline.requestsAfterOffline,0);assert.equal(blocked.length,0);save();
 await page.evaluate(()=>window.r7.dispose());
}catch(e){out.failure=String(e);save();throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));save();}
