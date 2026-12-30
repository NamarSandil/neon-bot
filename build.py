"""Joins src/ + vendor/ into one self-contained file: dist/index.html"""
import base64, re
from pathlib import Path
R = Path(__file__).parent; S = R / 'src'; V = R / 'vendor'
b64 = lambda f: base64.b64encode((V / f).read_bytes()).decode()
RANGE = {'arabic': 'U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC', 'latin': 'U+0000-00FF,U+2000-206F'}
fonts = '\n'.join(f"@font-face{{font-family:Changa;font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b64(f'changa-{s}-{w}.woff2')}) format('woff2');unicode-range:{RANGE[s]}}}" for s in RANGE for w in (500, 800))
three = 'var THREE=(function(){var exports={};\n' + (V / 'three.cjs').read_text('utf8') + '\nreturn exports;})();'
js = [three] + [(S / f'{n}.js').read_text('utf8') for n in ('core', 'gfx', 'world', 'actors', 'audio', 'main')]
html = (S / 'index.html').read_text('utf8').replace('/*FONTS*/', fonts)
html = html.replace('<!--SCRIPTS-->', '\n'.join('<script>' + re.sub(r'</(script)', r'<\\/\1', j) + '</script>' for j in js))
(R / 'dist').mkdir(exist_ok=True); (R / 'dist/index.html').write_text(html, 'utf8'); print(len(html) // 1024, 'KB')
