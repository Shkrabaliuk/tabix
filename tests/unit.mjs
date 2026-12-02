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
  for (const f of ['platform.js', 'i18n.js', 'util.js', 'presets.js', 'storage.js', 'settings.js']) {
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

test('фото дня: відбір горизонтальних фото, запасні дні, кеш на добу', async () => {
  const ctx = context();
  vm.runInContext(fs.readFileSync(ROOT + 'potd.js', 'utf8'), ctx, { filename: 'potd.js' });
  const img = (w, h, name = 'A.jpg') => ({ image: {
    title: 'File:' + name, file_page: 'https://commons.wikimedia.org/wiki/File:' + name,
    image: { source: 'https://upload.wikimedia.org/x/' + name, width: w, height: h },
    thumbnail: { source: `https://upload.wikimedia.org/x/thumb/960px-${name}`, width: 960, height: 600 },
    artist: { text: 'Автор' }, license: { type: 'CC BY-SA 4.0' } } });
  const calls = [];
  const feed = { '2026/12/02': img(1200, 1800, 'Tall.jpg'), '2026/12/01': img(4000, 2500, 'Wide.jpg') };
  const fetchFn = async (u) => { calls.push(u); const d = u.split('/featured/')[1]; return { ok: true, json: async () => feed[d] || {} }; };
  const now = new Date('2026-12-02T10:00:00Z');
  const p = await ctx.TabixPhoto.get(fetchFn, now);
  assert.equal(p.day, '2026/12/01', 'вертикальне фото пропущено, взято вчорашнє');
  assert.ok(p.url.includes('/1920px-Wide.jpg'), 'прев’ю 1920 px');
  assert.equal(p.artist, 'Автор');
  assert.equal(calls.length, 2);
  await ctx.TabixPhoto.get(fetchFn, now);
  assert.equal(calls.length, 2, 'повторно в той самий день — без мережі');
  assert.equal(ctx.TabixPhoto._pick({ image: { width: 4000, height: 2500, source: 'https://evil.example/a.jpg' }, thumbnail: { source: 'https://evil.example/t.jpg' } }, 'x'), null, 'чужі адреси відкидаються');
});
