"""Phone check: layout and two-finger touch control."""
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]
P = "(()=>{const p=__g.sim.p;return {s:__g.state,x:+p.x.toFixed(1),y:+p.y.toFixed(1),z:+p.z.toFixed(1),hp:p.hp,coins:p.coins,ms:__g.ms&&+__g.ms.toFixed(1),scale:+__g.pipe.scale.toFixed(2),tier:__g.pipe.tier}})()"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1300,820'])
    errs = []
    c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2); m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e))); m.goto('http://localhost:5210/'); m.wait_for_function("window.__g&&__g.state==='title'", timeout=60000); m.wait_for_timeout(1500); m.screenshot(path=out + '/m1.png')
    print('state', m.evaluate('__g.state+" "+document.body.dataset.s+" "+document.querySelector(".pan.on")?.dataset.p+" "+__g.pipe.tier')); m.tap('[data-a=play]', timeout=5000); m.wait_for_function("__g.state==='play'", timeout=60000); m.wait_for_timeout(500)
    cd = c.new_cdp_session(m); t = lambda ty, pts: cd.send('Input.dispatchTouchEvent', {'type': ty, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts]})
    t('touchStart', [(0, (120, 280))]); t('touchMove', [(0, (120, 225))]); m.wait_for_timeout(900); t('touchStart', [(0, (120, 225)), (1, (770, 310))]); m.wait_for_timeout(200); print('phone move+jump', m.evaluate(P)); m.screenshot(path=out + '/m2.png'); t('touchEnd', [])
    m.set_viewport_size({'width': 390, 'height': 844}); m.wait_for_timeout(800); m.screenshot(path=out + '/m3.png'); print('errors', errs); b.close()
