"""Registered synthetic five-NR papers: repeated real inference, mid-stack fault."""
from playwright.sync_api import sync_playwright
import json,os
with sync_playwright() as pw:
 for name in ('chromium','webkit'):
  b=getattr(pw,name).launch()
  p=b.new_page()
  p.add_init_script("""window.failPaper=false;window.Worker=new Proxy(Worker,{construct(T,a){const w=Reflect.construct(T,a),url=String(a[0]),send=w.postMessage.bind(w);w.postMessage=(m,...transfer)=>{if(window.failPaper&&(url.endsWith('/glyph-worker.js')||url.endsWith('/worker-d9jk2.js')&&m.type==='read-key-handwriting'))throw Error('Synthetic worker failure after first paper');return send(m,...transfer)};return w}})""")
  p.goto('http://localhost:8782/qualification/')
  result=p.evaluate("""async()=>{
   const {ensureModelRelease}=await import('./models.js'),{closeGlyphRuntime,runtimeStats}=await import('./glyph-runtime.js'),{resetCnnRuntime,cnnStats}=await import('./cnn-runtime.js'),{writingReader}=await import('./scanner-collective-writing.js'),{makeTemplate}=await import('./candidate/batch76.js'),{alignedHand}=await import('./candidate/nr-order.js'),{nativePdfPage}=await import('../v73/src/scanner-page.js');
   const signal=new AbortController().signal;await ensureModelRelease(signal);
   const papers=[];
   try{
    for(let n=0;n<3;n++){
     if(n===1)window.failPaper=true;
     const c=document.createElement('canvas');c.width=1635;c.height=1980;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='black';ctx.lineWidth=2;ctx.fillStyle='black';ctx.font='32px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
     const layout={mc:[],nr:[]};
     for(let q=0;q<5;q++){
      const x=160+300*q,y=700,dx=30,dy=30,cells=[];
      for(let j=0;j<4;j++){const u=x+j*dx;ctx.strokeRect(u-15,y-125,30,48);ctx.fillText(String((n+q+j)%10),u,y-101)}
      for(let j=1;j<=2;j++)cells.push({x:x+j*dx,y:y-dy,radius:10});
      for(let k=0;k<10;k++)for(let j=0;j<4;j++)cells.push({x:x+j*dx,y:y+k*dy,radius:10});
      for(const v of cells){ctx.beginPath();ctx.arc(v.x,v.y,v.radius,0,2*Math.PI);ctx.stroke()}
      layout.nr.push(cells)
     }
     const rgba=ctx.getImageData(0,0,c.width,c.height).data,gray={width:c.width,height:c.height,values:Uint8Array.from({length:c.width*c.height},(_,i)=>rgba[4*i])};
     c.width=c.height=1;
     const audit=[],reader=writingReader(signal);let h;
     try{h=await reader.read(gray,nativePdfPage(612,741.36),layout,makeTemplate(layout),{},audit)}finally{reader.close()}
     papers.push({frames:audit.filter(a=>a.originals?.filter(Boolean).length===4).length,cnn:h.filter(x=>x.slots?.every(s=>s.cnn?.every(Boolean))).length,tiny:h.filter(x=>x.slots?.every(s=>s.tiny?.every(Boolean))).length,aligned:h.filter((x,i)=>alignedHand(x,audit[i],layout.nr[i]).aligned).length});
    }
    return {papers,stats:runtimeStats(),cnn:cnnStats()}
   }finally{closeGlyphRuntime();resetCnnRuntime()}
  }""")
  print(name,'five NR per paper (forced worker failures after first)',json.dumps(result),flush=True)
  assert len(result['papers'])==3
  assert all(x['frames']==x['cnn']==x['tiny']==5 for x in result['papers']),result
  assert result['stats']['fallbacks']==1 and result['cnn']['fallbacks']==1,result
  b.close()
