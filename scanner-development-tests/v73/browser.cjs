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
 const fs=require('fs'),root=process.env.OUT+'/';
 const rows=fs.readFileSync(root+'brow500','utf8').trim().split('\n').map(JSON.parse);
 const ref=JSON.parse(fs.readFileSync(root+'ref73uspsB'));
 const result=await p.evaluate(async rows=>{
  const {compare73}=await import('./src/scanner-sequence-v73.js');
  const {rank73,review73}=await import('./src/scanner-supervised-v73.js');
  const {provisional,makeTemplate}=await import('./src/scanner-collective-batch.js');
  const r=rows.map(x=>rank73(compare73(x)));
  const t=makeTemplate({mc:[],nr:[[],[]]}),answers={NR1:'134 ',NR2:'1256'};
  const reading={mc:[],nr:[{reason:'multiple',hand:{sequences:{frame:'recovered',v73:r[0]}}},{value:'4444'}]};
  const pages=[{page:1,reading,grade:provisional(t,answers,reading,true)}];
  const writing=rows.slice(0,2).map((x,i)=>({id:'NR'+(i+1),originals:x.patches.map(s=>({width:38,height:38,pixels:Uint8Array.from(atob(s),c=>c.charCodeAt(0))}))}));
  window.done73=review73(pages,new Map([[1,{writing}]]),t,answers,new AbortController().signal).then(n=>[n,pages[0].grade.score,pages[0].grade.pending]);
  return r;
 },rows);
 result.forEach((r,i)=>Object.keys(ref).forEach(k=>assert.equal(r[k],ref[k][i])));
 await p.getByLabel('Handwriting transcription').fill('134');
 await p.getByText('Confirm transcription',{exact:true}).click();
 await p.getByText('Leave for review',{exact:true}).click();
 assert.deepEqual(await p.evaluate(()=>window.done73),[1,1,1]);
 console.log('100 comparisons, recovered credit and skip passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
