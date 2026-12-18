"""Synthetic NR and score-strip PDF. Exercise saved geometry after offline reload."""
from smoke81 import io, Canvas, os, sync_playwright
def form(key):
    buf=io.BytesIO()
    c=Canvas(buf,pagesize=(612,741.36),invariant=1)
    for n in range(1 if key else 4):
        c.saveState()
        c.translate(0,741.36)
        c.scale(612/1635,-612/1635)
        c.translate(n*2,n)
        c.setLineWidth(2)
        for j in range(4):
            for k in range(-1,10):
                if k==-1 and j in (0,3):continue
                c.circle(180+38*j,320+38*k,10,fill=int(k==[2,4,6,1][j]))
        if n==3:c.rect(158,383,22,26,stroke=0,fill=1)
        for i in range(5):
            for j in [0,1,2,3,4,6]:
                c.circle(180+j*36,1000+i*70,10,fill=int(j==2))
        c.restoreState();c.showPage()
    c.save()
    return dict(name='fixture.pdf',mimeType='application/pdf',buffer=buf.getvalue())

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(30000)
    p.on('dialog',lambda d:(print(d.message),d.accept()))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Recovery');p.check('#v81')
    for i,f in enumerate([form(True),form(False)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    assert p.evaluate("a.rows.length===4 && !held() && !a.rows[3].cells[0].held && a.profiles[0].evidence.length===3")
    # The first run should handle this page automatically. Simulate a saved legacy hold for retry.
    assert p.evaluate("a.rows[3].cells[0].score===1")
    p.evaluate("async()=>{a.rows[3].cells[0]={held:true,score:null,method:'Held'};await save();render()}")
    before=p.evaluate("JSON.stringify(a.rows.slice(0,3))")
    p.context.set_offline(True);p.reload()
    p.locator('nav button').nth(4).click()
    with p.expect_download() as diag:click('Download held-page diagnostics')
    import json
    report=json.loads(diag.value.path().read_text())['pages'][0]
    print(report.get('recovery'),report.get('method'))
    assert report['method']=='template' and not report.get('inspectionRequired')
    click('Close');click('Retry held pages');click('Keep previous result')
    p.wait_for_function('!busy && held()===1')
    click('Retry held pages');click('Accept reread')
    p.wait_for_function('!busy && !held() && !writing')
    assert p.evaluate("a.rows.length===4 && a.rows[3].cells[0].value==='2461' && a.rows[3].cells[0].score===1 && !pending().length")
    assert p.evaluate("JSON.stringify(a.rows.slice(0,3))")==before
    print('Four-sheet PDF, saved geometry, diagnostic replay, rejection and acceptance PASS')
    b.close()
