"""Verify the offline visual audit with a double mark and an malformed numeric response."""
from smoke81 import source,os,sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':320,'height':844})
    p.set_default_timeout(80000)
    dialogs=[]
    p.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
    p.on('pageerror',lambda e:print(e.stack))
    p.goto('http://localhost:8782/desk/')
    def click(t):p.get_by_text(t,exact=True).first.click()
    click('Library');click('New assessment');p.fill('#title','Fresh');p.check('#v81')
    for i,f in enumerate([source(key=True),source(key=False,size=1,mc=["AB"]+list("BCDABCDABCD"),nr=(1,99,3,4))]):
        p.locator('.pdf').nth(i).set_input_files(f)
    p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
    p.locator('.recovered-key-agree input').check();click('Confirm key and mark')
    p.wait_for_function('a.next===1 && !busy')
    p.context.set_offline(True);p.reload();click('Overview')
    before=p.evaluate('JSON.stringify(a)')
    click('Reprocess assessment')
    p.wait_for_selector('#modal:has-text("Fresh run · results")')
    print(p.evaluate('freshReport.totals'))
    assert p.evaluate('freshReport.totals.uncertain===2')
    assert p.evaluate("freshReport.pages[0].audit.map(x=>x.code).join(',')==='multiple,format'")
    assert p.evaluate("!/(data:image|crop|cells|selected|writing.:\\[)/.test(JSON.stringify(freshReport.diagnostics))")
    p.locator('button:has-text("Visual recognition audit")').click()
    p.wait_for_selector('#cards14 section')
    assert p.locator('#cards14 section').count()==2
    assert p.locator('#cards14 circle').count()==2*(4+42)
    assert p.locator('.values div').count()==46
    p.locator('#cards14 summary').first.click()
    assert p.evaluate("freshReport.pages[0].audit[0].cells.slice(0,2).every(c=>c.ink>.52)")
    assert p.evaluate("document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+1")
    p.uncheck('#rings14');assert not p.locator('#cards14 circle').first.is_visible()
    p.check('#rings14')
    p.select_option('#group14','kind');p.select_option('#group14','code')
    assert p.locator('#cards14 h3').count()==2
    with p.expect_popup() as popup:click('Print / Save PDF')
    w=popup.value
    w.wait_for_selector('.values')
    assert w.locator('.values div').count()==46
    assert w.evaluate("Array.from(document.images).every(i=>i.naturalWidth>0)")
    pdf=w.pdf()
    assert len(pdf)>10000
    import re
    assert len(re.findall(rb'/Type /Page\b',pdf))<=2
    w.close()
    # A position-related NR card must survive pagination, including its
    # last digit and exact failure reason. Use only the synthetic fixture.
    p.evaluate("""()=>{const page=freshReport.pages[0],nr=page.audit.find(a=>a.kind==='NR'),a=structuredClone(nr);a.id='NR-position-test';a.code='position';a.reasons=['Synthetic position test: displaced landmark'];a.cells.at(-1).issue='Last digit geometry test';page.audit.push(a)}""")
    click('Back to results');p.locator('button:has-text("Visual recognition audit")').click();p.wait_for_selector('#cards14 section')
    p.select_option('#group14','paper')
    p.select_option('#group14','code')
    assert p.locator('#cards14 section').count()==3
    with p.expect_popup() as popup2:click('Print / Save PDF')
    w=popup2.value
    w.wait_for_selector('.values')
    pdf=w.pdf()
    import subprocess
    extracted=subprocess.run(['pdftotext','-','-'],input=pdf,stdout=subprocess.PIPE,check=True).stdout.decode()
    assert 'NR-position-test' in extracted and 'Last digit geometry test' in ' '.join(extracted.split())
    w.close()
    click('Back to results');click('Close')
    assert p.evaluate('JSON.stringify(a)')==before
    print('Private offline audit, two types, geometry, ink, grouping and printable measurements PASS')
    b.close()
