from playwright.sync_api import sync_playwright
from pathlib import Path
import os, tempfile, threading, functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler

# DESK8317 points to an unmodified V83.17 desk checkout. Only temporary links change.
class UpdateServer(SimpleHTTPRequestHandler):
    interrupted=False
    def do_GET(self):
        if self.interrupted and self.path=='/desk/unified80.js?release=8318a':
            self.send_error(503)
            return
        super().do_GET()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    path=Path(tmp)/'desk'
    path.symlink_to(Path(os.environ['DESK8317']).resolve())
    (Path(tmp)/'v73').symlink_to((Path.cwd().parent/'v73').resolve())
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(UpdateServer,directory=tmp))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
    p=b.new_page()
    p.goto(f'http://127.0.0.1:{server.server_port}/desk/')
    p.wait_for_function('a?.qs.length>0')
    assert '83.17' in p.title()
    p.evaluate('async()=>{await navigator.serviceWorker.ready; await models(); a.title="Persistence fixture";await save()}')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    path.unlink()
    path.symlink_to(Path.cwd())
    UpdateServer.interrupted=True
    p.reload()
    p.wait_for_selector('main:has-text("The reader update did not finish")',timeout=55000)
    assert p.evaluate('!a && !db')
    UpdateServer.interrupted=False
    p.reload()
    p.wait_for_function('a?.title==="Persistence fixture"')
    assert p.evaluate("navigator.serviceWorker.controller.scriptURL.endsWith('sw.js?release=8318a')")
    p.context.set_offline(True)
    p.reload()
    p.wait_for_function('a?.title==="Persistence fixture"')
    assert '83.18a' in p.title()
    assert p.evaluate("async()=>!!(await import('./unified80.js')).contextSites && !!(await import('./regions78.js')).pageEvidence")
    print('V83.17 to V83.18a in-place cache upgrade, IndexedDB record and offline modules PASS')
    b.close()
    server.shutdown()
