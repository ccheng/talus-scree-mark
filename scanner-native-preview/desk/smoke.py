"""Run with the preview at localhost:8765/desk/ and the frozen scanner at /v73/.
Requires Python Playwright, Chromium, ReportLab. CHROME may point to a Chromium binary.
Uses synthetic PDFs only. No classroom content or user browser profile.
"""
import os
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
def test(x):assert p.evaluate(x),x
test("groups().length===24&&pending().length===3")
click('Review next →')
click('Confirm')
p.wait_for_function("document.querySelector('#saved').textContent.includes('Saved here')")
p.reload();p.wait_for_selector('#answer')
test('pending().length===2&&a.rows[1].cells[2].score===1')
click('Confirm')
p.fill('#answer','416_')
click('Confirm')
test('pending().length===0&&a.rows[9].cells[32].score===0')
click('Gradebook')
p.set_viewport_size({'width':1280,'height':790})

with p.expect_download() as d:click('Export CSV')
import csv
lines=list(csv.reader(open(d.value.path())))
assert len(lines)==17 and all(len(x)==25 for x in lines)
click('Responses');p.locator('tbody tr').first.locator('button').nth(1).click()
click('Give 0');test('a.rows[0].cells[0].score===0')
p.locator('tbody tr').first.locator('button').nth(1).click();click('Undo decision')
click('Papers');click('Check name');p.fill('#person','New Name');click('Confirm name')
with p.expect_download() as d:click('Back up')
d.value.save_as(tmp+'/a.scree')
click('Library')
with p.expect_file_chooser() as fc:click('Restore backup')
fc.value.set_files(tmp+'/a.scree')
p.wait_for_timeout(250)
test("a.title.includes('restored')&&a.rows[2].name==='New Name'")
p.context.set_offline(True);p.reload();p.wait_for_selector('article');test('pending().length===0')
print('sample PASS')
p.context.set_offline(False)
click('Setup')
p.locator('.pick').first.check();click('Assign questions');p.fill('#outcome','Extra');click('Apply')
test('groups().length===25')
import json
qs=p.evaluate('a.qs')
sections=[];entries=[]
for j,q in enumerate(qs):
 v={'id':'v'+str(j),'points':1,'type':'numericalResponse' if q['type']=='NR' else 'multipleChoice','referenceAnswer':q['key'],'correctChoiceIds':[q['key']]}
 sections.append({'title':'Unit','proficiency':'PR','items':[{'kind':'slot','id':str(j),'variants':[v]}]})
 entries.append({'slotId':str(j),'variantId':v['id'],'choiceOrder':list('ABCD')})
payload=json.dumps({'title':'Version test','sections':sections,'lastGeneration':{'manifests':[{'label':'A','entries':entries}]}}).encode()
p.remove_listener('dialog',dialog_handler)
p.on('dialog',lambda d:d.accept('A') if d.type=='prompt' else d.accept())
with p.expect_file_chooser() as fc:click('Import Talus version')
fc.value.set_files({'name':'sample.json','mimeType':'application/json','buffer':payload})
p.wait_for_timeout(300);test('groups().length===4')
print('version mapping PASS')

