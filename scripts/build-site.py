#!/usr/bin/env python3
"""Збирає веб-версію Tabix у site/app/ з файлів розширення.
Запуск: python3 scripts/build-site.py"""
import pathlib, re, shutil
root = pathlib.Path(__file__).resolve().parent.parent
app = root / 'site' / 'app'
app.mkdir(parents=True, exist_ok=True)
for f in ['newtab.css', 'i18n.js', 'util.js', 'storage.js', 'icons.js', 'weather.js', 'cloud.js', 'newtab.js', 'presets.js']:
    shutil.copy(root / f, app / f)
shutil.copy(root / 'web' / 'chrome-shim.js', app / 'chrome-shim.js')
svg_out = app / 'presets' / 'svg'
shutil.rmtree(svg_out, ignore_errors=True)
shutil.copytree(root / 'presets' / 'svg', svg_out)
(app / 'icons').mkdir(exist_ok=True)
for f in (root / 'icons').glob('*.png'):
    shutil.copy(f, app / 'icons' / f.name)
html = (root / 'newtab.html').read_text()
html = html.replace('<title>Нова вкладка</title>',
    '<title>Tabix</title>\n  <link rel="icon" href="icons/icon32.png">\n  <link rel="manifest" href="manifest.webmanifest">\n  <meta name="theme-color" content="#f5f5f7">')
html = html.replace('<script src="util.js"></script>', '<script src="chrome-shim.js"></script>\n  <script src="util.js"></script>')
import json as _json
ver = _json.loads((root / 'manifest.json').read_text())['version']
html = re.sub(r'(src|href)="((?:[a-z0-9-]+/)?[a-z0-9-]+\.(?:js|css))"', lambda m: f'{m.group(1)}="{m.group(2)}?v={ver}"', html)
html = html.replace('data-firebase="vendor/firebase.js"', f'data-firebase="firebase.js?v={ver}"')
(app / 'index.html').write_text(html)
(app / 'manifest.webmanifest').write_text('''{
  "name": "Tabix",
  "short_name": "Tabix",
  "start_url": "/app/",
  "display": "standalone",
  "background_color": "#f5f5f7",
  "theme_color": "#f5f5f7",
  "icons": [{ "src": "icons/icon128.png", "sizes": "128x128", "type": "image/png" }],
  "share_target": {
    "action": "/app/",
    "method": "GET",
    "params": { "title": "title", "text": "text", "url": "url" }
  }
}
''')
print('site/app зібрано')
