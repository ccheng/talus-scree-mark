"""Real pinned model preflight; clean, offline, evicted and worker-failure cases."""
import os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
blocked=threading.Event()
class TestServer(SimpleHTTPRequestHandler):
 def do_GET(self):
  if blocked.is_set():
   self.send_error(503,'Simulated origin unavailable')
   return
  super().do_GET()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',8783),partial(TestServer,directory=os.environ['QUALIFICATION_ROOT']))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 for name in ('chromium','webkit'):
  browser=getattr(pw,name).launch()
  for fallback in (False,True):
   ctx=browser.new_context()
   if fallback:ctx.add_init_script("window.Worker=new Proxy(Worker,{construct(T,a){if(String(a[0]).endsWith('/glyph-worker.js'))throw Error('simulated worker unavailable');return Reflect.construct(T,a)}})")
   p=ctx.new_page()
   p.goto('http://localhost:8783/qualification/')
   code="async()=>{const m=await import('./models.js');return await m.ensureModelRelease(new AbortController().signal)}"
   route=p.evaluate(code)
   print(name,'cold',fallback,route,flush=True)
   assert route in ('worker','main-thread') and (not fallback or route=='main-thread')
   if name=='chromium':ctx.set_offline(True)
   blocked.set()
   p.reload(wait_until='load')
   assert p.evaluate(code)==route
   # Exercise fresh imports and inference, not only a surviving in-memory session.
   print(name,'origin unavailable reload/inference passed',route,flush=True)
   blocked.clear()
   if name=='chromium':ctx.set_offline(False)
   p.evaluate("""async()=>{const {releaseId}=await import('../v73/precache.generated.js');const base=new URL('../v73/',location.href);const c=await caches.open('scree-mark-shell:'+base.href+':'+releaseId);await c.delete(new URL('assets/tiny-ocr/dict.json',base).href)}""")
   assert p.evaluate(code)==route
   print(name,'evicted model repaired',route,flush=True)
   ctx.close()
  browser.close()
