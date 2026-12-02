#!/usr/bin/env python3
"""Сайт: усі внутрішні посилання, картинки й якорі ведуть на існуючі файли, id не повторюються.
Запуск: python3 scripts/build-site.py && python3 tests/site.py"""
import re, pathlib, collections, sys
root = pathlib.Path(__file__).resolve().parent.parent / 'site'
bad = []
for p in [p for p in root.rglob('*.html') if 'app' not in p.parts]:
    s = p.read_text()
    dup = [k for k, v in collections.Counter(re.findall(r'\sid="([^"]+)"', s)).items() if v > 1]
    if dup: bad.append(f'{p}: повторені id {dup}')
    for href in re.findall(r'(?:href|src)="(/[^"#?]*)', s):
        t = root / href.lstrip('/')
        ok = (t / 'index.html').exists() if href.endswith('/') else t.exists() or (root / (href.lstrip('/') + '.html')).exists()
        if not ok: bad.append(f'{p}: немає {href}')
    for a in re.findall(r'href="#([^"]+)"', s):
        if f'id="{a}"' not in s: bad.append(f'{p}: немає якоря #{a}')
    if '{{' in s: bad.append(f'{p}: непідставлений шаблон')
# вебверсія: кожен скрипт і стиль, на які посилається app/index.html, є в збірці
app = root / 'app' / 'index.html'
for src in re.findall(r'(?:src|href)="([a-z0-9_./-]+\.(?:js|css))(?:\?[^"]*)?"', app.read_text()):
    if not (app.parent / src).exists(): bad.append(f'{app}: немає {src}')
# вебверсію можна встановити як застосунок: є маніфест і значки 192 й 512 px
import json
if 'rel="manifest"' not in app.read_text(): bad.append(f'{app}: немає посилання на маніфест')
mf = json.loads((app.parent / 'manifest.webmanifest').read_text())
sizes = {i['sizes'] for i in mf['icons'] if (app.parent / i['src']).exists()}
if not {'192x192', '512x512'} <= sizes: bad.append(f'маніфест вебверсії: потрібні значки 192 і 512, є {sizes}')
print('\n'.join(bad) or 'сайт: усе гаразд')
sys.exit(1 if bad else 0)
