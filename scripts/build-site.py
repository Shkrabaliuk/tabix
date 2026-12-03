#!/usr/bin/env python3
"""Збирає сайт Tabix:
  - веб-версію в site/app/ з файлів розширення;
  - лендинг і сторінку приватності для кожної мови з шаблонів site-src/
    (site/index.html, site/privacy.html — українська; site/en/… — англійська).
Запуск: python3 scripts/build-site.py"""
import pathlib, re, shutil
root = pathlib.Path(__file__).resolve().parent.parent
app = root / 'site' / 'app'
app.mkdir(parents=True, exist_ok=True)
for f in ['newtab.css', 'theme-boot.js', 'platform.js', 'material.js', 'i18n.js', 'util.js', 'storage.js', 'settings.js', 'wallpaper.js', 'icons.js', 'weather.js', 'potd.js', 'cloud.js', 'newtab.js', 'presets.js']:
    shutil.copy(root / f, app / f)
svg_out = app / 'presets' / 'svg'
shutil.rmtree(svg_out, ignore_errors=True)
shutil.copytree(root / 'presets' / 'svg', svg_out)
shutil.rmtree(app / 'wallpapers', ignore_errors=True)
shutil.copytree(root / 'wallpapers', app / 'wallpapers')  # «Рельєф»: світла й темна версії
(app / 'icons').mkdir(exist_ok=True)
for f in (root / 'icons').glob('*.png'):
    shutil.copy(f, app / 'icons' / f.name)
# 192 і 512 px потрібні браузерам, щоб вебверсію можна було встановити як застосунок
for f in (root / 'site-src' / 'app-icons').glob('*.png'):
    shutil.copy(f, app / 'icons' / f.name)
html = (root / 'newtab.html').read_text()
HEAD_LINKS = ('\n  <link rel="icon" href="icons/icon32.png">\n  <link rel="manifest" href="manifest.webmanifest">'
              '\n  <link rel="apple-touch-icon" href="icons/icon192.png">\n  <meta name="theme-color" content="#f5f5f7">')
assert html.count('</title>') == 1, 'newtab.html: очікується рівно один <title>'
html = html.replace('</title>', '</title>' + HEAD_LINKS)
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
  "icons": [
    { "src": "icons/icon192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "icons/icon512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" }
  ],
  "share_target": {
    "action": "/app/",
    "method": "GET",
    "params": { "title": "title", "text": "text", "url": "url" }
  }
}
''')
print('site/app зібрано')


# ---------- Сторінки сайту з шаблонів (site-src/) ----------
# {{include ім'я}} — вставити site-src/<ім'я>.html; {{t.ключ}} — рядок зі словника мови;
# {{lang}}, {{base}}, {{version}} та інші — змінні сторінки. Значення словників — довірений HTML.
SRC = root / 'site-src'
_mat = _json.loads(re.search(r'const P = (\{.*?\});', (root / 'material.js').read_text(), re.S).group(1))
MATERIAL_SVG = lambda name, size: (f'<svg width="{size}" height="{size}" viewBox="0 -960 960 960" fill="currentColor" '
                                   f'aria-hidden="true"><path d="{_mat[name]}"/></svg>')
LANGS = {'uk': '', 'en': '/en'}  # мова → префікс адреси
# Ключ доступу Web3Forms для форми «Написати нам». Він публічний за задумом сервісу (лише дозволяє
# надсилати листи на пошту власника), тому лежить у site-src/config.json, а не в секретах.
CONFIG = _json.loads((SRC / 'config.json').read_text())
if not CONFIG.get('web3formsKey'):
    print('УВАГА: site-src/config.json → web3formsKey порожній, форма «Написати нам» не надсилатиме листів')

def render(name, lang, page):
    t = _json.loads((SRC / f'{lang}.json').read_text())
    other = 'en' if lang == 'uk' else 'uk'
    vars_ = {'lang': lang, 'base': LANGS[lang], 'version': ver, 'page': page,
             'otherLang': other, 'otherBase': LANGS[other], 'contactKey': CONFIG.get('web3formsKey', '')}
    html = (SRC / f'{name}.html').read_text()
    html = html.replace('{{page}}', page).replace('{{lang}}', lang)  # спершу — бо входять в імена include і ключів
    for _ in range(3):  # вкладені include
        html = re.sub(r'\{\{include ([\w.-]+)\}\}', lambda m: (SRC / (m.group(1) + '.html')).read_text().rstrip('\n'), html)
        html = html.replace('{{page}}', page).replace('{{lang}}', lang)
    html = re.sub(r'\{\{t\.(\w+)\}\}', lambda m: t[m.group(1)], html)
    # {{mi:назва:розмір}} — значок Google Material Symbols з material.js, вбудований у сторінку
    html = re.sub(r'\{\{mi:([\w-]+):(\d+)\}\}', lambda m: MATERIAL_SVG(m.group(1), m.group(2)), html)
    html = re.sub(r'\{\{(\w+)\}\}', lambda m: str(vars_[m.group(1)]), html)
    left = re.findall(r'\{\{[^}]*\}\}', html)
    assert not left, f'{name}/{lang}: не підставлено {left}'
    return html

for lang, base in LANGS.items():
    out = root / 'site' / base.strip('/')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'index.html').write_text(render('index', lang, ''))
    for page in ('install', 'docs', 'news', 'privacy', 'contact'):
        (out / f'{page}.html').write_text(render('page', lang, page))
print('сторінки сайту зібрано:', ', '.join(LANGS))
