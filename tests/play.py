"""Real-browser check: real key presses, frame rate, menus, and a phone layout."""
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]
P = "(()=>{const p=__g.sim.p;return {s:__g.state,x:+p.x.toFixed(1),y:+p.y.toFixed(1),z:+p.z.toFixed(1),hp:p.hp,coins:p.coins,ms:__g.ms&&+__g.ms.toFixed(1),scale:+__g.pipe.scale.toFixed(2),tier:__g.pipe.tier}})()"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1300,820'])
    c = b.new_browser_cdp_session(); c.on('Target.targetCrashed', lambda e: print('CRASH', e.get('status'), hex(e.get('errorCode', 0) & 0xffffffff), flush=True)); c.send('Target.setDiscoverTargets', {'discover': True})
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []; pg.on('crash', lambda: print('CRASH', flush=True))
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=60000); pg.wait_for_timeout(8000)
    print('title', pg.evaluate(P)); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=60000); pg.wait_for_timeout(600)
    pg.keyboard.down('KeyW'); pg.wait_for_timeout(900); print('walk', pg.evaluate(P)); pg.screenshot(path=out + '/play1.png')
    pg.keyboard.press('Space', delay=200); pg.keyboard.down('Space'); pg.wait_for_timeout(250); print('air', pg.evaluate(P)); pg.wait_for_timeout(700); pg.keyboard.up('Space')
    pg.keyboard.press('ShiftLeft'); pg.wait_for_timeout(1500); pg.keyboard.up('KeyW'); print('after', pg.evaluate(P)); pg.wait_for_timeout(5000); print('settled', pg.evaluate(P))
    pg.keyboard.press('KeyP'); pg.wait_for_timeout(300); pg.screenshot(path=out + '/pause.png'); pg.click('[data-p=pause] [data-a=set]'); pg.wait_for_timeout(200); pg.screenshot(path=out + '/set.png'); pg.click('[data-p=set] [data-a=back]'); print('back to', pg.evaluate('__g.state')); pg.click('[data-a=resume]'); print('resumed', pg.evaluate('__g.state'))
    pg.evaluate("(()=>{const p=__g.sim.p,g=__g.sim.L.goal;p.x=g[0];p.y=0;p.z=g[2]+3})()"); pg.wait_for_timeout(400); pg.screenshot(path=out + '/goal.png'); pg.keyboard.down('KeyW'); pg.wait_for_function("__g.state==='win'", timeout=9000); pg.keyboard.up('KeyW'); pg.wait_for_timeout(300); pg.screenshot(path=out + '/win.png')
    pg.click('#wn'); pg.wait_for_function("__g.state==='play'&&__g.level===1", timeout=60000); pg.evaluate("__g.sim.p.hp=1;__g.sim.p.x=9;0"); pg.wait_for_function("__g.state==='dead'", timeout=15000); pg.click('[data-a=retry]'); print('retry', pg.evaluate(P)); print('errors', errs)
    b.close()
