import {createServer} from 'node:http';import {readFile,writeFile} from 'node:fs/promises';import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';import {createBrowserEngine} from '../../../app/src/cp29/engine.js';
const pw=await import(process.env.TALUS_TEST_PLAYWRIGHT_PATH),name=process.argv[2],baseline=resolve(process.argv[3]),folder=resolve('tests/acceptance/m4/fixtures');
const read=p=>JSON.parse(readFileSync(p,'utf8')),f=n=>read(resolve(folder,n));
const fixtures=[...f('r8-layouts.json'),...f('cp27b-registration-manifests.json').filter(f=>/^fresh-[123]$/.test(f.family)),...['r8b','r8c','r8d','r8e','r8j'].flatMap(k=>f(k+'-layouts.json'))].filter(f=>!['train','train2','cal','cal2'].includes(f.split));assert.equal(fixtures.length,41);
const pages=new Map(read(resolve(baseline,'product-pages.json')).map(p=>[p.family,p]));
const fileMap=new Map(fixtures.map((f,i)=>['/photo/'+i,resolve(folder,f.blank.file)]));
const root=resolve('.'),server=createServer(async(req,res)=>{try{const path=req.url.split('?')[0];let f=path==='/'?resolve('research/mirage/r3/index.html'):fileMap.get(path);
if(!f&&path.startsWith('/app/')){f=resolve(root,'.'+path);if(!f.startsWith(resolve('app')+'/'))throw Error('path');}
if(!f){res.writeHead(404);return res.end()}const ext=extname(f);res.setHeader('Content-Type',ext==='.js'?'text/javascript':ext==='.html'?'text/html':ext==='.jpg'?'image/jpeg':ext==='.wasm'?'application/wasm':'application/octet-stream');res.end(await readFile(f))}catch(e){res.writeHead(500);res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;const report={browser:name,rows:[],externalRequests:[]},dest='mirage-r3-baseline-'+name+'.json';
const engine=name==='chromium'?await createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve('app/assets',p)))}):null;
try{browser=await pw[name].launch({headless:true});const context=await browser.newContext();await context.route('**/*',r=>{let u=r.request().url();if(u.startsWith(origin+'/')||u.startsWith('blob:')||u.startsWith('data:'))return r.continue();report.externalRequests.push(u);return r.abort()});
const p=await context.newPage();await p.goto(origin);await p.waitForFunction(()=>typeof window.baselineOcr==='function');
for(const [i,f] of fixtures.entries()){
 const matrix=pages.get(f.family).matrix;const ocr=await p.evaluate(args=>window.baselineOcr(args),{file:'/photo/'+i,matrix});
 let psa=[];
 if(engine){const im={width:f.blank.width,height:f.blank.height,pixels:new Uint8ClampedArray(execFileSync('python',['-c','from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())',resolve(folder,f.blank.file)],{maxBuffer:32*1024*1024}))};
 const result=await engine.discoverPage(im,f.blank.corners,{matrix});assert.equal(result.nr.status,'ok');const scale=result.pixelScale;
 psa=(result.mc.rows??[]).map(r=>({points:r.points.map(([x,y])=>[x/scale,y/scale]),number:r.number??null,decision:r.decision,arbitration:r.arbitration??null}));}
 report.rows.push({family:f.family,...ocr,psa});await writeFile(dest,JSON.stringify(report));
 console.log('MIRAGE_R3_BASELINE '+JSON.stringify({family:f.family,tokens:ocr.tokens.length,ms:Math.round(ocr.ms),diagnostics:ocr.diagnostics,psa:psa.length}));
}
assert.equal(report.externalRequests.length,0);assert.equal(report.rows.length,41);assert(report.rows.some(r=>r.tokens.length>0),'baseline OCR never returned tokens');report.completed=true;
}catch(e){report.error=String(e);throw e}finally{await writeFile(dest,JSON.stringify(report));await browser?.close();server.close()}
