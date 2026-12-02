// Модульні тести Tabix (без браузера): node tests/unit.mjs
// Класичні скрипти завантажуються у vm-контекст через той самий шов,
// що й вебверсія: адаптер вебверсії в platform.js поверх localStorage.
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const ROOT = new URL('..', import.meta.url).pathname;
function context() {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    get length() { return store.size; }
  };
  // Object.keys(localStorage) у шимі
  const ls = new Proxy(localStorage, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (t, k) => store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : Reflect.getOwnPropertyDescriptor(t, k) });
  const ctx = { console, URL, setTimeout, clearTimeout, localStorage: ls, addEventListener() {}, document: { querySelector: () => null } };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['platform.js', 'i18n.js', 'util.js', 'presets.js', 'storage.js', 'settings.js', 'wallpaper.js']) {
    vm.runInContext(fs.readFileSync(ROOT + f, 'utf8'), ctx, { filename: f });
  }
  return ctx;
}
const run = (ctx, code) => vm.runInContext(code, ctx);

test('hostOf і normalizeUrl', () => {
  const c = context();
  assert.equal(run(c, "hostOf('https://www.olx.ua/uk/')"), 'olx.ua');
  assert.equal(run(c, "hostOf('не адреса')"), '');
  assert.equal(run(c, "normalizeUrl('olx.ua')"), 'https://olx.ua/');
  assert.equal(run(c, "normalizeUrl('  ')"), '');
  assert.equal(run(c, "normalizeUrl('http://localhost:3000')"), 'http://localhost:3000/');
  assert.equal(run(c, "normalizeUrl('javascript:alert(1)')"), '', 'javascript: заборонено');
  assert.equal(run(c, "normalizeUrl('data:text/html,<b>x</b>')"), '', 'data: заборонено');
  assert.equal(run(c, "normalizeUrl('file:///etc/passwd')"), '', 'file: заборонено');
});

test('isNewerVersion порівнює числа, а не рядки', () => {
  const c = context();
  assert.equal(run(c, "isNewerVersion('0.10.0', '0.9.3')"), true);
  assert.equal(run(c, "isNewerVersion('0.9.0', '0.9.0')"), false);
  assert.equal(run(c, "isNewerVersion('0.9', '0.9.0')"), false);
  assert.equal(run(c, "isNewerVersion('0.8.9', '0.9.0')"), false);
  assert.equal(run(c, "isNewerVersion('1.0.0', '0.99.99')"), true);
});

test('шпалери: колір, текстура, зображення; без картинки шпалер немає', () => {
  const c = context();
  const st = (id, a, dark = true) => JSON.parse(run(c, `JSON.stringify(TabixWallpaper.style(${JSON.stringify(id)}, ${JSON.stringify(a || {})}, ${dark}))`));
  assert.equal(st('none').has, false);
  assert.deepEqual([st('graphite').has, st('graphite').kind, st('graphite').adjustable], [true, 'color', false]);
  assert.equal(st('grid').kind, 'texture');
  assert.equal(st('potd').has, false, 'фото дня ще не завантажилось');
  const p = st('potd', { photo: { url: 'https://www.bing.com/th?id=OHR.X_1920x1080.jpg' } });
  assert.ok(p.has && p.adjustable && p.background.includes('cover'));
  assert.equal(st('texture').has, false, 'своєї текстури ще немає');
  const t = st('texture', { texture: 'data:image/png;base64,QUJD' });
  assert.ok(t.has && t.background.includes('repeat') && !t.adjustable);
  assert.equal(st('custom', { custom: 'javascript:alert(1)' }).has, false, 'лише data-URL картинок');
  assert.equal(JSON.parse(run(c, `JSON.stringify(TabixWallpaper.thumb('custom', {}))`)).icon, 'upload');
  // колір, текстура й «Рельєф» підлаштовуються під тему; фото завжди «темні»
  assert.notEqual(st('graphite', {}, true).background, st('graphite', {}, false).background);
  assert.equal(st('graphite', {}, false).dark, false, 'світла тема — світлі шпалери');
  assert.ok(st('topo', {}, false).background.includes('topo-light') && st('topo', {}, true).background.includes('topo-dark'));
  assert.equal(st('potd', { photo: { url: 'https://www.bing.com/x.jpg' } }, false).dark, true, 'на фото текст завжди світлий');
  for (const [id, w] of Object.entries(JSON.parse(run(c, 'JSON.stringify(TabixSettings.WALLPAPERS)')))) {
    if (!w.photo && id !== 'none' && id !== 'texture') assert.ok(w.dark && w.light, id + ': є обидві версії');
  }
});

