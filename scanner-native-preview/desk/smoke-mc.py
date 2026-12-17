from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.set_default_timeout(20000)
    p.on('dialog',lambda d:d.accept('Test' if d.type=='prompt' else None))
    p.on('pageerror',lambda e:print('ERROR',e))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    key=source(key=True,mc=['AC']*12)
    student=source(key=False,size=1,mc=['AC','A','ABC','C','B','']*2)
    click('Library');click('New assessment');p.fill('#title','MC test');p.check('#v81')
    for i,f in enumerate([key,student]):p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    click('Inspect page')
    for i in range(12):
        rule=p.get_by_label(f'MC{i+1} marking rule',exact=True)
        assert rule.input_value()=='single'
        assert p.get_by_label(f'MC{i+1} key',exact=True).input_value()=='AC'
        rule.select_option('all' if i%6<3 else 'any')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    print(p.evaluate('a.rows[0].cells.map(c=>[c.value,c.score])'))
    assert p.evaluate('a.rows[0].cells.map(c=>c.score)')==[1,0,0,1,0,0]*2+[1]
    click('Setup');click('All selected')
    p.locator('#mcRule select').select_option('any');click('Save and recheck')
    assert p.evaluate("a.qs[0].mcMode==='any'")
    p.evaluate("inspect(0,0)");p.fill('#answer','C');click('Confirm')
    assert p.evaluate("a.rows[0].cells[0].score===1")
    p.context.set_offline(True);p.reload();click('Overview')
    with p.expect_file_chooser() as fc:click('Add submission')
    fc.value.set_files(source(key=False,size=1,mc=['AC','A','ABC','AC','AB','C']*2))
    p.check('#verified');p.locator('#modal button.primary').click()
    p.wait_for_function('a.rows.length===2')
    assert p.evaluate('a.rows[1].cells.map(c=>c.score)')==[1,0,0,1,0,1]*2+[1]
    print('empty and printed MC, setup, corrections, offline additions PASS')
    b.close()
