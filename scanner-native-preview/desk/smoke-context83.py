"""Local, synthetic offline OCR integration check. Serve the preview parent on 8782."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.goto('http://localhost:8782/desk/')
    p.evaluate("async()=>{await models();await import('./unified80.js');await navigator.serviceWorker.ready}")
    p.context.set_offline(True)
    result=p.evaluate("""async()=>{
      const {prepare}=await import('./unified80.js')
      const width=1530,height=1980,values=new Uint8Array(width*height).fill(255)
      for(let i=0;i<12;i++)for(let j=0;j<4;j++)
        for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++){
         const d=Math.hypot(x,y)
         if(d<=8&&d>6)values[(120+i*48+y)*width+110+j*40+x]=20
        }
      for(let y=112;y<=128;y++)for(let x=98;x<=99;x++)values[y*width+x]=0
      for(let y=113;y<118;y++)for(let x=105;x<109;x++)values[y*width+x]=255
      const pixels=new Uint8ClampedArray(values.length*4).fill(255)
      values.forEach((v,i)=>pixels.fill(v,4*i,4*i+3))
      const g={width,height,values}
      await prepare(g,1,async()=>({width,height,pixels}),()=>{},new AbortController().signal)
      return g.context
    }""")
    print(result)
    assert result['ocrChecked']==1 and result['ocrUnavailable']==0
    b.close()

from smoke81 import source
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(30000)
    p.on('dialog',lambda d:d.accept())
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Synthetic');p.check('#v81')
    for i,f in enumerate([source(key=True),source(key=False,size=1,heading=True)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    click('Inspect page');p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    assert p.evaluate("a.rows.length===1 && a.rows[0].cells.length===13 && a.rows[0].cells.every(c=>c.score===1)")
    p.context.set_offline(True)
    p.evaluate("async()=>{a.rows[0].cells[1]={held:true,score:null,method:'Held'};await save();render()}")
    p.locator('nav button').nth(4).click()
    click('Retry held pages');click('Accept reread')
    p.wait_for_function("!busy && !held()")
    assert p.evaluate("a.rows.length===1 && !pending().length && a.rows[0].cells.every(c=>c.score===1)")
    print('Heading-like row on the student PDF only, initial batch and offline retry PASS')
    b.close()
