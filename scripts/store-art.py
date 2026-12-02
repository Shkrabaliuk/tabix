#!/usr/bin/env python3
"""Рекламні банери для магазинів: dist/store/promo-small-<мова>.png (440×280) і promo-marquee-<мова>.png (1400×560).
Запуск: python3 scripts/store-art.py"""
import asyncio, pathlib
from playwright.async_api import async_playwright
R=pathlib.Path(__file__).resolve().parent.parent
import base64
topo='data:image/svg+xml;base64,'+base64.b64encode((R/'wallpapers/topo-dark.svg').read_bytes()).decode()
icon='data:image/svg+xml;base64,'+base64.b64encode((R/'icons/src/tabix.svg').read_bytes()).decode()
def html(w,h,lang):
    tag={'uk':'Під рукою лише потрібне','en':'Only what you need, right at hand'}[lang]
    s=h/280*(0.86 if w==440 else 1)
    return f"""<html><body style="margin:0;width:{w}px;height:{h}px;background:#060607 url('{topo}') center/cover;display:flex;align-items:center;justify-content:center;font-family:Inter,'Helvetica Neue',Arial,sans-serif;color:#fff">
<div style="display:flex;align-items:center;gap:{22*s}px"><img src="{icon}" style="width:{96*s}px;height:{96*s}px">
<div><div style="font-size:{46*s}px;font-weight:700;letter-spacing:-.02em">Tabix</div><div style="font-size:{17*s}px;opacity:.75;margin-top:{4*s}px">{tag}</div></div></div></body></html>"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in ['uk','en']:
      for (w,h,n) in [(440,280,'promo-small'),(1400,560,'promo-marquee')]:
        pg=await b.new_page(viewport={'width':w,'height':h})
        await pg.set_content(html(w,h,lang)); await asyncio.sleep(.4)
        await pg.screenshot(path=str(R/f'dist/store/{n}-{lang}.png')); await pg.close()
    await b.close()
asyncio.run(main())
