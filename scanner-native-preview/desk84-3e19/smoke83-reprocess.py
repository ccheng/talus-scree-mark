"""Real V82 synthetic backup restored and reread in V83, including offline repeat."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.set_default_timeout(45000)
    p.on('dialog',lambda d:(print('dialog:',d.message,flush=True),d.accept()))
    p.on('pageerror',lambda e:print('ERROR',e,flush=True))
    p.goto('http://localhost:8782/desk82/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Migration');p.check('#v81')
    for i,f in enumerate([source(key=True),source(key=False,size=1)]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    click('Inspect page');p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    # Teacher decision and stale review (simulated old read) on a genuine V82 record.
    p.evaluate("""async()=>{a.rows[0].check=false;a.rows[0].name='Synthetic confirmed';
    a.qs[0].module='DS1';a.qs[0].outcome='O2';a.qs[0].level='EX';
    a.rows[0].cells[0]={...a.rows[0].cells[0],score:0,method:'Teacher override',before:{...a.rows[0].cells[0]}};
    a.rows[0].cells[1].score=null;a.rows[0].cells[1].unresolved=true;
    await save();render()}""")
    with p.expect_download() as d:click('Back up')
    backup=d.value.path().read_bytes()
    print('V82 backup produced',flush=True)
    p.goto('http://localhost:8782/desk/')
    click('Library')
    with p.expect_file_chooser() as fc:click('Restore backup')
    fc.value.set_files(dict(name='migration.scree',mimeType='application/octet-stream',buffer=backup))
    p.wait_for_function("a.title.includes('restored')")
    before=p.evaluate("JSON.stringify(a.qs)")
    files=p.evaluate("async()=>Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b)))")
    snapshot=p.evaluate("JSON.stringify(a)")
    assert p.evaluate("pending().length===1")
    click('Reprocess stack 1')
    p.wait_for_function("!busy && a.log.at(-1).text.startsWith('Reprocessed')",timeout=120000)
    assert p.evaluate("a.rows.length===1&&a.rows[0].cells.length===a.qs.length&&a.rows[0].cells[0].score===0&&a.rows[0].cells[0].method==='Teacher override'&&a.rows[0].name==='Synthetic confirmed'&&pending().length===0")
    assert p.evaluate("JSON.stringify(a.qs)")==before
    assert p.evaluate("async()=>Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b)))")==files
    print('V82 migration, actual PDF reread, confirmed key and teacher override preserved',flush=True)
    p.context.set_offline(True)
    p.reload()
    p.wait_for_selector('button:has-text("Reprocess assessment")')
    click('Reprocess assessment')
    p.wait_for_function("!busy && a.log.filter(l=>l.text.startsWith('Reprocessed')).length===2",timeout=120000)
    assert p.evaluate("a.rows.length===1&&a.rows[0].cells.length===a.qs.length&&pending().length===0")
    assert p.evaluate("JSON.stringify(a.qs)")==before
    assert p.evaluate("async()=>Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b)))")==files
    print('Offline repeated reprocessing: no duplicate papers or reviews; source bytes identical',flush=True)
    # Formerly held pages require confirmation; rejecting the proposal changes nothing.
    p.evaluate("""async()=>{a.rows[0].cells[2]={held:true,score:null,method:'Held'};await save();render()}""")
    click('Reprocess stack 1');click('Keep previous result')
    p.wait_for_function("!busy")
    assert p.evaluate("a.rows[0].cells[2].held&&a.rows[0].cells[2].score===null")
    click('Reprocess stack 1');click('Accept reread')
    p.wait_for_function("!busy && !a.rows[0].cells[2].held")
    assert p.evaluate("a.rows[0].cells[0].score===0&&a.rows.length===1&&pending().length===0")
    print('Held-page rejection and acceptance PASS',flush=True)
    b.close()
