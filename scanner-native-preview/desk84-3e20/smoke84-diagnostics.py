"""Synthetic held-page PDF replay through the real UI. No classroom data."""
import io,os,json
from pathlib import Path
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
URL=os.environ.get('DESK_URL','http://127.0.0.1:8784/v843e4/')
# Square PDF normalizes to 1980x1980. Spread 12 physical MC rows.
centres=[[(180+j*75+(i%2)*720,180+i*135) for j in range(5)] for i in range(12)]
def pdf(dx=0,dy=0):
 b=io.BytesIO();c=canvas.Canvas(b,pagesize=(660,660));c.setLineWidth(0.9)
 for row in centres:
  for x,y in row:c.circle((x+dx)/3,660-(y+dy)/3,3,stroke=1,fill=0)
 c.showPage();c.save();return list(b.getvalue())
rows=[[dict(x=x,y=y,radius=9) for x,y in row] for row in centres]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
 for viewport in [{'width':1100,'height':900},{'width':390,'height':844}]:
  page=browser.new_page(viewport=viewport,accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(URL)
  page.wait_for_function("typeof a!=='undefined'&&a&&diagnostic84?.build==='84.3e.4'")
  page.wait_for_selector('header strong')
  for dx,dy,expect_pass in [(90,80,False),(0,0,True)]:
   page.evaluate("""async ({rows,key,student})=>{
    const profile={revision:81,keySize:'1980x1980',source:'key',blocks:[{kind:'mc',detected:'empty',method:'empty',rows}]}
    a={id:uid(),title:'Synthetic registration test',version:'A',parts:1,next:1,qs:rows.map((_,i)=>({id:'MC'+(i+1),key:'A',type:'MC',part:0,module:'Synthetic',outcome:'Synthetic',level:'All'})),rows:[{name:'Synthetic student',check:false,cells:rows.map(()=>({held:true,holdReason:'Layout mismatch',score:null,method:'Held'}))}],profiles:[profile],log:[],date:Date.now()}
    await tx((w,f)=>{w.put(a,a.id);f.put([Uint8Array.from(key).buffer,Uint8Array.from(student).buffer],a.id)})
    await go('Overview')
   }""",dict(rows=rows,key=pdf(),student=pdf(dx,dy)))
   before=page.evaluate("JSON.stringify(a)")
   page.get_by_role('button',name='Resolve page').first.click()
   page.get_by_text('Layout diagnostics',exact=True).click()
   page.get_by_role('button',name='Compare detected layout').click()
   page.wait_for_selector('#student83')
   page.wait_for_selector('#unsupported84')
   page.wait_for_selector('[data-anchor-row]')
   body=page.locator('#modal').inner_text()
   assert ('Layout registered during replay' in body)==expect_pass,body
   assert page.locator('[data-anchor-row]').count()==12,body
   cv=page.locator('#student83')
   original= cv.evaluate('c=>c.toDataURL()')
   page.locator('#reference84').uncheck()
   assert cv.evaluate('c=>c.toDataURL()')!=original
   page.locator('#reference84').check()
   assert cv.evaluate('c=>c.toDataURL()')==original
   page.locator('[data-anchor-row]').first.click()
   with page.expect_download() as dl: page.get_by_role('button',name='Save diagnostics JSON').click()
   d=dl.value
   assert d.suggested_filename=='held-layouts-v84-3e-4.json'
   report=json.loads(d.path().read_text());r=report['pages'][0]['recovery']
   assert report['build']=='84.3e.4' and report['registration']=='83.19f'
   assert r['attempts']['direct']==('passed' if expect_pass else 'failed'),r
   assert r['attempts']['rotation']==('not attempted' if expect_pass else 'failed'),r
   assert len(r['rows'])==12 and sum(x['selected'] for x in r['rows'])==r['fitSites']
   assert 'geometry' not in r and 'origin' not in report['pages'][0].get('panel',{})
   assert page.evaluate('JSON.stringify(a)')==before
   assert page.locator('#modal').evaluate('m=>m.scrollWidth<=m.clientWidth+1')
   print(viewport['width'], 'registered' if expect_pass else 'held',r['attempts'],'row support:',sum(x['nearby'] for x in r['rows']),flush=True)
   page.get_by_role('button',name='Close',exact=True).click()
  assert not errors,errors
  page.close()
 browser.close()
