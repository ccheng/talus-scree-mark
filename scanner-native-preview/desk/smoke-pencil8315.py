"""Independent synthetic PDF with grey filled bubbles in the printed MC and NR areas."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(70000)
    p.on('dialog',lambda d:d.accept())
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Pencil fixture');p.check('#v81')
    for i,f in enumerate([source(key=True),source(key=False,size=3,light=True)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    print(p.evaluate('a.rows.map(r=>r.cells.map(c=>[c.value,c.score,c.method]))'))
    assert p.evaluate("a.rows.every((r,i)=>r.cells.every((c,j)=>!c.held&&c.score===Number(j===12||i===0)))")
    p.context.set_offline(True);p.reload();click('Overview')
    before=p.evaluate('JSON.stringify(a)')
    click('Reprocess assessment')
    p.wait_for_selector('#modal:has-text("Fresh run · results")')
    print(p.evaluate('freshReport.totals'))
    print(p.evaluate('freshReport.diagnostics.recovered'))
    assert p.evaluate('freshReport.totals.marked===39 && freshReport.totals.automatic===3')
    assert p.evaluate('freshReport.diagnostics.recovered.MC>=12 && freshReport.diagnostics.recovered.NR===3')
    assert p.evaluate('JSON.stringify(a)')==before
    b.close()
