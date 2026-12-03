#!/usr/bin/env python3
"""Збирає material.js — набір значків Google Material Symbols (Rounded, 400) для Tabix.
Ліцензія значків: Apache 2.0 (Google). Джерело: npm @material-symbols/svg-400.
Запуск: npm i --no-save @material-symbols/svg-400 && python3 scripts/build-material.py"""
import pathlib, re, json
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'node_modules/@material-symbols/svg-400/rounded'
NAMES = {
  # інтерфейс
  'menu': 'settings', 'add': 'add', 'edit': 'edit', 'settings': 'settings', 'search': 'search',
  'close': 'close', 'remove': 'remove', 'upload': 'upload', 'star': 'star-fill', 'heart': 'favorite-fill',
  'share': 'share', 'refresh': 'refresh', 'photo': 'image', 'chev-left': 'chevron_left', 'chev-right': 'chevron_right', 'info': 'info', 'globe': 'language', 'news': 'article', 'mail': 'mail',
  # сайт
  'download': 'download', 'person': 'person', 'sync': 'sync', 'lock': 'lock', 'right-click': 'right_click', 'keyboard': 'keyboard',
  # погода
  'clear': 'sunny', 'clear-night': 'bedtime', 'partly': 'partly_cloudy_day', 'partly-night': 'partly_cloudy_night',
  'cloudy': 'cloud', 'fog': 'foggy', 'drizzle': 'rainy_light', 'rain': 'rainy', 'sleet': 'weather_mix',
  'snow': 'weather_snowy', 'thunder': 'thunderstorm',
}
icons = {}
for key, file in NAMES.items():
    svg = (SRC / f'{file}.svg').read_text()
    icons[key] = ' '.join(re.findall(r' d="([^"]+)"', svg))
out = ('/* Значки Google Material Symbols (Rounded) — Apache License 2.0, © Google.\n'
       '   Згенеровано scripts/build-material.py, руками не правити.\n'
       '   TabixMaterial.svg(name, size) → рядок <svg>, колір — currentColor. */\n'
       'const TabixMaterial = (() => {\n'
       f'  const P = {json.dumps(icons, ensure_ascii=False, indent=2)};\n'
       "  const svg = (name, size = 20) => `<svg width=\"${size}\" height=\"${size}\" viewBox=\"0 -960 960 960\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"${P[name]}\"/></svg>`;\n"
       '  return { svg, has: (n) => n in P };\n'
       '})();\n'
       "if (typeof window !== 'undefined') window.TabixMaterial = TabixMaterial;\n")
(ROOT / 'material.js').write_text(out)
print('material.js:', len(icons), 'значків,', round(len(out) / 1024), 'КБ')