from reportlab.pdfgen.canvas import Canvas
for name,N in [('key',2),('stack',10)]:
 c=Canvas(tmp+'/'+name+'.pdf',pagesize=(612,741.36))
 for t in range(N):
  c.saveState()
  c.translate(0,741.36);c.scale(612/1635,-612/1635)
  c.setLineWidth(2)
  for i in range(17):
   for j in range(4): c.circle(180+320*(i//9)+42*j,240+50*(i%9),9,fill=int(j==(i+t)%4))
  for n,X in enumerate([840,1150]):
   for j in range(4):
    c.rect(X-18+j*36,374,36,48)
    for k in range(-1,10):
     if k<0 and j in [0,3]:continue
     c.circle(X+36*j,480+30*k,8 if k<0 else 11,fill=int(k==[[2,-1,2,2],[3,9,7,1]][n][j]))
  c.restoreState();c.showPage()
 c.save()

click("Library");click("New assessment");p.fill('#title','Synthetic')
p.locator('#count').select_option('2')
p.select_option('#mode','consecutive')
for i,f in enumerate(['key','stack']):p.locator('.pdf').nth(i).set_input_files(tmp+'/'+f+'.pdf')
p.check('#order');click('Save inputs')
p.wait_for_selector('#plan')
test("draft[1][1]===4&&pageMap('grouped',5,2)[1][1]===7")
test("matchNames(['Mia Flores','Kim','Alex','123'],['Alex','Alex','Flores, Mia','Kim','124']).join()==='2,3,-1,-1'")
test("!validMap([[1,2],[2,4]],2,2)")
p.evaluate("a.pageReads=['Avery','Noor','Noor','Avery','Jules','Jules','Kelly','Kelly','Max','Max'].map(text=>({text}));alignNames()")
test('draft[0][1]===4&&draft[1][1]===2')
click('Confirm paper order')
p.get_by_text('Mark stack 1',exact=True).wait_for();p.reload();click('Mark stack 1')
for i in range(40):
 p.wait_for_timeout(1000)
 if p.locator('dialog[open]').count()!=1:break
body()
print(p.locator('dialog[open]').last.inner_text()[-420:] if p.locator('dialog[open]').count() else 'closed')
print(p.locator('.recovered-key-dialog input').evaluate_all('els=>els.map(e=>e.value)'))
click('Inspect page');click('Exclude this page')
p.locator('dialog[open]').last.locator('input[type=checkbox]').last.check()
click('Confirm key and mark')
p.wait_for_timeout(650)
print(p.locator('body').inner_text()[-265:]);print(p.evaluate('a.qs.length'))
assert p.evaluate('a.qs.length===19&&a.rows.every(r=>r.cells.length===19)')

p.reload()
click('Mark stack 2')
p.get_by_text('Inspect page',exact=True).wait_for(timeout=30000)
p.locator('dialog[open]').last.locator('input[type=checkbox]').last.check();click('Confirm key and mark')
p.wait_for_timeout(500)
print(p.evaluate('[held(),a.rows[0].cells.filter(c=>c.held).length,groups().length]'))
assert p.evaluate('held()===1&&a.rows[0].cells.slice(0,19).every(c=>c.score===null&&c.held)&&a.rows.every(r=>r.cells.length===38)')
test("a.mapping[0][1]===4&&a.rows[0].cells[19].value==='D'&&a.rows[1].cells[19].value==='B'")
print('interleaved PASS')

click('Papers')
p.evaluate("a.rows[0].nameRead={text:'Mia Flore',image:''};a.rows[1].nameRead={text:'Avery Chen',image:''}")
click('Match roster');p.fill('#names','Chen, Avery\nMia Flores\nMax Roy')
click('Suggest matches');test("Array.from(document.querySelectorAll('.match')).map(x=>x.value).join()==='1,0,-1,-1,-1'")
click('Confirm selected names');test("a.rows[0].name==='Mia Flores'&&a.rows[1].name==='Chen, Avery'&&a.rows[2].check")
print('roster PASS')
click('Read names');p.wait_for_selector('#region')
p.evaluate('selection=[.05,.03,.26,.04];readNames()')
test('a.rows.every(r=>r.nameRead?.image)')
p.context.set_offline(True);p.reload();p.wait_for_selector('article')
p.evaluate('view(0,1)');test("document.querySelector('#page').height===1980")
print('offline PDF and name crops PASS')
blocked=b.new_page()
blocked.add_init_script("Object.defineProperty(window, \"indexedDB\", {value:undefined})")
blocked.goto("http://localhost:8765/desk/")
blocked.get_by_text("Temporary · unsaved").wait_for(timeout=6000)
blocked.get_by_text("Review next →").click()
blocked.get_by_text("Confirm",exact=True).click()
assert blocked.evaluate("pending().length===2")
print("temporary sample PASS")
b.close()
pw.stop()
