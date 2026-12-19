"""Local synthetic cross-reader benchmark. Run beside smoke.py with the same server."""
import os, base64, io
from playwright.sync_api import sync_playwright
from reportlab.pdfgen.canvas import Canvas

def pdf(kind, key, damaged=False, blank=False, size=3, nr=(3,-1,7,1), mc=None, heading=False, stroke=False, numbers=False,light=False):
    buf=io.BytesIO()
    c=Canvas(buf,pagesize=(612,741.36),invariant=1)
    for n in ([-1] if key else range(5 if damaged else size)):
        c.saveState()
        c.translate(0,741.36)
        c.scale(612/1635,-612/1635)
        c.translate(max(n,0)*2,max(n,0))
        c.setLineWidth(2)
        if heading:
            for j in range(4):
                x=200+42*j
                c.circle(x,100,10)
                c.line(x+15,92,x+15,108)
        for i in range(12):
            printed=kind=='printed' or (kind=='mixed' and i>=6)
            for j in range(4):
                x=170+360*(i//6)+j*(30 if printed else 42)
                y=320+46*(i%6)
                if numbers and j==0:c.rect(x-36,y-6,5,12,stroke=0,fill=1)
                if n==3 and i>=6: continue # wrong layout
                if light and printed and not key:c.setFillGray(.64)
                c.circle(x,y,10,fill=int(not blank and (chr(65+j) in mc[i] if mc else j==(i+max(n,0))%4)))
                c.setFillGray(0)
                if damaged and ((n==4 and i==4 and j==0) or (n==-1 and i==2 and j==2)):
                    c.line(x,y-9,x,y-19)
                if printed:
                    c.saveState()
                    c.translate(x,y);c.scale(1,-1);c.setFont('Helvetica-Bold',10)
                    c.drawCentredString(0,-3,'ABCD'[j]);c.restoreState()
        for j in range(4):
            for k in range(-1,10):
                if k==-1 and j in (0,3):continue
                if light and not key:c.setFillGray(.64)
                c.circle(950+30*j,500+30*k,10,fill=int(not blank and k==nr[j]))
                c.setFillGray(0)
        if stroke:
            c.line(950,590,927,590)
        c.restoreState();c.showPage()
    c.save()
    return base64.b64encode(buf.getvalue()).decode()

def source(**args):
    return dict(name='form.pdf',mimeType='application/pdf',buffer=base64.b64decode(pdf('mixed',**args)))
if __name__=="__main__":
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e:print('ERROR',e))
    p.on('dialog',lambda d:(print(d.message),d.accept('Test' if d.type=='prompt' else None)))
    p.goto('http://localhost:8765/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    def upload(t,file):
        with p.expect_file_chooser() as fc:click(t)
        fc.value.set_files(file)
    def verify():
        p.locator('.recovered-key-agree input').check()
        click('Save verified key')
        p.wait_for_function('a.v81 && a.qs.length===13 && !busy')
    key=source(key=True)
    blank=source(key=True,blank=True)
    for mode in ['blank','both','key']:
        click('Library');click('New assessment');click('Prepare profile without students')
        p.fill('#profileTitle',mode)
        if mode!='key':p.locator('#blank81').set_input_files(blank)
        if mode!='blank':p.locator('#key81').set_input_files(key)
        click('Inspect layout');click('Use these regions')
        if mode=='blank':
            upload('Attach key',key)
        verify()
        p.wait_for_function('a.title==="'+mode+'"')
        print(mode,'verified')
    p.context.set_offline(True);p.reload()
    upload('Add submission',source(key=False,size=1))
    p.check('#verified');p.locator('#modal button.primary').click()
    p.wait_for_function('a.rows.length===1')
    before=p.evaluate('JSON.parse(JSON.stringify(a.rows[0]))')
    assert all(c['score']==1 for c in before['cells'])
    click('Overview')
    upload('Append class stack',source(key=False,size=4))
    p.wait_for_function('!busy && !document.querySelector("#modal").open')
    assert p.evaluate('a.rows.length===1')
    upload('Append class stack',source(key=False))
    p.check('#approve81');click('Append papers')
    p.wait_for_function('a.rows.length===4')
    assert p.evaluate('JSON.parse(JSON.stringify(a.rows[0]))')==before
    assert p.evaluate('a.profiles[0].evidence.length===3 && a.profiles[0].pool.length>0')
    print('offline append, duplicate filtering, rejection and prior grades PASS')
    with p.expect_download() as d:click('Back up')
    click('Library')
    with p.expect_file_chooser() as fc:click('Restore backup')
    fc.value.set_files(dict(name='profile.scree',mimeType='application/octet-stream',buffer=d.value.path().read_bytes()))
    p.wait_for_function("a.title.includes('restored')")
    assert p.evaluate('JSON.parse(JSON.stringify(a.rows[0]))')==before
    assert p.evaluate('a.profiles[0].evidence.length===3')
    p.evaluate('student(0)')
    upload('Replace page 1',source(key=False,size=1))
    p.check('#verified');click('Accept replacement')
    p.wait_for_function('a.rows[0].previous!==undefined')
    print('backup restore and replacement PASS')
    click('Library');click('New assessment');p.fill('#title','One')
    p.check('#v81')
    for i,f in enumerate([key,source(key=False,size=1)]):p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    click('Inspect page')
    p.locator('dialog[open]').last.locator('input[type=checkbox]').last.check()
    click('Confirm key and mark')
    p.wait_for_function('a.title==="One" && a.next===1')
    assert p.evaluate('a.profiles[0].revision===81 && a.profiles[0].evidence.length===1 && a.rows[0].cells.length===13 && a.rows[0].cells.every(c=>c.score===1)')
    print('one key plus one student PASS')
    b.close()
