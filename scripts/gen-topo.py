# Оригінальні шпалери «Рельєф» для Tabix: ізолінії випадкового рельєфу (власна генерація, без чужих зображень).
# Запуск: python3 scripts/gen-topo.py → wallpapers/topo-dark.svg і topo-light.svg
import numpy as np
from scipy.ndimage import gaussian_filter
from skimage import measure
W, H = 2880, 1800
rng = np.random.default_rng(20261202)
S = 4  # сітка рельєфу в 4 рази дрібніша за екран
h = np.zeros((H // S, W // S))
for sigma, amp in [(90, 1.0), (40, .45), (16, .18), (7, .06)]:
    n = gaussian_filter(rng.standard_normal(h.shape), sigma, mode='wrap')
    h += amp * n / n.std()
levels = np.linspace(h.min(), h.max(), 26)[1:-1]
paths = []
for lv in levels:
    for c in measure.find_contours(h, lv):
        if len(c) < 12: continue
        c = measure.approximate_polygon(c, tolerance=0.35)
        pts = [(x * S, y * S) for y, x in c]
        d = 'M' + ' '.join(f'{x:.0f} {y:.0f}' for x, y in pts)
        paths.append(d)
d_all = " ".join(paths)
# дві версії: для темної й світлої теми (ADR 0013)
for name, bg, stroke in [('topo-dark', '#060607', '#46464c'), ('topo-light', '#f4f4f6', '#cfcfd6')]:
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
           f'<rect width="{W}" height="{H}" fill="{bg}"/>'
           f'<path d="{d_all}" fill="none" stroke="{stroke}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>')
    open(f'wallpapers/{name}.svg', 'w').write(svg)
    print(name, len(svg) // 1024, 'KB', len(paths), 'ліній')
