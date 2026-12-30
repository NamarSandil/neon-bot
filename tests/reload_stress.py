"""reload_stress.py <sound 0/1> [seconds]: starts by click (so audio runs), then keeps loading levels and playing 1 s each."""
import sys, json, time
from playwright.sync_api import sync_playwright
snd = sys.argv[1] == '1'; sec = float(sys.argv[2]) if len(sys.argv) > 2 else 30; hit = []; logs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_browser_cdp_session(); c.on('Target.targetCrashed', lambda e: hit.append(hex(e.get('errorCode', 0) & 0xffffffff))); c.send('Target.setDiscoverTargets', {'discover': True})
    pg = b.new_page(viewport={'width': 960, 'height': 540}); pg.on('console', lambda m: m.type == 'error' and logs.append(m.text[:100])); pg.on('pageerror', lambda e: logs.append(str(e)[:100]))
    pg.add_init_script("localStorage.setItem('nabd-neon', JSON.stringify({snd:%s,q:'low'}))" % json.dumps(snd)); pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=30000); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=30000); t = time.time(); n = 0
    try:
        while time.time() - t < sec: n += 1; pg.evaluate(f"__g.load({n % 3},'play')"); pg.keyboard.down('KeyW'); pg.keyboard.press('Space', delay=150); pg.wait_for_timeout(900); pg.keyboard.up('KeyW')
        r = 'OK'
    except Exception as e: r = 'FAILED ' + str(e)[:60]
    print('sound', snd, r, 'loads', n, round(time.time() - t), 's', hit, set(logs), flush=True); b.close()
