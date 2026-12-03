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

async def hover_handle(page):
    b = await page.eval_on_selector('#menu-handle', "e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
    await page.mouse.move(b[0] - 300, b[1]); await page.mouse.move(b[0], b[1], steps=5)

async def reveal(page):
    # меню сховане за краєм: висуваємо його наведенням на стрілку, якщо воно ще не видно
    if not await page.evaluate("document.body.classList.contains('menu-shown')"):
        await hover_handle(page); await asyncio.sleep(.5)

async def exercise(page, label):
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
        headers={'access-control-allow-origin': '*'}, body=json.dumps({'current': {'temperature_2m': -3, 'apparent_temperature': -7, 'weather_code': 2, 'is_day': 1}})))
    await page.route('https://geocoding-api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
        headers={'access-control-allow-origin': '*'}, body=json.dumps({'results': [{'name': 'Київ', 'admin1': 'Київ', 'country': 'Україна', 'latitude': 50.45, 'longitude': 30.52}]})))
    bing = {'images': [{'startdate': '20261202', 'urlbase': '/th?id=OHR.TestWide_EN-US1', 'title': 'Тест',
        'copyright': 'Тестове місце (© Тест Автор/Getty Images)', 'copyrightlink': 'https://www.bing.com/search?q=test'}]}
    await page.route('https://www.bing.com/HPImageArchive.aspx*', lambda r: r.fulfill(status=200, content_type='application/json',
        headers={'access-control-allow-origin': '*'}, body=json.dumps(bing)))
    await page.route('https://www.bing.com/th*', lambda r: r.fulfill(status=200, content_type='image/jpeg',
        body=(ROOT / 'site' / 'img' / 'og-uk.jpg').read_bytes()))
    await page.reload(); await asyncio.sleep(1.2)
    bm = [{'id': f't{i}', 'name': '', 'url': u, 'icon': 'site', 'bg': 'auto'} for i, u in enumerate(SITES)]
    await page.evaluate("""async (bm) => { await TabixStore.saveBookmarks(bm); await TabixStore.saveSettings({ weather: true, columns: 6, width: 73, dim: 33, lang: 'uk' }); }""", bm)
    await page.reload(); await asyncio.sleep(1.5)
    print(label)
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), openIn: 'new' }))()"); await asyncio.sleep(.8)
    check(await page.evaluate("[...document.querySelectorAll('a.tile')].every(a => a.target === '_blank')"), 'плитки відкриваються в новій вкладці, якщо так вибрано')
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), openIn: 'same' }))()"); await asyncio.sleep(.8)
    check(await page.evaluate("[...document.querySelectorAll('a.tile')].every(a => !a.target)"), 'за замовчуванням плитки відкриваються в цій вкладці')
    check(await page.evaluate("document.querySelectorAll('.cell').length") == len(SITES), 'плитки намальовано')
    check(await page.evaluate("document.querySelectorAll('.icon.preset').length") == 3, 'заготовки для 3 відомих сайтів')
    check(await page.evaluate("""(async () => {
      const g = document.querySelector('.icon.preset .glyph'); if (!g) return false;
      const u = g.style.getPropertyValue('--glyph').match(/url\\("(.+)"\\)/)[1];
      const r = await fetch(u); const t = await r.text();
      return r.ok && t.includes('<svg') && getComputedStyle(g).maskImage !== 'none' && g.getBoundingClientRect().width > 10;
    })()"""), 'знак заготовки з окремого SVG-файлу')
    check(await page.evaluate("getComputedStyle(document.querySelector('#grid')).getPropertyValue('--cols').trim()") == '5', 'старі 6 колонок стали 5')
    check('−3°' in await page.evaluate("document.querySelector('#w-temp').textContent"), 'плашка погоди')
    check(await page.evaluate("""(() => { const c = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; };
      const p = c('#weather'); return ['#w-icon', '#w-temp', '#w-city'].every((s) => Math.abs(c(s) - p) < 1); })()"""), 'погода: значок, температура й місто по центру плашки')
    check(await page.evaluate("!window.TabixFirebase"), 'Firebase не вантажиться без входу')
    check(await page.evaluate("getComputedStyle(document.querySelector('#controls')).opacity") == '0', 'меню Tabix сховане за краєм')
    await hover_handle(page); await asyncio.sleep(.6)
    check(await page.evaluate("getComputedStyle(document.querySelector('#controls')).opacity") == '1', 'стрілка біля краю висуває меню')
    order_ok = await page.evaluate("""(() => { const ids = [...document.querySelectorAll('#tools .tool')].filter(b => !b.hidden).map(b => [b.id, b.getBoundingClientRect().x]);
      ids.sort((a, b) => a[1] - b[1]); return ids.map(x => x[0]).join(','); })()""")
    check(order_ok == 't-edit,t-wall,t-about,t-settings', f'панель: значки по порядку, шестерня біля краю ({order_ok})')
    check(await page.evaluate("[...document.querySelectorAll('#tools .tool')].every(b => b.title && b.getAttribute('aria-label'))"), 'панель: у значків є підказки')
    # назва під плиткою при наведенні лишається читабельною на шпалерах (а не темніє до невидимості)
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), wallpaper: 'graphite', theme: 'dark' }))()"); await asyncio.sleep(.6)
    lb = await page.locator('a.tile >> nth=0').bounding_box()
    await page.mouse.move(lb['x'] + lb['width'] / 2, lb['y'] + 20); await asyncio.sleep(.4)
    check(await page.evaluate("getComputedStyle(document.querySelector('a.tile .label')).color") == 'rgb(255, 255, 255)', 'темні шпалери: назва при наведенні світла')
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), theme: 'light' }))()"); await asyncio.sleep(.6)
    check(await page.evaluate("document.body.classList.contains('has-wall') && !document.body.classList.contains('wall-dark')"), 'світла тема: шпалери «Графіт» світлі')
    check(await page.evaluate("getComputedStyle(document.querySelector('#wall-img')).backgroundColor") == 'rgb(232, 232, 235)', 'світла тема: світла версія кольору')
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), wallpaper: 'none', theme: 'auto' }))()"); await asyncio.sleep(.6)
    await page.mouse.move(5, 5)
    await page.click('#t-edit'); await asyncio.sleep(.2)
    check(await page.evaluate("document.body.classList.contains('editing')"), 'режим редагування')
    order = "[...document.querySelectorAll('.cell')].map(c => c.dataset.id).join(',')"
    before = await page.evaluate(order)
    # мишкою: перша плитка на місце третьої
    b1 = await page.locator('.cell >> nth=0').bounding_box(); b3 = await page.locator('.cell >> nth=2').bounding_box()
    await page.mouse.move(b1['x'] + b1['width'] / 2, b1['y'] + 30); await page.mouse.down()
    for i in range(1, 11):
        await page.mouse.move(b1['x'] + b1['width'] / 2 + (b3['x'] - b1['x']) * i / 10, b1['y'] + 30)
    await page.mouse.up(); await asyncio.sleep(.4)
    after = await page.evaluate(order)
    check(after.split(',')[2] == before.split(',')[0], 'перетягування мишкою')
    check(not await page.evaluate("document.querySelector('#editor').open"), 'після перетягування редактор не відкривається')
    # звичайний клік мишкою по плитці в режимі редагування відкриває її для правки
    bx = await page.locator('.cell >> nth=1').bounding_box()
    await page.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + 30); await asyncio.sleep(.4)
    check(await page.evaluate("document.querySelector('#editor').open"), 'клік по плитці в режимі редагування відкриває редактор')
    await page.keyboard.press('Escape'); await asyncio.sleep(.2)
    check(await page.evaluate("document.body.classList.contains('editing') && !document.querySelector('#editor').open"), 'після закриття редактора режим редагування лишається')
    # пальцем (CDP touch)
    cdp = await page.context.new_cdp_session(page)
    b1 = await page.locator('.cell >> nth=0').bounding_box(); b2 = await page.locator('.cell >> nth=1').bounding_box()
    y = b1['y'] + 30
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': b1['x'] + 40, 'y': y}]})
    for i in range(1, 11):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': b1['x'] + 40 + (b2['x'] - b1['x'] + 20) * i / 10, 'y': y}]})
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await asyncio.sleep(.4)
    after2 = await page.evaluate(order)
    check(after2.split(',')[1] == after.split(',')[0], 'перетягування пальцем')
    # клавіатурою
    await page.focus('.cell >> nth=0 >> .tile'); await page.keyboard.press('ArrowRight'); await asyncio.sleep(.3)
    after3 = await page.evaluate(order)
    check(after3.split(',')[1] == after2.split(',')[0], 'перестановка стрілками')
    check('позиція 2' in await page.evaluate("document.querySelector('#sr-live').textContent"), 'оголошення для екранного читача')
    await page.emulate_media(reduced_motion='reduce')
    check(await page.evaluate("getComputedStyle(document.querySelector('.cell')).animationName") == 'none', 'без погойдування при reduced-motion')
    await page.emulate_media(reduced_motion='no-preference')
    await page.click('#btn-done')
    # панель з клавіатури: фокус на значку висуває її
    await page.focus('#t-settings'); await asyncio.sleep(.5)
    check(await page.evaluate("getComputedStyle(document.querySelector('#controls')).opacity") == '1', 'панель: висувається з клавіатури')
    await page.evaluate("document.activeElement.blur()"); await page.mouse.click(5, 300); await asyncio.sleep(.6)
    await page.click('.add'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelectorAll('.gitem').length") > 10, 'галерея популярних')
    await page.fill('#e-gsearch', 'нова пошта'); await asyncio.sleep(.2)
    await page.click('.gitem >> nth=0'); await page.click('#editor .primary'); await asyncio.sleep(.6)
    check(await page.evaluate("document.querySelectorAll('.cell').length") == len(SITES) + 1, 'плитку додано з галереї')
    await reveal(page); await page.click('#t-settings'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelector('#settings').open"), 'налаштування відкриваються')
    gaps = []
    for g in ['compact', 'normal', 'wide']:
        await page.click(f'#s-gap button[data-v="{g}"]'); await asyncio.sleep(.2)
        gaps.append(await page.evaluate("parseFloat(getComputedStyle(document.querySelector('#grid')).columnGap)"))
    check(gaps[0] < gaps[1] < gaps[2] and abs(gaps[0] / gaps[1] - .6) < .02 and abs(gaps[2] / gaps[1] - 1.5) < .02, f'відступи між плитками: 0.6 · 1 · 1.5 ({gaps})')
    check(await page.evaluate("[...document.querySelectorAll('#settings .seg')].every((x) => x.children.length >= 2 && x.children.length <= 3)"), 'правило трьох: кожен вибір має 2–3 варіанти')
    check(await page.evaluate("document.querySelector('#s-width .on').textContent") == 'Широка', 'стара ширина 73 стала «Широка»')
    await page.click('#s-lang button[data-v="en"]'); await asyncio.sleep(.6)
    check(await page.evaluate("document.querySelector('#settings-title').textContent + '|' + document.querySelector('#s-width .on').textContent + '|' + document.documentElement.lang") == 'Settings|Wide|en', 'мова: English перекладає інтерфейс')
    check(await page.evaluate("document.querySelector('#q').placeholder") == 'Search the web', 'мова: атрибути теж перекладено')
    await page.click('#s-lang button[data-v="uk"]'); await asyncio.sleep(.6)
    check(await page.evaluate("document.querySelector('#settings-title').textContent") == 'Налаштування', 'мова: повернення на українську')
    await page.keyboard.press('Escape'); await asyncio.sleep(.3)
    check(await page.evaluate("!document.querySelector('#settings #walls')"), 'шпалери винесено з налаштувань')
    await reveal(page); await page.click('#t-wall'); await asyncio.sleep(.3)
    hs = []
    for i in range(3):
        await page.click(f'#wall-kind button >> nth={i}'); await asyncio.sleep(.15)
        hs.append(await page.evaluate("Math.round(document.querySelector('#wallpapers .sheet').getBoundingClientRect().height)"))
    check(len(set(hs)) == 1, f'вікно шпалер однакової висоти в усіх розділах ({hs})')
    await page.click('#wall-kind button >> nth=0'); await asyncio.sleep(.15)
    check(await page.evaluate("document.querySelector('#wallpapers').open && document.querySelectorAll('#wallpapers .wall-opt').length >= 5"), 'вікно шпалер відкривається з панелі')
    check(await page.evaluate("[...document.querySelectorAll('#wall-kind button')].map(b => b.textContent).join('|')") == 'Колір|Текстура|Зображення', 'шпалери: розділи колір, текстура, зображення')
    check(await page.evaluate("document.querySelector('#wall-adjust').hidden"), 'шпалери: розмиття й затемнення лише для зображень')
    await page.click('#wall-kind button >> nth=1'); await asyncio.sleep(.2)
    check(await page.evaluate("document.querySelectorAll('#walls .wall-opt').length") == 6, 'текстури: 5 готових і своя')
    await page.click('#walls .wall-opt >> nth=0'); await asyncio.sleep(.3)
    check(await page.evaluate("document.body.classList.contains('has-wall') && getComputedStyle(document.querySelector('#wall-img')).backgroundSize.includes('28px')"), 'текстура «Клітинка» повторюється')
    await page.click('#wall-kind button >> nth=2'); await asyncio.sleep(.2)
    check(await page.evaluate("[...document.querySelectorAll('#walls .wall-opt span:last-child')].map(s => s.textContent).join('|')") == 'Фото дня|Рельєф|Своє фото', 'зображення: фото дня, рельєф, своє фото')
    await page.click('#walls .wall-opt >> nth=1'); await asyncio.sleep(.4)
    check(await page.evaluate("getComputedStyle(document.querySelector('#wall-img')).backgroundImage.includes('topo-')"), 'шпалери «Рельєф»')
    check(await page.evaluate("document.querySelector('#wall-adjust').hidden"), '«Рельєф»: розмиття й затемнення не потрібні')
    await page.click('#walls .wall-opt >> nth=0'); await asyncio.sleep(1.2)
    check(not await page.evaluate("document.querySelector('#wall-adjust').hidden"), 'фото: є розмиття й затемнення')
    check(await page.evaluate("document.querySelector('#wall-img').style.background.includes('OHR.TestWide_EN-US1_1920x1080.jpg')"), 'фото дня: шпалери з Bing')
    check('Тест Автор' in await page.evaluate("document.querySelector('#wall-credit').hidden ? '' : document.querySelector('#wall-credit').textContent"), 'фото дня: підпис місця й автора')
    await page.click('#wall-kind button >> nth=0'); await asyncio.sleep(.2)
    await page.click('#walls .wall-opt >> nth=0'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelector('#wall-credit').hidden"), 'фото дня: підпис зникає з іншими шпалерами')
    await page.keyboard.press('Escape'); await asyncio.sleep(.2)
    check(await page.evaluate("!document.querySelector('#wallpapers').open"), 'вікно шпалер закривається Esc')
    await reveal(page); await page.click('#t-settings'); await asyncio.sleep(.3)
    check(await page.evaluate("!document.querySelector('#settings #about-ver')"), '«Про Tabix» винесено з налаштувань')
    await page.click('#s-weather'); await asyncio.sleep(.2)
    check(await page.evaluate("[...document.querySelectorAll('#settings .weather-only')].every(r => r.hidden)"), 'погоду вимкнено: місто й назва міста сховані')
    await page.click('#s-weather'); await asyncio.sleep(.2)
    check(await page.evaluate("[...document.querySelectorAll('#settings .weather-only')].every(r => !r.hidden)"), 'погоду ввімкнено: налаштування погоди знову видно')
    await page.keyboard.press('Escape'); await asyncio.sleep(.3)
    await reveal(page); await page.click('#t-about'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelector('#about').open"), 'вікно «Про Tabix» відкривається значком «і»')
    check(await page.evaluate("document.querySelector('#about .about-note a[href*=\"open-meteo\"]') !== null"), 'джерело погоди вказано в «Про Tabix»')
    check(await page.evaluate("!document.querySelector('.sign') && !document.querySelector('#s-sign')"), 'підпису автора немає')
    check(await page.evaluate("[...document.querySelectorAll('#about .link-row')].map(a => a.href.replace(/^https:\\/\\/tabix\\.web\\.app\\/(en\\/)?/, '')).join(',')") == ',news,contact,privacy', '«Про Tabix»: сайт, що нового, написати нам, приватність')
    check(await page.evaluate("getComputedStyle(document.querySelector('#update-status')).display") == 'none', '«Про Tabix»: порожній статус оновлення не займає місця')
    if await page.evaluate("TabixPlatform.kind") == 'extension':
        await page.route('https://raw.githubusercontent.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
            headers={'access-control-allow-origin': '*'}, body=json.dumps({'version': '9.9.9'})))
        await page.click('#b-update'); await asyncio.sleep(.8)
        check('9.9.9' in await page.evaluate("document.querySelector('#update-status').textContent"), 'перевірка оновлення: є нова версія')
        await page.unroute('https://raw.githubusercontent.com/**')
        await page.route('https://raw.githubusercontent.com/**', lambda r: r.fulfill(status=200, content_type='application/json',
            headers={'access-control-allow-origin': '*'}, body=json.dumps({'version': '0.0.1'})))
        await page.click('#b-update'); await asyncio.sleep(.8)
        check(await page.evaluate("document.querySelector('#update-status').textContent") == 'У вас найновіша версія', 'перевірка оновлення: найновіша')
    else:
        check(await page.evaluate("document.querySelector('#b-update').hidden"), 'вебверсія: кнопки оновлення немає')
    check(await page.evaluate("/^\\d+\\.\\d+\\.\\d+$/.test(document.querySelector('#about-ver').textContent)"), 'версія в «Про Tabix»')
    await page.keyboard.press('Escape'); await asyncio.sleep(.3)
    await reveal(page); await page.click('#t-settings'); await asyncio.sleep(.3)
    await asyncio.sleep(.8)
    check(await page.evaluate("!!window.TabixFirebase"), 'Firebase підвантажується при відкритті налаштувань')
    await page.fill('#s-city', 'Киї'); await asyncio.sleep(.8); await page.keyboard.press('Enter'); await asyncio.sleep(.5)
    check(await page.evaluate("document.querySelector('#w-city').textContent") == 'Київ', 'пошук міста для погоди')
    await page.keyboard.press('Escape')
    check(not errs, 'без помилок JS' + ('' if not errs else ': ' + errs[0]))

async def offline(ctx, page):
    """Без інтернету розширення мусить показати свої плитки, а не помилку."""
    print('Розширення без інтернету')
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.evaluate("(async () => TabixStore.saveSettings({ ...(await TabixStore.loadSettings()), wallpaper: 'potd', lang: 'uk' }))()")
    await asyncio.sleep(.6)
    await page.reload(); await asyncio.sleep(1.5)
    before = await page.evaluate("[document.querySelectorAll('.cell').length, document.querySelectorAll('.icon.preset').length]")
    await page.unroute('https://api.open-meteo.com/**'); await page.unroute('https://www.bing.com/HPImageArchive.aspx*'); await page.unroute('https://www.bing.com/th*')
    await ctx.set_offline(True)
    # кеш погоди застарів, а сайти недоступні: так буває, коли ноутбук відкрили без мережі
    await page.evaluate("TabixPlatform.storage.local.set({ weatherCache: null })")
    await page.reload(); await asyncio.sleep(2)
    after = await page.evaluate("[document.querySelectorAll('.cell').length, document.querySelectorAll('.icon.preset').length]")
    check(after[0] == before[0] and after[0] > 0, f'офлайн: усі плитки на місці ({after[0]} з {before[0]})')
    check(await page.evaluate("[...document.querySelectorAll('.cell .label')].every((l) => l.textContent.trim().length > 0)"), 'офлайн: назви плиток є')
    check(after[1] == before[1], 'офлайн: готові плитки зі своїми знаками')
    check(await page.evaluate("document.querySelector('#w-temp').textContent") == '—', 'офлайн без даних погоди: тире замість температури')
    check(await page.evaluate("document.body.classList.contains('has-wall')"), 'офлайн: фото дня з кешу')
    await page.evaluate("""(async () => { const s = await TabixStore.loadSettings(); const c = s.city;
      await TabixPlatform.storage.local.set({ weatherCache: { key: c.lat.toFixed(3) + ',' + c.lon.toFixed(3), t: Date.now() - 3600e3,
        data: { temperature_2m: 7, apparent_temperature: 5, weather_code: 3, is_day: 1 } } }); })()""")
    await page.reload(); await asyncio.sleep(1.5)
    check(await page.evaluate("document.querySelector('#w-temp').textContent") == '7°', 'офлайн: остання відома погода (годину тому)')
    await reveal(page); await page.click('#t-wall'); await asyncio.sleep(.3)
    check(await page.evaluate("document.querySelector('#wallpapers').open"), 'офлайн: панель працює')
    await page.keyboard.press('Escape'); await asyncio.sleep(.2)
    await page.screenshot(path=str(ROOT / '.shots' / 'offline.png'))
    check(not errs, 'офлайн: без помилок JS' + ('' if not errs else ': ' + errs[0]))
    await ctx.set_offline(False)

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8790', '-d', str(ROOT / 'site')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run([sys.executable, str(ROOT / 'scripts' / 'build-site.py')], check=True, stdout=subprocess.DEVNULL)
    await asyncio.sleep(.8)
    try:
        async with async_playwright() as p:
            with tempfile.TemporaryDirectory() as prof:
                ctx = await p.chromium.launch_persistent_context(prof, headless=True, executable_path=CHROME,
                    args=[f'--disable-extensions-except={ROOT}', f'--load-extension={ROOT}', '--headless=new'], viewport={'width': 1280, 'height': 900})
                await ctx.route('**/*', lambda r: r.abort() if any(h in r.request.url.split('/')[2] for h in ('googleapis', 'firebaseapp', 'firebaseio', 'gstatic', 'google.com')) else r.continue_())
                page = await ctx.new_page(); await page.goto('chrome://newtab')
                await exercise(page, 'Розширення')
                await offline(ctx, page)
                await ctx.close()
            b = await p.chromium.launch(executable_path=CHROME, args=['--headless=new'])
            page = await b.new_page(viewport={'width': 1280, 'height': 900})
            await page.route('**/*', lambda r: r.abort() if any(h in r.request.url.split('/')[2] for h in ('googleapis', 'firebaseapp', 'firebaseio', 'gstatic', 'google.com')) else r.continue_())
            await page.goto('http://localhost:8790/app/')
            await exercise(page, 'Веб-версія')
            # «Поділитися» з іншого застосунку (Android) → редактор нової плитки з адресою
            await page.goto('http://localhost:8790/app/?title=%D0%9F%D1%80%D0%B8%D0%BA%D0%BB%D0%B0%D0%B4&text=%D0%B4%D0%B8%D0%B2%D0%B8%D1%81%D1%8C%20https%3A%2F%2Fexample.org%2Fpage')
            await asyncio.sleep(1.2)
            check(await page.evaluate("document.querySelector('#editor').open && document.querySelector('#e-url').value === 'https://example.org/page' && document.querySelector('#e-name').value === 'Приклад'"), 'поділилися посиланням → нова плитка з адресою')
            check(await page.evaluate("location.search") == '', 'адресний рядок очищено після «Поділитися»')
            await b.close()
    finally:
        srv.kill()
    print('\n' + ('УСЕ ГАРАЗД' if not fails else f'ПОМИЛОК: {len(fails)}'))
    sys.exit(1 if fails else 0)

asyncio.run(main())
