"""Independent generated public handwriting fixtures. Never import private data."""
import io,os,json,hashlib
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
from sklearn.datasets import load_digits
from PIL import Image
from playwright.sync_api import sync_playwright
data=load_digits()
words=['1234','5721','643 ','9081']
# Fixed, predeclared public digit examples, four independently composed responses.
def source(key):
 b=io.BytesIO();c=Canvas(b,pagesize=(612,741.36),invariant=1)
 for n,word in ([(-1,'1234')] if key else enumerate(words)):
  c.saveState();c.translate(0,741.36);c.scale(612/1635,-612/1635);c.translate(max(n,0)*2,max(n,0));c.setLineWidth(2)
  for i in range(12):
   printed=i>=6
   for j in range(4):
    x=170+360*(i//6)+j*(30 if printed else 42);y=320+46*(i%6)
    c.circle(x,y,10,fill=int(j==(i+max(n,0))%4))
    if printed:
     c.saveState();c.translate(x,y);c.scale(1,-1);c.setFont('Helvetica-Bold',10);c.drawCentredString(0,-3,'ABCD'[j]);c.restoreState()
  for j,v in enumerate(word):
   x=950+30*j
   c.rect(x-15,375,30,48,fill=0)
   if v!=' ':
    indices=[i for i in range(1500,len(data.target)) if data.target[i]==int(v)]
    im=Image.fromarray((255-data.images[indices[(max(n,0)*4+j)%len(indices)]]*255/16).astype('uint8'),'L').resize((24,32),Image.Resampling.BICUBIC)
    c.saveState();c.translate(x-12,415);c.scale(1,-1);c.drawImage(ImageReader(im),0,0,width=24,height=32);c.restoreState()
   for k in range(-1,10):
    if k==-1 and j in (0,3):continue
    # Case 2 has a genuine second OMR mark; case 3 has a trailing blank;
    # case 4 has a valid but contradictory marked digit.
    fill=v!=' ' and k==int(v) if v!=' ' else False
    if n==1 and j==1 and k==3:fill=True
    if n==3 and j==0:fill=k==3
    c.circle(x,500+30*k,10,fill=int(fill))
  c.restoreState();c.showPage()
 c.save();return dict(name='synthetic.pdf',mimeType='application/pdf',buffer=b.getvalue())
with sync_playwright() as pw:
 name=os.environ.get('BROWSER','chromium')
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox']) if name=='chromium' else pw.webkit.launch()
 p=b.new_page(viewport={'width':390,'height':844});p.set_default_timeout(180000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto('http://localhost:8782/desk/')
 def click(t):p.get_by_text(t,exact=True).first.click()
 click('Library');click('New assessment');p.fill('#title','Public digit fixture');p.check('#v81')
 for i,f in enumerate([source(True),source(False)]):p.locator('.pdf').nth(i).set_input_files(f)
 p.check('#order');click('Save inputs');click('Mark stack 1');click('Use these regions')
 p.locator('.recovered-key-agree input').check();click('Confirm key and mark');p.wait_for_function('a.next===1 && !busy',timeout=180000)
 snap=p.evaluate("""async()=>({work:JSON.stringify(await tx(w=>w.get(a.id),'readonly')),files:Array.from(await allFiles(a.id),b=>Array.from(new Uint8Array(b))),id:a.id})""")
 if os.environ.get('BATCH_FAULT'):
  p.add_init_script(r"""window.Worker=new Proxy(Worker,{construct(T,a){const w=Reflect.construct(T,a),url=String(a[0]),send=w.postMessage.bind(w);w.postMessage=(m,...transfer)=>{const status=document.querySelector('#status')?.textContent||'';if(/^Reading [2-9] \/ /.test(status)&&(url.endsWith('/glyph-worker.js')||url.endsWith('/worker-d9jk2.js')&&m.type==='read-key-handwriting'))throw Error('Synthetic post-first-page worker failure');return send(m,...transfer)};return w}})""")
 p.goto('http://localhost:8782/'+os.environ.get('QUALIFICATION_PATH','qualification')+'/');p.select_option('#pick',label='Public digit fixture')
 requests=[];p.context.on('request',lambda r:requests.append((r.method,r.url,r.post_data)))
 click('Run comparison');p.wait_for_function("document.querySelector('#status').textContent.startsWith('Complete')||document.querySelector('#status').textContent.startsWith('Stopped')",timeout=240000)
 print(p.locator('#status').inner_text());assert p.locator('#status').inner_text().startswith('Complete')
 if os.environ.get('BATCH_FAULT') and not os.environ.get('EXPECT_OLD_FAILURE'):assert 'recoveries: 1' in p.locator('#status').inner_text()
 with p.expect_download() as d:click('Save private NR audit')
 report=json.loads(d.value.path().read_text());rows=report['rows'];assert len(rows)==4,len(rows)
 if os.environ.get('EXPECT_OLD_FAILURE'):
  a=report['summary']['acquisition'];print('NEGATIVE CONTROL previous preview',json.dumps(a));assert a['withCnn']==a['withTiny']==1 and a['completeFrames']==4,a
  b.close();raise SystemExit(0)
 # Ground truth comes from generation, not the key. Assess individually.
 from urllib.parse import urlsplit
 assert all(m=='GET' and urlsplit(u).hostname=='localhost' and not body for m,u,body in requests),requests
 stats={k:dict(total=4,automatic=0,correct=0,incorrect=0,ambiguousAutomatic=0) for k in ['omr','hand','before','combined']}
 for r in rows:
  i=r['paper']-1
  print('synthetic',i+1,'acq',r['acquisition'],'modes',r['modes'])
  for k,x in r['modes'].items():
   if x['status']!='automatic':continue
   stats[k]['automatic']+=1
   # Hand written reference independent; bubble reference has a deliberate discrepancy in row 4;
   # competing marks in row 2 and cross-modal contradiction in row 4 must not auto-resolve.
   ref=words[i] if k=='hand' or i<3 else '3081' if k=='omr' else None
   if ref is None or i==1 and k!='hand':stats[k]['ambiguousAutomatic']+=1
   else:
    correct=x['value']==ref
    stats[k]['correct']+=int(correct);stats[k]['incorrect']+=int(not correct)
 print('INDEPENDENT PUBLIC FIXTURE METRICS',json.dumps(stats))
 print('ACQUISITION',json.dumps(report['summary']['acquisition']))
 assert report['summary']['acquisition']['withCnn']==4 and report['summary']['acquisition']['withTiny']==4,'No actual OCR evidence'
 assert stats['hand']['correct']>=1 and stats['hand']['incorrect']==0,'No correct positive handwriting-only result'
 assert stats['omr']['incorrect']==0 and stats['combined']['incorrect']==0,'Wrong unambiguous synthetic transcription'
 assert rows[1]['modes']['combined']['status']!='automatic','Multiple marks resolved'
 # Reuse actual acquired handwriting evidence in a separately declared
 # intervention: make one bubble position uncertain without changing OCR.
 positive=next(r for r in rows if r['modes']['hand']['status']=='automatic')
 evidence=positive['handwritingEvidence'];word=positive['modes']['hand']['value']
 fused=p.evaluate("""async ({evidence,word})=>{const {selectNR}=await import('./candidate/nr-order.js');const slots=[...word].map(value=>({value}));slots[0]={reason:'uncertain',fractions:Array(11).fill(.02)};return selectNR({reason:'uncertain',slots,hand:evidence})}""",{'evidence':evidence,'word':word})
 assert fused.get('value')==word and fused['sources'][0]=='OCR',fused
 print('PASS: actual acquired handwriting resolves one synthetic uncertain OMR position; other positions retained')

 # Test reference recording and sanitized report.
 click('Show all NR responses') if p.get_by_text('Show all NR responses',exact=True).count() else None
 with p.expect_download() as d:click('Save shareable counts only')
 s=json.loads(d.value.path().read_text());assert set(s)=={'schema','baseline','candidate','modelPages','modelRelease','all','nr','acquisition','changes','changesFromPrior'}
 verify=p.evaluate("""async id=>{const d=await new Promise((ok,no)=>{const r=indexedDB.open('scree-assessment-desk-83');r.onsuccess=()=>ok(r.result);r.onerror=no});async function get(s){return await new Promise((ok,no)=>{const r=d.transaction(s,'readonly').objectStore(s).get(id);r.onsuccess=()=>ok(r.result);r.onerror=no})};return {work:JSON.stringify(await get('work')),files:Array.from(await get('files'),b=>Array.from(new Uint8Array(b)))}}""",snap['id'])
 assert verify['work']==snap['work'] and verify['files']==snap['files']
 assert not errors,errors
 print('PASS: real local OCR calls, three modality metrics, unchanged assessment/source, no network submissions')
 b.close()
