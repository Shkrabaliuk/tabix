'use strict';
/* =========================================================
   Tabix — налаштування

   Інтерфейс (TabixSettings):
     DEFAULTS, CHOICES, WALLPAPERS — словник налаштувань
     normalize(s)   — будь-які збережені (старі, з хмари, з іншої версії) налаштування
                      → коректні: правило трьох, перейменовані шпалери, значення за замовчуванням
     load()         — прочитати зі сховища, нормалізувати, увімкнути мову інтерфейсу
     save(s)        — записати із затримкою 400 мс (часті зміни зливаються в один запис)
     pending        — true, поки запис чекає; тоді сторінка не перечитує сховище,
                      інакше відповідь на попередній запис відкотить щойно зроблений вибір
     onError(fn)    — що робити, якщо запис не вдався

   Залежності: i18n.js (мова, назви), storage.js (TabixStore).
   ========================================================= */
const TabixSettings = (() => {
const DEFAULTS = {
  wallpaper: 'none', blur: 0, dim: 25,
  columns: 4, labels: true, width: 60, gap: 'normal',
  weather: true, showCity: true,
  city: TabixI18n.lang === 'uk'
    ? { name: 'Вінниця', region: 'Вінницька область', lat: 49.2328, lon: 28.481 }
    : { name: 'Kyiv', region: 'Kyiv', lat: 50.4501, lon: 30.5234 },
  theme: 'auto', search: true, corner: 'br', addAt: 'grid', openIn: 'same', lang: 'auto'
};

// Спокійні шпалери без «неонових» градієнтів (див. аудит 0.7.3).
const WALLPAPERS = {
  none:     { name: 'wall.none', css: '' },
  potd:     { name: 'wall.potd', css: '' }, // фото дня Bing (potd.js)
  graphite: { name: 'wall.graphite', css: 'radial-gradient(70% 60% at 20% 0%, #4a4a52 0%, transparent 62%), radial-gradient(60% 60% at 90% 100%, #2c2c31 0%, transparent 60%), #17171a' },
  slate:    { name: 'wall.slate', css: 'radial-gradient(70% 60% at 15% 0%, #5d6c80 0%, transparent 62%), linear-gradient(165deg, #3a4656, #151b24)' },
  forest:   { name: 'wall.forest', css: 'linear-gradient(160deg, #3b5f4b, #12241b)' },
  custom:   { name: 'wall.custom', css: '' }
};
const RENAMED_WALLPAPERS = { aurora: 'graphite', ocean: 'slate', sand: 'graphite' }; // до 0.7.3 / 0.8.0

/* Правило трьох (docs/adr/0006): кожне налаштування має три вивірені варіанти.
   Значення лишаються числами, щоб старі збереження й хмара залишались сумісними. */
const CHOICES = {
  columns: [[3, '3'], [4, '4'], [5, '5']],
  width:   [[45, 'opt.narrow'], [60, 'opt.normal'], [80, 'opt.wideF']],
  blur:    [[0, 'opt.none'], [8, 'opt.light'], [24, 'opt.strong']],
  dim:     [[0, 'opt.none'], [25, 'opt.light'], [50, 'opt.strong']],
  gap:     [['compact', 'opt.compact'], ['normal', 'opt.normalN'], ['wide', 'opt.wide']],
  theme:   [['auto', 'opt.auto'], ['light', 'opt.themeLight'], ['dark', 'opt.themeDark']],
  lang:    TabixI18n.LANGS, // Авто · Українська · English
  addAt:   [['grid', 'opt.addGrid'], ['menu', 'opt.addMenu']], // дві природні позиції — виняток з правила трьох
  openIn:  [['same', 'opt.openSame'], ['new', 'opt.openNew']]  // де відкривати сайт з плитки; теж лише два природні варіанти
};

function normalize(s) {
  const out = { ...DEFAULTS, ...(s || {}) };
  for (const [key, opts] of Object.entries(CHOICES)) {
    const vals = opts.map((o) => o[0]);
    if (vals.includes(out[key])) continue;
    if (typeof vals[0] === 'number' && Number.isFinite(Number(out[key]))) {
      const n = Number(out[key]);
      out[key] = vals.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
    } else out[key] = DEFAULTS[key];
  }
  out.wallpaper = RENAMED_WALLPAPERS[out.wallpaper] || out.wallpaper;
  if (!Object.prototype.hasOwnProperty.call(WALLPAPERS, out.wallpaper)) out.wallpaper = DEFAULTS.wallpaper;
  delete out.weatherLink; // прибрано в 0.7.0 (ADR 0010)
  delete out.signature;   // підпис автора прибрано в 0.9.0
  return out;
}

let timer = null, pending = false, errorHandler = () => {};
function save(s) {
  clearTimeout(timer);
  pending = true;
  timer = setTimeout(() => {
    TabixStore.saveSettings(s).catch((e) => errorHandler(e)).finally(() => { pending = false; });
  }, 400);
}
async function load() {
  const s = normalize(await TabixStore.loadSettings());
  TabixI18n.setLang(s.lang);
  return s;
}

return { DEFAULTS, CHOICES, WALLPAPERS, normalize, load, save, get pending() { return pending; }, onError(fn) { errorHandler = fn; } };
})();
if (typeof window !== 'undefined') window.TabixSettings = TabixSettings;
