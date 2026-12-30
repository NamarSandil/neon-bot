"""Arrow keys only: walk, jump, double jump, sideways."""
from playwright.sync_api import sync_playwright
P = "(()=>{const p=__g.sim.p;return [__g.state,+p.x.toFixed(1),+p.y.toFixed(1),+p.z.toFixed(1),p.dj]})()"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 960, 'height': 540}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=30000); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=30000); pg.wait_for_timeout(500); k = pg.keyboard
    k.down('ArrowUp'); pg.wait_for_timeout(500); print('walk', pg.evaluate(P)); k.up('ArrowUp'); pg.wait_for_timeout(60); k.down('ArrowUp'); pg.wait_for_timeout(230); print('jump', pg.evaluate(P)); k.up('ArrowUp'); pg.wait_for_timeout(50); k.down('ArrowUp'); pg.wait_for_timeout(200); print('double', pg.evaluate(P)); k.up('ArrowUp'); pg.wait_for_timeout(1300)
    k.down('ArrowRight'); pg.wait_for_timeout(400); print('right', pg.evaluate(P)); k.up('ArrowRight'); k.press('Enter', delay=150); print('enter', pg.evaluate(P)); print('errors', errs); b.close()
