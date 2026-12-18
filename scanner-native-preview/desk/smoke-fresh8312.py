"""Fresh offline scan ignores old decisions and evidence. The work and sources are read-only."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(80000)
    dialogs=[]
    p.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
    p.on('pageerror',lambda e:print(e.stack))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Fresh');p.check('#v81')
    for i,f in enumerate([source(key=True),source(key=False,size=4)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    p.evaluate("""async()=>{
     a.rows[0].cells[0]={score:0,method:'Teacher override'}
     a.rows[1].cells[0]={held:true,score:null}
     a.rows[0].name='Confirmed';a.rows[0].check=false
     for(const sample of a.profiles[0].evidence)for(const pt of sample.points)pt.x+=200
     a.profiles[0].peers=Array(3).fill(Array(12).fill(Array.from({length:336},(_,k)=>Number(k<35))))
     await save();render()
    }""")
    p.context.set_offline(True);p.reload();click('Overview')
    before=p.evaluate("JSON.stringify(a)")
    files=p.evaluate("async()=>Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b)))")
    dialogs.clear()
    for n in [1,2]:
        click('Reprocess assessment')
        p.wait_for_selector('#modal:has-text("Fresh run · results")')
        totals=p.evaluate('freshReport.totals')
        print(totals)
        assert totals['pages']==4 and totals['automatic']==3 and totals['blocked']==1
        assert totals['marked']+totals['pending']==39 and totals['withheld']==13
        assert totals['disagreements']==1 and totals['compared']==1
        assert p.evaluate('freshReport.history.length')==n
        assert not dialogs
        assert p.evaluate('JSON.stringify(a)')==before
        assert p.evaluate("async()=>JSON.stringify(await tx(w=>w.get(a.id),'readonly'))")==before
        assert p.evaluate("async()=>Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b)))")==files
        click('View scan');click('Back to results');click('Close')
    click('Reprocess assessment');click('Close')
    p.wait_for_function('!busy')
    assert p.evaluate('JSON.stringify(a)')==before
    print('Offline fresh runs, comparison, scan review, cancellation and originals PASS')
    b.close()
