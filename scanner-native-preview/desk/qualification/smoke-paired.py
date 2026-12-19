"""Synthetic browser check. Serve the generated preview at localhost:8782.
The full original app is mounted at /desk; /qualification is read-only.
Use only synthetic source fixtures."""
import sys,os,json
from urllib.parse import urlsplit
from pathlib import Path
sys.path.insert(0,os.environ['FIXTURE_DESK'])
from smoke81 import source,sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844});p.set_default_timeout(90000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 p.goto('http://localhost:8782/desk/')
 def click(t):p.get_by_text(t,exact=True).first.click()
 click('Library');click('New assessment');p.fill('#title','Paired synthetic');p.check('#v81')
 for i,f in enumerate([source(key=True),source(key=False,size=4)]):p.locator('.pdf').nth(i).set_input_files(f)
 p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
 p.locator('.recovered-key-agree input').check();click('Confirm key and mark');p.wait_for_function('a.next===1 && !busy')
 p.evaluate("""async()=>{a.rows[0].cells[0]={score:0,method:'Teacher override'};a.rows[0].name='Synthetic confirmed';await save()}""")
 snap=p.evaluate("""async()=>({work:JSON.stringify(await tx(w=>w.get(a.id),'readonly')),files:Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b))),id:a.id})""")
 
 requests=[]
 p.context.on('request',lambda r: requests.append((r.method,r.url,r.post_data)))
 p.goto('http://localhost:8782/qualification/')
 # Reproduce the actual missing-meta failure in the prior diagnostic.
 failure=p.evaluate("""async()=>{const {startGlyphResearch}=await import('../v73/src/scanner-glyph-ocr-client-v19.js');const meta=document.querySelector('meta[name=scree-release]');meta.remove();try{startGlyphResearch(new AbortController().signal);return 'unexpected success'}catch(e){return e.message}finally{document.head.append(meta)}}""")
 assert failure=='Local glyph model release unavailable',failure
 # The new Run preflight invokes the existing glyph worker with a synthetic
 # blank crop; Complete can only be reached if that actual inference succeeds.
 p.select_option('#pick',label='Paired synthetic')
 click('Run both versions');p.wait_for_function("document.querySelector('#status').textContent.startsWith('Complete')||document.querySelector('#status').textContent.startsWith('Stopped')")
 print(p.locator('#status').inner_text());print(p.locator('#out').inner_text()[:1500]);assert p.locator('#status').inner_text().startswith('Complete')
 counts=dict(p.locator('#out table').first.locator('tr').evaluate_all("rows=>rows.map(r=>[r.cells[0].textContent,Number(r.cells[1].textContent)])"))
 assert counts['total']==52 and counts['automaticBefore']==39 and counts['automaticAfter']==39,counts
 click('Verify all responses')
 p.locator('#changes input').first.fill('A')
 p.locator('#changes .verify').first.click()
 with p.expect_download() as d: click('Save shareable counts only')
 report=json.loads(d.value.path().read_text())
 assert set(report)=={'schema','baseline','candidate','counts','verification','changedResponseVerification','handwriting'}
 assert report['counts']==counts and report['verification']['checked']==1
 assert report['verification']['beforeCorrect']==report['verification']['afterCorrect']==1
 assert all(m=='GET' and urlsplit(u).hostname=='localhost' and not body for m,u,body in requests),requests
 verify=p.evaluate("""async id=>{const d=await new Promise((ok,no)=>{const r=indexedDB.open('scree-assessment-desk-83');r.onsuccess=()=>ok(r.result);r.onerror=no});async function get(s){return await new Promise((ok,no)=>{const r=d.transaction(s,'readonly').objectStore(s).get(id);r.onsuccess=()=>ok(r.result);r.onerror=no})};return {work:JSON.stringify(await get('work')),files:Array.from(await get('files'),b=>Array.from(new Uint8Array(b)))}}""",snap['id'])
 assert verify['work']==snap['work'] and verify['files']==snap['files']
 assert not errors,errors
 print('Paired browser run, shareable counts, local-only GET requests, source bytes and saved marking unchanged: PASS')
 b.close()
