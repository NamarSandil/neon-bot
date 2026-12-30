"""Longest main-thread freeze while starting and loading all levels (fresh browser, nothing cached)."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('crash', lambda: print('CRASH'))
    pg.add_init_script("window.LT=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LT.push(Math.round(e.duration)))).observe({entryTypes:['longtask']})")
    top = lambda n: print(n, pg.evaluate("(()=>{const r=LT.sort((a,b)=>b-a).slice(0,4);LT=[];return r})()"), pg.evaluate("[__g.state,__g.level,__g.pipe.tier,__g.pipe.R.info.programs.length]"))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=40000); pg.wait_for_timeout(300); top('title'); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=30000); pg.wait_for_timeout(300); top('level 1')
    for i in (1, 2): pg.evaluate(f"__g.begin({i})"); pg.wait_for_function(f"__g.state==='play'&&__g.level==={i}", timeout=30000); pg.wait_for_timeout(300); top(f'level {i+1}')
    print('errors', errs); b.close()
