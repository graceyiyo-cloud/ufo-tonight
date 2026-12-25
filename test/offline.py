# 離線測試：裝好以後斷網重開，照樣能玩；舊版快取會清掉，但不動同網址其他遊戲的
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root)); threading.Thread(target=s.serve_forever, daemon=True).start(); at = f'http://127.0.0.1:{s.server_port}/'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_context(viewport={'width': 384, 'height': 824}); g = c.new_page(); bad = []; g.on('pageerror', lambda e: bad.append(str(e)))
    g.goto(at + 'manifest.webmanifest'); g.evaluate("Promise.all(['ufo-tonight-00000000','stray-home-keep'].map(n=>caches.open(n)))")
    g.goto(at); g.wait_for_function('navigator.serviceWorker.controller', timeout=15000); g.wait_for_function("caches.keys().then(k=>!k.includes('ufo-tonight-00000000'))", timeout=9000)
    keys = g.evaluate('caches.keys()'); assert 'stray-home-keep' in keys and len(keys) == 2, keys; print('清掉舊版快取，不動別的遊戲', keys)
    s.shutdown(); s.server_close(); c.set_offline(True); g.goto(at + '#menu'); g.reload(); g.wait_for_selector('.slip', timeout=9000); g.wait_for_function('!__ufo.busy && document.querySelector("#curtain").hidden')
    g.click('.row[data-k="1"]'); g.wait_for_function('__ufo.play && __ufo.play.on && !__ufo.busy', timeout=9000); assert not bad, bad; print('斷網重開，能進第 1 晚'); b.close()
print('PASS offline')
