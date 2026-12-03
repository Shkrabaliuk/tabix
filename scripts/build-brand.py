#!/usr/bin/env python3
"""Знак tydo: SVG-файли (знак, логотип із написом у кривих) та PNG-іконки всіх розмірів.
Затверджений знак (варіант B): плитка 64, заокруглення 18, крізь неї прорізано мала «t»
(товщина 6,5; стовпчик x=28 наскрізь згори, згин r=9 на y=42, хвіст виходить на правий край,
перекладина y=22). Проріз ділить знак на дві плитки з заокругленими кутами 2,2;
кутова плитка світліша й зсунута на (2,5; −2,5), ніби її тягнуть «туди».
Потрібно: pip install shapely fonttools; rsvg-convert.
Запуск: python3 scripts/build-brand.py [палітра]   → brand/"""
import math, subprocess, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from shapely.geometry import box, LineString
from shapely.ops import unary_union
from shapely import affinity

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'brand'
FONTS = pathlib.Path('/tmp/fonts')  # Poppins (OFL) з github.com/google/fonts

PALETTES = {  # основна плитка, кутова плитка
    'accent':   ('#0071e3', '#4aa3ff'),   # синій із розширення — основна
    'gray':     ('#8d95a1', '#c9ced6'),   # сірий: одноколірний друк
    'graphite': ('#3f4550', '#6b7280'),   # графіт
    'mist':     ('#ffffff', '#8ec5ff'),   # для темного тла
}
T, RX, X, Y, R, BAR, W_CUT, ROUND, SHIFT, GAP = 64, 18, 28, 42, 9, 22, 6.5, 2.2, (2.5, -2.5), 20

def _pieces(w_cut):
    """Дві плитки: (основна, кутова) як полігони shapely."""
    shp = box(RX, RX, T - RX, T - RX).buffer(RX, quad_segs=16)
    arc = [(X + R - R * math.cos(a * math.pi / 32), Y - R + R * math.sin(a * math.pi / 32)) for a in range(17)]
    cut = unary_union([LineString([(X, -10), *arc, (T + 10, Y)]), LineString([(X - 11, BAR), (X + 12, BAR)])]).buffer(w_cut / 2, quad_segs=12)
    rest = shp.difference(cut).buffer(-ROUND).buffer(ROUND, quad_segs=8)
    ps = sorted(rest.geoms, key=lambda g: g.area)
    return ps[-1], affinity.translate(ps[0], *SHIFT)

def _d(g):
    out = ''
    for ring in [g.exterior, *g.interiors]:
        out += 'M' + ' L'.join(f'{a:.2f} {b:.2f}' for a, b in ring.coords) + 'Z'
    return out

BOUNDS = unary_union(_pieces(W_CUT)).bounds  # x0, y0, x1, y1

def mark(pal, w_cut=W_CUT, x0=0.0, y0=0.0):
    main, corner = _pieces(w_cut)
    return (f'<g transform="translate({x0 - BOUNDS[0]:.2f} {y0 - BOUNDS[1]:.2f})">'
            f'<path d="{_d(main)}" fill="{pal[0]}"/><path d="{_d(corner)}" fill="{pal[1]}"/></g>')

MW, MH = BOUNDS[2] - BOUNDS[0], BOUNDS[3] - BOUNDS[1]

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
    d1, end = text_path('tydo', 'Bold', 44, MW + GAP, MH * .74)
    paths = f'<path d="{d1}"/>'
    if domain:
        d2, end = text_path('.page', 'Regular', 44, end, MH * .74); paths += f'<path d="{d2}"/>'
    ink = '#f2f4f8' if dark else '#121722'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {end+2:.0f} {MH:.2f}">{mark(pal)}<g fill="{ink}">{paths}</g></svg>'

def square(pal, size):
    """Квадратна іконка: знак по центру; на дрібних розмірах проріз ширший, щоб «t» не злипалась."""
    pad = 4 if size >= 48 else 1.5; bx = max(MW, MH) + 2 * pad
    w = W_CUT * (1.45 if size <= 16 else 1.15 if size <= 32 else 1)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {bx:.2f} {bx:.2f}" width="{size}" height="{size}">'
            f'{mark(pal, w, (bx - MW) / 2, (bx - MH) / 2)}</svg>')

def png(svg, path, size):
    tmp = path.with_suffix('.svg'); tmp.write_text(svg)
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), str(tmp), '-o', str(path)], check=True); tmp.unlink()

if __name__ == '__main__':
    name = sys.argv[1] if len(sys.argv) > 1 else 'accent'
    pal = PALETTES[name]; d = OUT / name; (d / 'icons').mkdir(parents=True, exist_ok=True)
    (d / 'tydo-mark.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {MW:.2f} {MH:.2f}">{mark(pal)}</svg>')
    (d / 'tydo-logo.svg').write_text(logo(pal))
    (d / 'tydo-logo-dark.svg').write_text(logo(pal, dark=True))
    (d / 'tydo-logo-domain.svg').write_text(logo(pal, domain=True))
    for s in (16, 32, 48, 128, 192, 300, 512):
        png(square(pal, s), d / 'icons' / f'icon{s}.png', s)
    print(name, '→', d)
