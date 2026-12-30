"""Plays ~35 s with keys. Usage: soak.py <sound 0/1>. Reports the moment of any renderer crash and browser log lines."""
import sys, time, json
from playwright.sync_api import sync_playwright
snd = sys.argv[1] == '1'; last = ''; crash = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 960, 'height': 540}); pg.on('crash', lambda: crash.append(time.time())); pg.on('pageerror', lambda e: print('ERR', e))
    pg.add_init_script("localStorage.setItem('nabd-neon', JSON.stringify({snd:%s,auto:'low'}))" % json.dumps(snd))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=30000); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=30000); t0 = time.time()
    try:
        pg.keyboard.down('KeyW')
        while time.time() - t0 < 32:
            for k in ('Space', 'Space', 'ShiftLeft'): pg.keyboard.press(k, delay=120)
            if pg.evaluate("__g.state") == 'dead': pg.click('[data-a=retry]')
            last = pg.evaluate("(()=>{const p=__g.sim.p;return [p.x,p.y,p.z].map(v=>+v.toFixed(1)).join()+' heap '+Math.round(performance.memory.usedJSHeapSize/1e6)+' ms '+(__g.ms|0)})()")
        print('sound', snd, 'OK', last)
    except Exception as e: print('sound', snd, 'CRASHED after', round(time.time() - t0, 1), 's; last', last, str(e)[:90])
    b.close()
