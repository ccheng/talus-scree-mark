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
const normalize=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
const bbox=q=>[Math.min(q[0],q[2],q[4],q[6]),Math.min(q[1],q[3],q[5],q[7]),Math.max(q[0],q[2],q[4],q[6]),Math.max(q[1],q[3],q[5],q[7])];
function iou(a,b){const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0])),h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),area=q=>(q[2]-q[0])*(q[3]-q[1]);return w*h/Math.max(1,area(a)+area(b)-w*h);}
function score(c,r){
 const p=r.parsed?.[c.task];if(c.task==='<OCR>')return {exact:normalize(p??'')===normalize(c.expected[0].label),text:p};
 const labels=Array.isArray(p?.labels)?p.labels:[],boxes=Array.isArray(p?.quad_boxes)?p.quad_boxes:[];
 const predicted=labels.map((s,i)=>({label:String(s),box:boxes[i]?.length===8&&boxes[i].every(Number.isFinite)?bbox(boxes[i]):null}));
 const found=c.expected.map(t=>{const matches=predicted.filter(v=>normalize(v.label)===normalize(t.label));return {label:t.label,exact:matches.length>0,bestIoU:Math.max(0,...matches.filter(m=>m.box).map(m=>iou(t.box,m.box)))}});
 const responseClaims=predicted.filter(p=>/^(MC|NR)[0-9]+$/.test(normalize(p.label)));
 const falseLabels=responseClaims.filter(p=>!c.expected.some(t=>normalize(t.label)===normalize(p.label))).map(p=>p.label);
 return {expected:c.expected.length,exact:found.filter(x=>x.exact).length,groundedAt50:found.filter(x=>x.exact&&x.bestIoU>=.5).length,found,falseLabels,predicted};
}
try{
 await page.goto(origin+'/');await page.waitForFunction(()=>!!window.r7,{},{timeout:30000});
 out.init=await page.evaluate(c=>window.r7.init(c),cases);console.log('R7_INIT '+JSON.stringify(out.init));save();
 for(const c of cases){const r=await page.evaluate(c=>window.r7.infer(c),c),row={id:c.id,...r,score:score(c,r)};out.rows.push(row);console.log('R7_CASE '+JSON.stringify(row));save();}
 const c=cases.find(c=>c.id==='nr-crop'),before=requests.length;
 await context.setOffline(true);
 const r=await page.evaluate(c=>window.r7.infer(c),c);
 out.offline={...r,score:score(c,r),requestsAfterOffline:requests.length-before,repeatSameOutput:JSON.stringify(r.parsed)===JSON.stringify(out.rows.find(v=>v.id===c.id).parsed)};
 console.log('R7_OFFLINE '+JSON.stringify(out.offline));assert.equal(out.offline.requestsAfterOffline,0);assert.equal(blocked.length,0);save();
 await page.evaluate(()=>window.r7.dispose());
}catch(e){out.failure=String(e);save();throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));save();}
