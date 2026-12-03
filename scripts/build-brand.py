#!/usr/bin/env python3
"""Знак tydo: SVG-файли (знак, логотип із написом у кривих) та PNG-іконки всіх розмірів.
Геометрія затверджена в конструкторі: зсув 35 %, заокруглення плиток 17, перетину 11,
товщина стрілки 6,5, розмір стрілки 61 %, відступ до напису 20 (одиниці — плитка 64).
Стрілка кольору світлої плитки — ніби вирізана з темного перетину (варіант 2).
Запуск: python3 scripts/build-brand.py [палітра]   → brand/"""
import subprocess, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'brand'
FONTS = pathlib.Path('/tmp/fonts')  # Poppins (OFL) з github.com/google/fonts

PALETTES = {  # світла плитка, основна плитка, перетин[, стрілка]
    'accent':  ('#4aa3ff', '#0071e3', '#003f8a'),   # синій із розширення (--accent) — основна
    'gray':    ('#c9ced6', '#8d95a1', '#2c3139'),   # сірий: для одноколірного друку й тла
    'graphite':('#6b7280', '#3f4550', '#15181d'),   # графіт: темніший сірий
    'mist':    ('#eef0f3', '#d5d9df', '#ffffff', '#15181d'),  # світлий для темного тла: біла смуга, темна стрілка
    'concept': ('#62b0f2', '#2a74d6', '#0f3d80'),   # як у концепті
    'royal':   ('#6f93f5', '#2f5bea', '#1a2f8f'),   # синій нинішньої іконки Tabix
}
T, OFF, RX, RI, AW, AS, GAP = 64, 64 * .35, 17, 11, 6.5, .61, 20

def mark(pal, stroke=AW, x0=0.0, y0=0.0, uid='m'):
    a, b, c = pal[:3]; arrow_ink = pal[3] if len(pal) > 3 else a  # стрілка «вирізана»: крізь неї видно світлу плитку
    ow = T - OFF; cx, cy = OFF + ow / 2, T / 2; h = min(ow, T) * AS / 2
    arrow = f'M{cx-h:.2f} {cy+h:.2f} L{cx+h:.2f} {cy-h:.2f} M{cx-h*.35:.2f} {cy-h:.2f} H{cx+h:.2f} V{cy+h*.35:.2f}'
    return (f'<g transform="translate({x0} {y0})"><defs><clipPath id="{uid}a"><rect width="{T}" height="{T}" rx="{RX}"/></clipPath>'
            f'<clipPath id="{uid}b"><rect x="{OFF}" width="{T}" height="{T}" rx="{RX}"/></clipPath></defs>'
            f'<rect width="{T}" height="{T}" rx="{RX}" fill="{a}"/><rect x="{OFF}" width="{T}" height="{T}" rx="{RX}" fill="{b}"/>'
            f'<g clip-path="url(#{uid}a)"><g clip-path="url(#{uid}b)"><rect x="{OFF}" width="{ow}" height="{T}" rx="{RI}" fill="{c}"/></g></g>'
            f'<path d="{arrow}" stroke="{arrow_ink}" stroke-width="{stroke}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>')

def text_path(text, weight, size, x, baseline):
    """Напис кривими: виглядає однаково без встановленого шрифту."""
    f = TTFont(FONTS / f'Poppins-{weight}.ttf'); gs = f.getGlyphSet(); cmap = f.getBestCmap()
    scale = size / f['head'].unitsPerEm; out, cur = [], x
    for ch in text:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (scale, 0, 0, -scale, cur, baseline)))
        out.append(pen.getCommands()); cur += gs[g].width * scale
    return ' '.join(out), cur

def logo(pal, dark=False, domain=False):
    W = OFF + T
    d1, end = text_path('tydo', 'Bold', 40, W + GAP, 46)
    paths = f'<path d="{d1}"/>'
    if domain:
        d2, end = text_path('.page', 'Regular', 40, end, 46); paths += f'<path d="{d2}"/>'
    ink = '#f2f4f8' if dark else '#121722'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {end+2:.0f} {T}">{mark(pal)}<g fill="{ink}">{paths}</g></svg>'

def square(pal, size):
    """Квадратна іконка: знак по центру; на дрібних розмірах стрілка товща."""
    W = OFF + T; pad = 4 if size >= 48 else 1; s = (T + 2 * pad) * W / T
    box = max(W, T) + 2 * pad
    stroke = AW * (1.35 if size <= 32 else 1)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {box:.2f} {box:.2f}" width="{size}" height="{size}">'
            f'{mark(pal, stroke, (box - W) / 2, (box - T) / 2)}</svg>')

def png(svg, path, size):
    tmp = path.with_suffix('.svg'); tmp.write_text(svg)
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), str(tmp), '-o', str(path)], check=True); tmp.unlink()

if __name__ == '__main__':
    name = sys.argv[1] if len(sys.argv) > 1 else 'accent'
    pal = PALETTES[name]; d = OUT / name; (d / 'icons').mkdir(parents=True, exist_ok=True)
    W = OFF + T
    (d / 'tydo-mark.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {T}">{mark(pal)}</svg>')
    (d / 'tydo-logo.svg').write_text(logo(pal))
    (d / 'tydo-logo-dark.svg').write_text(logo(pal, dark=True))
    (d / 'tydo-logo-domain.svg').write_text(logo(pal, domain=True))
    for s in (16, 32, 48, 128, 192, 300, 512):
        png(square(pal, s), d / 'icons' / f'icon{s}.png', s)
    print(name, '→', d)
