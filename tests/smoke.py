#!/usr/bin/env python3
"""Димовий тест Tabix: розширення й веб-версія відкриваються без помилок,
плитки малюються, меню, редактор, галерея й налаштування працюють.
Запуск: python3 tests/smoke.py   (потрібні playwright і Google Chrome)"""
import asyncio, pathlib, subprocess, sys, tempfile, json
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = '/usr/bin/google-chrome'
SITES = ['https://mail.google.com', 'https://rozetka.com.ua', 'https://monobank.ua', 'https://example.org']
fails = []

def check(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond: fails.append(msg)

async def exercise(page, label):
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
        headers={'access-control-allow-origin': '*'}, body=json.dumps({'current': {'temperature_2m': -3, 'apparent_temperature': -7, 'weather_code': 2, 'is_day': 1}})))
    await page.route('https://geocoding-api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
        headers={'access-control-allow-origin': '*'}, body=json.dumps({'results': [{'name': 'Київ', 'admin1': 'Київ', 'country': 'Україна', 'latitude': 50.45, 'longitude': 30.52}]})))
    await page.reload(); await asyncio.sleep(1.2)
    bm = [{'id': f't{i}', 'name': '', 'url': u, 'icon': 'site', 'bg': 'auto'} for i, u in enumerate(SITES)]
    await page.evaluate("""async (bm) => { await TabixStore.saveBookmarks(bm); await TabixStore.saveSettings({ weather: true }); }""", bm)
    await page.reload(); await asyncio.sleep(1.5)
    print(label)
    check(await page.evaluate("document.querySelectorAll('.cell').length") == len(SITES), 'плитки намальовано')
    check(await page.evaluate("document.querySelectorAll('.icon.preset').length") == 3, 'заготовки для 3 відомих сайтів')
    check('−3°' in await page.evaluate("document.querySelector('#w-temp').textContent"), 'плашка погоди')
    await page.click('#app-btn'); await asyncio.sleep(.2)
    check(await page.evaluate("document.querySelector('#appmenu').classList.contains('open')"), 'меню Tabix відкривається')
    await page.click('#m-edit'); await asyncio.sleep(.2)
    check(await page.evaluate("document.body.classList.contains('editing')"), 'режим редагування')
    await page.click('#btn-done')
    await page.click('.add'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelectorAll('.gitem').length") > 10, 'галерея популярних')
    await page.fill('#e-gsearch', 'нова пошта'); await asyncio.sleep(.2)
    await page.click('.gitem >> nth=0'); await page.click('#editor .primary'); await asyncio.sleep(.6)
    check(await page.evaluate("document.querySelectorAll('.cell').length") == len(SITES) + 1, 'плитку додано з галереї')
    await page.click('#app-btn'); await page.click('#m-settings'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelector('#settings').open"), 'налаштування відкриваються')
    await page.fill('#s-city', 'Киї'); await asyncio.sleep(.8); await page.keyboard.press('Enter'); await asyncio.sleep(.5)
    check(await page.evaluate("document.querySelector('#w-city').textContent") == 'Київ', 'пошук міста для погоди')
    await page.keyboard.press('Escape')
    check(not errs, 'без помилок JS' + ('' if not errs else ': ' + errs[0]))

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8790', '-d', str(ROOT / 'site')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run([sys.executable, str(ROOT / 'scripts' / 'build-site.py')], check=True, stdout=subprocess.DEVNULL)
    await asyncio.sleep(.8)
    try:
        async with async_playwright() as p:
            with tempfile.TemporaryDirectory() as prof:
                ctx = await p.chromium.launch_persistent_context(prof, headless=True, executable_path=CHROME,
                    args=[f'--disable-extensions-except={ROOT}', f'--load-extension={ROOT}', '--headless=new'], viewport={'width': 1280, 'height': 900})
                await ctx.route('**/*', lambda r: r.abort() if any(h in r.request.url for h in ('googleapis', 'firebase', 'gstatic', 'google.com/s2')) else r.continue_())
                page = await ctx.new_page(); await page.goto('chrome://newtab')
                await exercise(page, 'Розширення')
                await ctx.close()
            b = await p.chromium.launch(executable_path=CHROME, args=['--headless=new'])
            page = await b.new_page(viewport={'width': 1280, 'height': 900})
            await page.route('**/*', lambda r: r.abort() if any(h in r.request.url for h in ('googleapis', 'firebase', 'gstatic', 'google.com/s2')) else r.continue_())
            await page.goto('http://localhost:8790/app/')
            await exercise(page, 'Веб-версія')
            await b.close()
    finally:
        srv.kill()
    print('\n' + ('УСЕ ГАРАЗД' if not fails else f'ПОМИЛОК: {len(fails)}'))
    sys.exit(1 if fails else 0)

asyncio.run(main())
