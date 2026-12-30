"""Reloads levels repeatedly and prints GPU object counts + browser memory: numbers must stay flat."""
import subprocess, time
from playwright.sync_api import sync_playwright
def mem():
    o = subprocess.run(['powershell', '-NoProfile', '-c', "$p=Get-CimInstance Win32_Process -Filter \"name='msedge.exe'\"|?{$_.CommandLine -match 'playwright'};$r=$p|?{$_.CommandLine -match 'type=renderer'};$g=$p|?{$_.CommandLine -match 'type=gpu'};$os=Get-CimInstance Win32_OperatingSystem;'renderer {0} gpu {1} freeRAM {2} freeCommit {3} MB' -f [int](($r|measure PrivatePageCount -max).Maximum/1MB),[int](($g|measure PrivatePageCount -max).Maximum/1MB),[int]($os.FreePhysicalMemory/1KB),[int]($os.FreeVirtualMemory/1KB)"], capture_output=True, text=True); return o.stdout.strip()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('crash', lambda: print('CRASH')); pg.goto('http://localhost:5210/'); pg.wait_for_function("window.__g&&__g.state==='title'", timeout=40000); t0 = time.time(); print('start', mem(), flush=True)
    for k in range(6):
        if time.time() - t0 > 30: break
        i = (k + 1) % 3; r = pg.evaluate(f"(async()=>{{const t=performance.now();await __g.load({i},'play');const m=__g.pipe.R.info;return [__g.level,Math.round(performance.now()-t)+'ms',m.memory.geometries,m.memory.textures,m.programs.length,Math.round(performance.memory.usedJSHeapSize/1e6)+'MB']}})()"); pg.wait_for_timeout(700); print(r, mem(), flush=True)
    b.close()
