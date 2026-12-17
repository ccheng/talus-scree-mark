"""Local synthetic cross-reader benchmark. Run beside smoke.py with the same server."""
import os, base64, io
from playwright.sync_api import sync_playwright
from reportlab.pdfgen.canvas import Canvas

def pdf(kind, key, damaged=False):
    buf=io.BytesIO()
    c=Canvas(buf,pagesize=(612,741.36),invariant=1)
    for n in ([-1] if key else range(5 if damaged else 4)):
        c.saveState()
        c.translate(0,741.36)
        c.scale(612/1635,-612/1635)
        c.translate(max(n,0)*2,max(n,0))
        c.setLineWidth(2)
        for i in range(12):
            printed=kind=='printed' or (kind=='mixed' and i>=6)
            for j in range(4):
                x=170+360*(i//6)+j*(30 if printed else 42)
                y=320+46*(i%6)
                if n==3 and i>=6: continue # wrong layout
                c.circle(x,y,10,fill=int(j==(i+max(n,0))%4))
                if damaged and ((n==4 and i==4 and j==0) or (n==-1 and i==2 and j==2)):
                    c.line(x,y-9,x,y-19)
                if printed:
                    c.saveState()
                    c.translate(x,y);c.scale(1,-1);c.setFont('Helvetica-Bold',10)
                    c.drawCentredString(0,-3,'ABCD'[j]);c.restoreState()
        for j in range(4):
            for k in range(-1,10):
                if k==-1 and j in (0,3):continue
                c.circle(950+30*j,500+30*k,10,fill=int(k==[3,-1,7,1][j]))
        c.restoreState();c.showPage()
    c.save()
    return base64.b64encode(buf.getvalue()).decode()

run="""async ([v,k,s,include=false])=>{
 const file=b=>new File([Uint8Array.from(atob(b),x=>x.charCodeAt(0))],'synthetic.pdf',{type:'application/pdf'})
 const signal=AbortSignal.timeout(90000),records=new Map()
 const confirm=async({observations,template,batchReview})=>{
  if(template.items.length!==13||template.items.filter(i=>i.kind==='mc').length!==12)throw Error('incomplete layout')
  const answers={}
  for(const [i,o] of observations.entries()){
   if(o.review||o.rawText!==(i===12?'3.71':'ABCD'[i%4]))throw Error('key mismatch')
   answers[o.id]=o.rawText
  }
  if(batchReview.total===5){
   const held=batchReview.sheets.find(s=>s.page===5)
   if(!held?.recoveredPose||held.evidence!=='inspect')throw Error('Expected recovery hold '+JSON.stringify(batchReview.sheets.map(s=>[s.page,s.evidence])))
  }
  return {answers,batchConfirmed:true,excluded:new Set(),inspected:new Set(include?[5]:[])}
 }
 const args=[file(k),file(s),signal,()=>{},confirm]
 const {createScannerDiagnostics}=await import('../v73/src/scanner-diagnostics-d9jk2.js')
 const timer=setInterval(()=>{for(const b of document.querySelectorAll('dialog[open] button'))
   if(['Use these regions','Skip remaining'].includes(b.innerText))b.click()},100)
 try{
  const batch=v===81?await (await import('./profile81.js')).scanBatch({v81:true},...args,records,async()=>''):
   v===80?await (await import('./unified80.js')).unifiedBatch(...args,records,async()=>''):
   v===76?await (await import('./batch76.js')).collectiveBatch(...args,createScannerDiagnostics('cd7bd71671cdd47afe878712'),records):
   v===77?await (await import('./printed77.js')).printedBatch(...args,records):
   await (await import('./regions78.js')).regionalBatch(...args,records,async()=>'')
  if(include&&(!records.profile.restoredKey||!records.get(5)?.registration?.projected))throw Error('Missing recovery evidence')
  return batch.results.map(({grade:g})=>g?.status==='provisional'?g.items.map(i=>[i.raw,i.pending?null:i.points]):null)
 }catch(e){
  if(!/^(No |Layout pairing stopped|Incomplete |incomplete layout|key mismatch|Select a reader)/.test(e.message))throw e
  return e.message.split('.')[0]
 }finally{clearInterval(timer)}
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
    p=browser.new_page()
    p.goto('http://localhost:8765/desk/')
    p.wait_for_selector('article')
    p.evaluate('models()')
    failures=[]
    for kind in ('empty','printed','mixed'):
        key,stack=pdf(kind,True),pdf(kind,False)
        for v in (76,77,78,80,81):
            rows=p.evaluate(run,[v,key,stack])
            if isinstance(rows,str):
                print(kind,v,rows,flush=True)
                if v in (78,80,81) or (kind,v) in [('empty',76),('printed',77)]:failures.append((kind,v))
                continue
            assert len(rows)==4
            if rows[3] is not None: failures.append((kind,v,'wrong layout'))
            exact=correct=errors=0
            for n,row in enumerate(rows[:3]):
                if row is None:continue
                assert len(row)==13
                for i,(raw,score) in enumerate(row):
                    exact+=raw==('3.71' if i==12 else 'ABCD'[(i+n)%4])
                    if score is None:continue
                    if score==int(n==0 or i==12):correct+=1
                    else:errors+=1
            print(kind,v,'exact',exact,'correct',correct,'wrong',errors,'held/pending',39-correct-errors,'wrong form held',rows[3] is None,flush=True)
            if errors or ((v in (78,80,81) or (kind,v) in [('empty',76),('printed',77)]) and (exact,correct)!=(39,39)):
                failures.append((kind,v))
    key,stack=pdf('mixed',True,True),pdf('mixed',False,True)
    for version in (80,81):
      for include in (False,True):
        rows=p.evaluate(run,[version,key,stack,include])
        assert isinstance(rows,list) and rows[3] is None,rows
        assert rows[4]==(rows[0] if include else None) and rows[0] is not None
        print(version,'damaged key + page, inspection',include,'PASS')
    browser.close()
    assert not failures,failures
