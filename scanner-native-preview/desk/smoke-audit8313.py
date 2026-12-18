"""Synthetic MC pages with consistent, partially matching and incompatible print."""
from smoke81 import io, Canvas, os, sync_playwright
import json

def stack(key,size):
    buf=io.BytesIO()
    c=Canvas(buf,pagesize=(612,741.36),invariant=1)
    for n in range(1 if key else size):
        c.saveState()
        c.translate(0,741.36)
        c.scale(612/1635,-612/1635)
        c.translate(n,n)
        c.setLineWidth(2)
        for i in range(12):
            x,y=240+360*(i//6),340+56*(i%6)
            offset=56 if n==4 or (n==3 and i>=7) else 34
            c.rect(x-offset,y-6,5,12,stroke=0,fill=1)
            for j in range(4):
                c.circle(x+42*j,y,10,fill=int(j==(i+n)%4))
        c.restoreState();c.showPage()
    c.save()
    return dict(name='PRIVATE_scan.pdf',mimeType='application/pdf',buffer=buf.getvalue())

for size in (5,6):
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
        p=b.new_page(viewport={'width':390,'height':844})
        p.set_default_timeout(70000)
        alerts=[]
        p.on('dialog',lambda d:(alerts.append(d.message),d.accept()))
        p.on('pageerror',lambda e:print(e.stack))
        p.goto('http://localhost:8782/desk/')
        def click(t):p.get_by_text(t,exact=True).first.click()
        click('Library');click('New assessment');p.fill('#title','PRIVATE test');p.check('#v81')
        for i,f in enumerate([stack(True,size),stack(False,size)]):
            p.locator('.pdf').nth(i).set_input_files(f)
        p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
        p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
        p.wait_for_function('a.next===1 && !busy')
        p.context.set_offline(True);p.reload();click('Overview')
        before=p.evaluate('JSON.stringify(a)')
        alerts.clear()
        for width in [390,320]:
            p.set_viewport_size({'width':width,'height':844})
            click('Reprocess assessment')
            p.wait_for_selector('#modal:has-text("Fresh run · results")')
            print(p.evaluate('freshReport.totals'))
            assert p.evaluate("""[...document.querySelectorAll('.run13 td,.run13 th,#modal')].every(t=>t.scrollWidth<=t.clientWidth+1)""")
            with p.expect_download() as f:click('Download fresh diagnostics')
            raw=f.value.path().read_text()
            assert 'PRIVATE' not in raw and 'teacher' not in raw and 'points' not in raw
            d=json.loads(raw)
            assert d['byPosition'][0]['automatic']==(0 if size==5 else 4)
            assert d['singleVersionScenario']['additionalPages']==(4 if size==5 else 1)
            assert d['pages'][3]["print"]['unmatchedRows']==[8,9,10,11,12]
            assert d['pages'][4]['status']=='blocked'
            assert d['pages'][4]['scorable']==12 and d['pages'][4]['print']['matched']==0
            assert d['byPosition'][0]['readable']==12*size
            assert p.evaluate('JSON.stringify(a)')==before and not alerts
            click('Close')
        print('Offline audit, mobile layout, partial and zero print matches, private export PASS')
        b.close()
