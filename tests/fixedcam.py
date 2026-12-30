"""Fixed camera: the view direction must not change with mouse, walking or dashing; mouse walks toward the pointer. Saves views from each level."""
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]; D = "(()=>{const e=__g.cam.matrixWorld.elements,p=__g.sim.p;return {dir:[e[8],e[9],e[10]].map(v=>+v.toFixed(3)).join(),fov:+__g.cam.fov.toFixed(1),x:+p.x.toFixed(1),y:+p.y.toFixed(1),z:+p.z.toFixed(1)}})()"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 960, 'height': 540}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=30000); pg.click('[data-a=play]'); pg.wait_for_function("__g.state==='play'", timeout=30000); pg.wait_for_timeout(1500); print('start', pg.evaluate(D)); m = pg.mouse
    m.move(200, 100); m.move(800, 400, steps=5); pg.wait_for_timeout(300); print('mouse moved', pg.evaluate(D)); m.move(850, 300); m.down(button='right'); pg.wait_for_timeout(500); print('mouse right', pg.evaluate(D)); m.move(480, 60); pg.wait_for_timeout(700); print('mouse up', pg.evaluate(D)); m.up(button='right')
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(400); pg.keyboard.press('ShiftLeft'); pg.wait_for_timeout(100); print('left dash', pg.evaluate(D)); pg.keyboard.up('ArrowLeft')
    for n, (l, x, y, z) in enumerate([(0, 20, 5.2, -101), (0, 61, 0, -128), (1, -3, 16.5, -76), (1, -18, 23.4, -97), (2, 14.4, None, 0), (2, 0, None, -14.4)]):
        pg.evaluate("async([l,x,y,z])=>{if(__g.level!==l)await __g.load(l,'play');const s=__g.sim;s.god=true;if(y===null){const q=s.L.route.filter(r=>r.kind==='plat'&&!r.arena).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];x=q.x;y=q.y;z=q.z}Object.assign(s.p,{x,y:y+.05,z,vx:0,vy:0,vz:0,safe:[x,y,z]})}", [l, x, y, z]); pg.wait_for_timeout(2300); pg.screenshot(path=f'{out}/f{n}.png')
    print('errors', errs); b.close()
