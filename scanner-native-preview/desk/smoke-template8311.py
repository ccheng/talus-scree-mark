"""Offline print disagreement with matching geometry and synthetic reference windows."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(25000)
    p.on('dialog',lambda d:(print(d.message),d.accept()))
    p.on('pageerror',lambda e:print(e.stack))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Print test');p.check('#v81')
    for i,f in enumerate([source(key=True,numbers=True),source(key=False,numbers=True)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    assert p.evaluate("a.profiles[0].evidence.length===3 && !held()")
    p.context.set_offline(True)
    # Obsolete peer bitmaps cannot override the confirmed stack.
    for count in (7,0):
        p.evaluate("""async count=>{
          a.profiles[0].peers=Array(3).fill(Array.from({length:12},(_,i)=>Array.from({length:336},(_,k)=>Number(k%24<(i<count?6:3)))))
          a.rows[0].cells[0]={held:true,score:null,method:'Held',holdReason:'Check the printed version'}
          await save();render()
        }""",count)
        p.locator('nav button').nth(4).click()
        click('Retry held pages')
        p.wait_for_selector('#version83')
        assert p.get_by_text('Accept reread',exact=True).is_disabled()
        click('Keep previous result')
        p.wait_for_function("!busy && held()===1")
        click('Retry held pages');p.check('#version83');click('Accept reread')
        p.wait_for_function('!busy && !held()')
        assert p.evaluate('a.rows.length===3 && a.rows[0].cells[0].score===1')
    print('Offline legacy version hold, rejection and explicit verification PASS')
    b.close()
