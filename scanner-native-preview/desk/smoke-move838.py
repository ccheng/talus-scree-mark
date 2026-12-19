"""Exercise a recovered NR page moved between identical layouts with different keys."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(35000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept('B' if d.type=='prompt' else None))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    def mark(key,student,version):
        p.check('#v81')
        for i,f in enumerate([key,student]):
            p.locator('.pdf').nth(i).set_input_files(f)
        p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
        p.get_by_text('Confirm assessment · Version '+version,exact=True).wait_for()
        click('Inspect page')
        if p.locator('[aria-label="Student page"] option').first.inner_text().find('held')>=0:click('I checked this page against the key. Include it')
        p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
        p.wait_for_function('a.next===1 && !busy')
    click('Library');click('New assessment');p.fill('#title','Synthetic transfer')
    mark(source(key=True),source(key=False,size=1),'A')
    p.evaluate('addVersion()')
    mark(source(key=True,mc=list("BBCDABCDABCD")),source(key=False,size=1,stroke=True),'B')
    assert p.evaluate("a.qs[0].key==='B' && a.rows[0].cells[0].score===0 && !held()")
    p.context.set_offline(True)
    p.evaluate("""async()=>{a.rows[0].cells[1]={score:0,method:'Teacher override'};await save()}""")
    def move():
        p.evaluate('student(0)');click('Change version');click('Version A')
        p.wait_for_selector('.moveCheck')
        assert p.get_by_text('Confirm move',exact=True).is_disabled()
        assert 'orange rings' in p.locator('#proof').inner_text()
        click('View destination key · Page 1')
        p.wait_for_selector('#proof details canvas')
    move()
    p.locator('#modal .push').click()
    assert p.evaluate("label(a)==='B' && a.rows.length===1 && a.others[0].rows.length===1")
    move()
    p.check('.moveCheck');click('Confirm move')
    p.wait_for_function("label(a)==='A' && a.rows.length===2 && !writing")
    assert p.evaluate("""a.rows[1].cells[0].score===1 && a.others[0].rows.length===0 &&
      a.others[0].bin[0].cells[1].method==='Teacher override' && a.rows[1].refs[0][0]===3""")
    p.reload();p.wait_for_function("a?.rows.length===2")
    assert p.evaluate("a.others[0].bin.length===1 && !held()")
    assert not errors,errors
    print('Recovered version transfer, cancellation, offline key, correct regrade and original decision retention PASS')
    b.close()
