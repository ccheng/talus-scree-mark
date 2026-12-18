"""Run with the preview at localhost:8765/desk/ and the frozen scanner at /v73/.
Requires Python Playwright, Chromium, ReportLab. CHROME may point to a Chromium binary.
Uses synthetic PDFs only. No classroom content or user browser profile.
"""
import os
boxed=bool(os.getenv("BOXED"))
from tempfile import TemporaryDirectory
work=TemporaryDirectory()
tmp=work.name
from playwright.sync_api import sync_playwright
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
p=b.new_page(viewport={'width':390,'height':844})
p.set_default_timeout(20000)
p.on('pageerror',lambda e:print("ERR",e))
dialog_handler=lambda d:(print(d.message),d.accept())
p.on('dialog',dialog_handler)
p.on('console',lambda msg:print(msg.text[:160]) if msg.type=='error' else None)
p.goto('http://localhost:8765/desk/')
p.wait_for_selector('article')
def click(t):p.get_by_text(t,exact=True).first.click()
def body():print(p.locator("body").inner_text()[:370])
from reportlab.pdfgen.canvas import Canvas
for name,N in [('key',2),('stack',4),('single',1)]:
 c=Canvas(tmp+'/'+name+'.pdf',pagesize=(612,741.36))
 for t in range(N):
  c.saveState()
  c.translate(0,741.36);c.scale(612/1635,-612/1635)
  c.translate(4*t,2*t)
  c.setLineWidth(2)
  def ring(x,y,j,hit,glyph=''):
   c.circle(x,y,10,fill=int(j==hit))
   if glyph:
    c.saveState();c.translate(x,y);c.scale(1,-1);c.setFont('Helvetica-Bold',10)
    c.drawCentredString(0,-3,glyph);c.restoreState()
  if not t%2:
   for i in range(6):
    c.rect(122,96+i*32,36,32)
    for j in range(27):ring(180+30*j,112+i*32,j,[1,12,5,24,0,0][5-i if boxed else i] if name!='key' else -1)
   if boxed:
    for pos,letter in enumerate('ALEX'):
     c.saveState();c.translate(146,112+(5-pos)*32);c.rotate(-90);c.scale(1,-1);c.setFont('Helvetica-Bold',22);c.drawCentredString(0,0,letter);c.restoreState()
   else:
    c.saveState();c.translate(136,105);c.rotate(90);c.scale(1,-1);c.setFont('Helvetica',20);c.drawString(0,0,'ALEX');c.restoreState()
  for i in range(6+t%2):
   for j in range(4):
    ring(180+j*42,500+50*(i+(i>3)),j,(-1 if i==3 else i%4))
    ring(510+j*30,500+i*44,j,(i+1+(name=='stack' and t==2 and i==0))%4,'ABCD'[j])
  for X,Y in [(850,500),(850,1100)]:
   for j in range(4):
    c.rect(X-18+j*36,Y-106,36,48)
    for k in range(-1,10):
     if k<0 and j in [0,3]:continue
     ring(X+36*j,Y+30*k,k,[3,-1,7,1][j])
  c.restoreState();c.showPage()
 c.save()
p.set_viewport_size({'width':1050,'height':820})
click('Library');click('New assessment');p.fill('#title','Regions')
p.select_option('#count','2');p.select_option('#mode','consecutive');p.check('#unified' if os.getenv('V80') else '#regions')
for i,f in enumerate(['key','stack']):p.locator('.pdf').nth(i).set_input_files(tmp+'/'+f+'.pdf')
p.check('#order');click('Save inputs')
click('Confirm paper order')
for i in [1,2]:
 click('Mark stack '+str(i))
 p.get_by_text('Exclude unused rows',exact=True).first.click()
 p.locator('[aria-label$="row 4"]').first.check()
 for select in p.locator('select[aria-label^="turn "]').all():
  assert select.input_value()=='cw'
  side=p.locator('select[aria-label^="side "]').first
  side.select_option('right')
  assert select.input_value()=='ccw'
  side.select_option('left')
  assert select.input_value()=='cw'
  if not boxed:select.select_option('ccw')
 click('Use these regions')
 click('Inspect page')
 print(p.locator('.recovered-key-dialog input').evaluate_all('els=>els.map(e=>e.value)'))
 p.locator('dialog[open]').last.locator('input[type=checkbox]').last.check()
 click('Confirm key and mark')
 p.wait_for_function('a.next==='+str(i),timeout=60000)
 print(p.evaluate('a.rows.map(r=>[r.name,r.nameRead?.writing,r.cells.map(c=>c.value),r.cells.map(c=>c.score)])'))
if boxed:assert p.evaluate("a.rows.every(r=>r.nameRead.glyphs[0].length===6 && r.nameRead.glyphs[0].map(g=>g.score>0?g.letter:'').join('')==='ALEX')")
if not boxed:assert p.evaluate("a.rows.every(r=>r.nameRead.writing.toUpperCase()==='ALEX')")
assert p.evaluate("a.qs.length===28&&a.rows.every((r,i)=>r.name==='ALEX'&&r.cells.every((c,j)=>c.score===Number(!(i===1&&j===5))))")
assert p.evaluate("a.profiles.every(p=>p.revision==="+("80" if os.getenv("V80") else "78")+"&&p.blocks.some(b=>b.method==='printed')&&p.blocks.some(b=>b.method==='empty'))")
p.context.set_offline(True);p.reload();p.wait_for_selector('article')
p.evaluate("student(0)")
with p.expect_file_chooser() as fc:click('Replace page 1')
fc.value.set_files(tmp+'/single.pdf')
p.wait_for_selector('#verified');p.check('#verified');click('Accept replacement')
p.wait_for_function('a.rows[0].previous!==undefined')
assert p.evaluate("a.rows[0].cells.every(c=>c.score===1)&&a.rows[1].cells[5].score===0")
print('V80' if os.getenv('V80') else 'V78','mixed PDF and replacement PASS')
b.close();pw.stop()
