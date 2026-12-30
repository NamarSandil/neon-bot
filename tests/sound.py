"""Every effect and music loop must exist, be audible and not clip badly."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True); pg = b.new_page(); pg.on('console', lambda m: print('LOG', m.text[:200])); pg.on('pageerror', lambda e: print('ERR', e)); pg.set_content('<button>x</button>'); pg.add_script_tag(content=(Path(__file__).parent.parent / 'src/audio.js').read_text('utf8') + ';window.S=Sound;'); pg.click('button'); pg.evaluate("window.t0=performance.now();S.init()"); pg.wait_for_function("S.ready", timeout=30000)
    print('ready ms', pg.evaluate("Math.round(performance.now()-t0)")); r = pg.evaluate("[...Object.entries(S.bank),...Object.entries(S.loops)].map(([k,b])=>{let m=0,e=0;const d=b.getChannelData(0);for(const v of d){m=Math.max(m,Math.abs(v));e+=v*v}return [k,+m.toFixed(2),+Math.sqrt(e/d.length).toFixed(3),+b.duration.toFixed(1)]})"); print(r); print('silent or broken:', [x for x in r if not x[1] or x[1] > 4]); b.close()
