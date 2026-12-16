const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args});
 try{
 const ctx=await b.newContext({viewport:{width:390,height:840}});
 const p=await ctx.newPage();
 p.on('pageerror',e=>console.log(e.message.slice(0,120)));
 await p.goto('http://127.0.0.1:8321/');
 await p.waitForFunction(()=>navigator.serviceWorker.controller!=null,null,{timeout:40000});
 await ctx.setOffline(true);await p.reload();
 console.log(await p.locator('#build-id').innerText({timeout:5000}));
 const fs=require('fs'),root=process.env.OUT+'/',ref=JSON.parse(fs.readFileSync(root+'reference72'));
 const weights=JSON.parse(fs.readFileSync('src/scanner-weights-v72.js','utf8').slice(15,-2));
 let err=0,diff=0,counts=[0,0,0],ms=0;
 for(let i=0;i<1000;i+=50){
 const rows=fs.readFileSync(root+'brow'+i,'utf8').trim().split('\n').map(JSON.parse);
 const [result,time]=await p.evaluate(async rows=>{
 const {compare72}=await import('./src/scanner-hybrid-v72.js');
 const {character69}=await import('./src/scanner-character-v69.js');
 const out=[],start=performance.now();
 for(const r of rows){
 const v=await compare72(r,character69(r),r.patches.map(s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))));
 out.push([v.top,v.probability,v.word,v.padded,v.strict]);
 }
 return [out,performance.now()-start]
 },rows);
 ms+=time;
 for(const [j,[top,s,w,a,d]] of result.entries()){
 const k=i*2+j;
 if(top!==ref.v70[k])diff++;
 const legal=/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(ref.v70[k]);
 assert.equal(w,(legal&&ref.v70score[k]>=weights.model.threshold)?ref.v70[k]:null);
 err=Math.max(err,Math.abs(s-ref.v70score[k]));
 for(const [m,h] of [['padded',a],['strict',d]]){
 const [t,v]=ref[m][k];assert.equal(h.word,v>=weights[m][2]?t:null);if(h.top!==(v<0?null:t))diff++;
 err=Math.max(err,Math.abs(h.probability-v));
 }
 if(k>=1000)[w,a.word,d.word].forEach((x,j)=>{if(x)counts[j]++});
 }
 console.log(i,err,diff,counts,ms);
 }
 assert.equal(diff,0);assert.deepEqual(counts,[732,223,157]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