test('isDataImage пропускає лише base64-картинки', () => {
  const c = context();
  assert.equal(run(c, "isDataImage('data:image/webp;base64,QUJD')"), true);
  assert.equal(run(c, "isDataImage('data:image/png,\")};body{x')"), false);
  assert.equal(run(c, "isDataImage('data:text/html;base64,QUJD')"), false);
  assert.equal(run(c, "isDataImage(null)"), false);
});

test('каталог заготовок: унікальні id і домени, валідні кольори', () => {
  const c = context();
  const presets = run(c, 'TABIX_PRESETS');
  assert.ok(presets.length > 200);
  assert.equal(new Set(presets.map((p) => p.id)).size, presets.length, 'дублікати id');
  const seen = new Map();
  for (const p of presets) {
    assert.match(p.color, /^[0-9A-F]{6}$/i, p.id + ': колір');
    assert.ok(p.glyph || p.text, p.id + ': немає знака');
    if (p.glyph) assert.ok(fs.existsSync(new URL('../' + p.glyph, import.meta.url)), p.id + ': немає файлу ' + p.glyph);
    for (const d of p.domains) {
      assert.ok(!seen.has(d), `домен ${d} у ${seen.get(d)} і ${p.id}`);
      seen.set(d, p.id);
    }
  }
});

test('збереження закладок: шматки по 8 КБ, картинки окремо, rev', async () => {
  const c = context();
  const big = Array.from({ length: 120 }, (_, i) => ({ id: 'b' + i, name: 'Сайт ' + i, url: 'https://example' + i + '.com/' + 'x'.repeat(60), icon: 'site', bg: 'auto' }));
  big[3].icon = 'custom'; big[3].image = 'data:image/webp;base64,AAAA';
  c.big = big;
  await run(c, 'TabixStore.saveBookmarks(big, 42)');
  const sync = await run(c, "TabixPlatform.storage.sync.get(null)");
  assert.ok(sync.bmCount > 1, 'має бути кілька шматків');
  for (let i = 0; i < sync.bmCount; i++) assert.ok(sync['bm' + i].length <= 7000);
  assert.equal(sync.rev, 42);
  assert.ok(!JSON.stringify(sync).includes('data:image'), 'картинки не мають іти в sync');
  const back = await run(c, 'TabixStore.loadBookmarks()');
  assert.equal(back.length, 120);
  assert.equal(back[3].image, 'data:image/webp;base64,AAAA');
  // менше закладок — зайві шматки видаляються
  c.small = big.slice(0, 2);
  await run(c, 'TabixStore.saveBookmarks(small)');
  const sync2 = await run(c, "TabixPlatform.storage.sync.get(null)");
  assert.equal(sync2.bmCount, 1);
  assert.equal(sync2.bm1, undefined);
  assert.equal(Object.keys(await run(c, "TabixPlatform.storage.local.get(null)")).filter((k) => k.startsWith('img:')).length, 0);
});

test('site-only зберігається, невідомий режим значка стає site', async () => {
  const c = context();
  c.list = [{ id: 'a', url: 'https://x.com', icon: 'site-only' }, { id: 'b', url: 'https://y.com', icon: 'щось' }];
  await run(c, 'TabixStore.saveBookmarks(list)');
  const back = await run(c, 'TabixStore.loadBookmarks()');
  assert.equal(back.map((b) => b.icon).join(','), 'site-only,site');
});

