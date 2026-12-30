"""stress.py resize|tier : hammers one operation for ~18 s and prints the browser's own crash status."""
import sys, time
from playwright.sync_api import sync_playwright
mode = sys.argv[1]
JS = {'resize': "async()=>{let n=0;const t=performance.now();while(performance.now()-t<18000){__g.pipe.scale=[1,.85,.73,.6][n++%4];__g.pipe.resize();await new Promise(r=>setTimeout(r,120))}return n}",
      'tier': "async()=>{let n=0;const t=performance.now();while(performance.now()-t<18000){__g.save.q=n++%2?'med':'low';await __g.load(0,'play');await new Promise(r=>setTimeout(r,250))}return n}"}[mode]
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_browser_cdp_session(); c.on('Target.targetCrashed', lambda e: print(mode, 'CRASH', e.get('status'), hex(e.get('errorCode', 0) & 0xffffffff), flush=True)); c.send('Target.setDiscoverTargets', {'discover': True})
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: print('ERR', e)); pg.on('console', lambda m: m.type in ('error', 'warning') and print('LOG', m.text[:160]))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=30000); pg.evaluate("__g.save.q='low'")
    try: print(mode, 'OK, times:', pg.evaluate(JS))
    except Exception as e: print(mode, 'failed', str(e)[:80])
    b.close()
