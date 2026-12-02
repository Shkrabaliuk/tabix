#!/usr/bin/env python3
"""Знімки для сайту Tabix з поточної вебверсії, для кожної мови.
Запуск: python3 scripts/build-site.py && python3 scripts/shots.py
Результат: dist/shots/<мова>/*.png — справжні знімки 1280×800 для магазинів розширень.
На сайті їх не показуємо: там схеми (site-src/mock-*.html), а картинку для соцмереж
site/img/og-<мова>.jpg знімаємо з першого екрана сайту."""
import asyncio, io, json, pathlib, subprocess, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = 8791
WEATHER = json.dumps({'current': {'temperature_2m': 4, 'apparent_temperature': 1, 'weather_code': 2, 'is_day': 1}})

SITES = {
    'uk': [('Gmail', 'https://mail.google.com'), ('YouTube', 'https://www.youtube.com'), ('GitHub', 'https://github.com'),
           ('Google Диск', 'https://drive.google.com'), ('Календар', 'https://calendar.google.com'), ('Spotify', 'https://open.spotify.com'),
           ('Notion', 'https://notion.so'), ('Дія', 'https://diia.gov.ua'), ('monobank', 'https://monobank.ua'),
           ('Нова пошта', 'https://novaposhta.ua'), ('Claude', 'https://claude.ai'), ('Вікіпедія', 'https://uk.wikipedia.org')],
    'en': [('Gmail', 'https://mail.google.com'), ('YouTube', 'https://www.youtube.com'), ('GitHub', 'https://github.com'),
           ('Google Drive', 'https://drive.google.com'), ('Calendar', 'https://calendar.google.com'), ('Spotify', 'https://open.spotify.com'),
           ('Notion', 'https://notion.so'), ('Figma', 'https://figma.com'), ('Netflix', 'https://netflix.com'),
           ('Telegram', 'https://web.telegram.org'), ('Claude', 'https://claude.ai'), ('Wikipedia', 'https://www.wikipedia.org')],
}
CITY = {'uk': {'name': 'Київ', 'region': '', 'lat': 50.4501, 'lon': 30.5234},
        'en': {'name': 'Kyiv', 'region': '', 'lat': 50.4501, 'lon': 30.5234}}

# назва → (розмір вікна, налаштування, дія перед знімком)
SHOTS = {
    '1-topo':     ((1280, 800), {'wallpaper': 'topo', 'theme': 'dark'}, None),
    '2-light':    ((1280, 800), {'wallpaper': 'grid', 'theme': 'light'}, None),
    '3-edit':     ((1280, 800), {'wallpaper': 'slate', 'theme': 'dark'}, "setEditing(true)"),
    '4-walls':    ((1280, 800), {'wallpaper': 'diamonds', 'theme': 'light'}, "wallTab = 'texture'; syncSettingsUi(); document.querySelector('#wallpapers').showModal(); fitWallDialog()"),
    '5-settings': ((1280, 800), {'wallpaper': 'graphite', 'theme': 'dark'}, "syncSettingsUi(); document.querySelector('#settings').showModal()"),
}

async def shoot(browser, lang, name):
    (w, h), extra, action = SHOTS[name]
    phone = w < 500
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if phone else 1,
                                    is_mobile=phone, has_touch=phone, locale='uk-UA' if lang == 'uk' else 'en-US',
                                    reduced_motion='reduce')
    page = await ctx.new_page()
    await page.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
                     headers={'access-control-allow-origin': '*'}, body=WEATHER))
    await page.goto(f'http://localhost:{PORT}/app/')
    bm = [{'id': f's{i}', 'name': n, 'url': u, 'icon': 'site', 'bg': 'auto'} for i, (n, u) in enumerate(SITES[lang])]
    settings = {'lang': lang, 'city': CITY[lang], 'weather': True, 'labels': True, 'theme': 'auto', **extra}
    await page.evaluate("async ([bm, s]) => { localStorage.clear(); await TabixStore.saveBookmarks(bm); await TabixStore.saveSettings(s); }", [bm, settings])
    await page.reload(); await asyncio.sleep(1.2)
    if action:
        await page.evaluate(action); await asyncio.sleep(.6)
    png = await page.screenshot()
    await ctx.close()
    return Image.open(io.BytesIO(png)).convert('RGB')

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', str(ROOT / 'site')],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    await asyncio.sleep(.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for lang in SITES:
                out = ROOT / 'dist' / 'shots' / lang
                out.mkdir(parents=True, exist_ok=True)
                for name in SHOTS:
                    im = await shoot(b, lang, name)
                    im.save(out / f'{name}.png', 'PNG', optimize=True)
                print(lang, 'готово')
            await b.close()
    finally:
        srv.kill()

asyncio.run(main())