test('переклади: однаковий набір ключів у всіх мовах, змінні збігаються', () => {
  const c = vm.createContext({ navigator: { languages: ['en-US'] } });
  vm.runInContext(fs.readFileSync(ROOT + 'i18n.js', 'utf8') + ';this.I = TabixI18n;', c);
  const D = c.I._dict, langs = Object.keys(D);
  assert.ok(langs.includes('uk') && langs.includes('en'));
  const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
  for (const l of langs) {
    assert.deepEqual(Object.keys(D[l]).sort().join(','), Object.keys(D.uk).sort().join(','), 'ключі в ' + l);
    for (const k of Object.keys(D.uk)) assert.equal(vars(D[l][k]), vars(D.uk[k]), `змінні ${l}:${k}`);
  }
  assert.equal(c.I.lang, 'en', 'англійський браузер → en');
  c.I.setLang('uk');
  assert.equal(c.I.t('tile.moved', { name: 'X', pos: 2, total: 5 }), '«X»: позиція 2 з 5');
});

test('ключі перекладів, які використовує код, існують', () => {
  const c = vm.createContext({ navigator: { languages: ['uk'] } });
  vm.runInContext(fs.readFileSync(ROOT + 'i18n.js', 'utf8') + ';this.I = TabixI18n;', c);
  const keys = new Set(Object.keys(c.I._dict.uk));
  const src = ['newtab.html', 'newtab.js', 'settings.js', 'weather.js', 'cloud.js', 'background.js'].map((f) => fs.readFileSync(ROOT + f, 'utf8')).join('\n');
  const used = new Set([
    ...[...src.matchAll(/\btr\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...src.matchAll(/TabixI18n\.t\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...src.matchAll(/data-i18n="([\w.]+)"/g)].map((m) => m[1]),
    ...[...src.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap((m) => m[1].split(';').map((x) => x.split(':')[1].trim())),
    ...[...src.matchAll(/'(opt\.\w+|wall\.\w+)'/g)].map((m) => m[1])
  ]);
  const missing = [...used].filter((k) => !k.endsWith('.') && !keys.has(k)); // 'corner.' + v — динамічні префікси
  assert.deepEqual(missing, []);
  // і навпаки: у словнику немає забутих ключів, яких код уже не використовує
  const unused = [...keys].filter((k) => !/^(wmo|corner)\./.test(k) && !src.includes("'" + k + "'") && !src.includes('"' + k + '"') && !src.includes(':' + k) && !src.includes(': ' + k));
  assert.deepEqual(unused, []);
});

test('налаштування: старі й чужі значення стають коректними (правило трьох, шпалери)', () => {
  const c = context();
  const n = run(c, `JSON.stringify(TabixSettings.normalize({ columns: 6, width: 73, dim: 33, gap: 'huge', wallpaper: 'aurora', weatherLink: 'yr', lang: 'xx' }))`);
  const s = JSON.parse(n);
  assert.equal(s.columns, 5);
  assert.equal(s.width, 80);
  assert.equal(s.dim, 25);
  assert.equal(s.gap, 'normal');
  assert.equal(s.wallpaper, 'graphite');
  assert.equal(s.lang, 'auto');
  assert.ok(!('weatherLink' in s));
  assert.equal(JSON.parse(run(c, `JSON.stringify(TabixSettings.normalize({ wallpaper: 'ocean' }))`)).wallpaper, 'slate');
  assert.equal(JSON.parse(run(c, `JSON.stringify(TabixSettings.normalize({ wallpaper: '__proto__' }))`)).wallpaper, 'none');
  const kinds = JSON.parse(run(c, `JSON.stringify(Object.values(TabixSettings.WALLPAPERS).map(w => w.kind))`));
  for (const k of ['color', 'texture', 'image']) assert.ok(kinds.includes(k), 'є шпалери виду ' + k);
  assert.ok(kinds.every((k) => ['color', 'texture', 'image'].includes(k)), 'у кожних шпалер відомий вид');
  assert.equal(JSON.parse(run(c, `JSON.stringify(TabixSettings.normalize(null))`)).columns, 4);
});

test('налаштування: часті зміни зливаються в один запис, pending тримається до запису', async () => {
  const c = context();
  run(c, `globalThis.__writes = 0; const orig = TabixStore.saveSettings.bind(TabixStore); TabixStore.saveSettings = (s) => { __writes++; return orig(s); };`);
  run(c, `TabixSettings.save({ a: 1 }); TabixSettings.save({ a: 2 }); TabixSettings.save({ a: 3 });`);
  assert.equal(run(c, 'TabixSettings.pending'), true);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(run(c, '__writes'), 1);
  assert.equal(run(c, 'TabixSettings.pending'), false);
  assert.equal(JSON.parse(run(c, `localStorage.getItem('tabix:sync:settings')`)).a, 3);
});

test('фото дня: Bing, запасне дзеркало, перевірка не частіше ніж раз на 3 години', async () => {
  const ctx = context();
  vm.runInContext(fs.readFileSync(ROOT + 'potd.js', 'utf8'), ctx, { filename: 'potd.js' });
  const bing = { images: [{ startdate: '20261202', urlbase: '/th?id=OHR.Valletta_EN-US1', title: 'Dawn', copyright: 'Valletta, Malta (© A/Getty Images)', copyrightlink: 'https://www.bing.com/search?q=valletta' }] };
  const mirror = [{ title: 'Penguins', copyright: '© B', fullUrl: 'https://img.peapix.com/abc_1920.jpg', thumbUrl: 'https://img.peapix.com/abc_640.jpg', pageUrl: 'https://peapix.com/bing/1', date: '2026-12-01' }];
  const calls = [];
  let bingWorks = true;
  const fetchFn = async (u) => { calls.push(u);
    if (u.includes('bing.com')) { if (!bingWorks) throw new TypeError('Failed to fetch'); return { ok: true, json: async () => bing }; }
    return { ok: true, json: async () => mirror }; };
  const now = new Date('2026-12-02T10:00:00Z');
  const p = await ctx.TabixPhoto.get(fetchFn, now);
  assert.equal(p.url, 'https://www.bing.com/th?id=OHR.Valletta_EN-US1_1920x1080.jpg');
  assert.equal(p.thumb, 'https://www.bing.com/th?id=OHR.Valletta_EN-US1_400x240.jpg');
  assert.equal(p.day, '2026-12-02'); assert.ok(p.caption.includes('Valletta'));
  assert.equal(calls.length, 1);
  await ctx.TabixPhoto.get(fetchFn, new Date('2026-12-02T23:00:00Z'));
  assert.equal(calls.length, 1, 'сьогоднішнє фото вже є — без мережі');
  // вебверсія: Bing не пускає — беремо дзеркало
  const ctx2 = context();
  vm.runInContext(fs.readFileSync(ROOT + 'potd.js', 'utf8'), ctx2, { filename: 'potd.js' });
  bingWorks = false;
  const m = await ctx2.TabixPhoto.get(fetchFn, now);
  assert.equal(m.url, 'https://img.peapix.com/abc_1920.jpg');
  const n = calls.length;
  await ctx2.TabixPhoto.get(fetchFn, new Date('2026-12-02T11:00:00Z'));
  assert.equal(calls.length, n, 'вчорашнє з дзеркала: повторна перевірка лише через 3 години');
  await ctx2.TabixPhoto.get(fetchFn, new Date('2026-12-02T14:00:00Z'));
  assert.ok(calls.length > n, 'через 3 години перевіряє знову');
  assert.equal(ctx.TabixPhoto._fromBing({ images: [{ startdate: '20261202', urlbase: '//evil.example/x' }] }), null, 'чужі адреси відкидаються');
  assert.equal(ctx.TabixPhoto._fromMirror([{ fullUrl: 'https://evil.example/a.jpg', thumbUrl: 'https://evil.example/t.jpg', date: '2026-12-01' }]), null);
});
