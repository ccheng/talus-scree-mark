from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.set_default_timeout(20000)
    p.on('dialog',lambda d:d.accept('Test' if d.type=='prompt' else None))
    p.on('pageerror',lambda e:print('ERROR',e))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    import json
    key=source(key=True)
    student=source(key=False,size=1)
    import fitz
    doc=fitz.open(stream=student['buffer'],filetype='pdf')
    doc[0].draw_rect((0,0,612,741),fill=(1,))
    student['buffer']=doc.tobytes()
    click('Library');click('New assessment');p.fill('#title','MC test');p.check('#v81')
    for i,f in enumerate([key,student]):p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.wait_for_function("!busy && scanReport()?.status==='Stopped'")
    p.reload()
    with p.expect_download() as d:click('Download diagnostics')
    data=json.loads(d.value.path().read_text())
    assert data['registered']==0 and data['pages'][0]['failure']
    assert 'MC test' not in str(data) and '3.71' not in str(data)
    print('zero registration diagnostics PASS')
    b.close()
