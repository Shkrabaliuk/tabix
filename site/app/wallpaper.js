'use strict';
/* =========================================================
   Tabix — шпалери (ADR 0013).

   Інтерфейс:
     TabixWallpaper.style(id, assets) → { has, kind, background, adjustable }
     TabixWallpaper.thumb(id, assets) → { background } або { icon: 'photo' | 'upload' }
       assets = { photo, custom, texture } — фото дня, своє фото, своя текстура (data-URL)

   Всередині сховано: три види шпалер (колір, текстура, зображення), як кожен малюється
   і коли шпалер «немає» (фото дня ще не завантажилось, свого фото не вибрано).
   Залежності: settings.js (WALLPAPERS), util.js (isDataImage).
   ========================================================= */
const TabixWallpaper = (() => {
  const W = () => TabixSettings.WALLPAPERS;
  const DARK = '#1c1c1e';

  function style(id, a = {}) {
    const w = W()[id] || W().none;
    const kind = w.kind;
    let background = '';
    if (id === 'potd' && a.photo) background = `${DARK} center / cover no-repeat url("${a.photo.url}")`;
    else if (id === 'custom' && isDataImage(a.custom)) background = `${DARK} center / cover no-repeat url("${a.custom}")`;
    else if (id === 'texture' && isDataImage(a.texture)) background = `${DARK} url("${a.texture}") 0 0 / auto repeat`;
    else if (w.css) background = w.css;
    // розмиття й затемнення — лише для зображень: колір і текстура вже спокійні
    return { has: id !== 'none' && !!background, kind, background, adjustable: kind === 'image' };
  }

  function thumb(id, a = {}) {
    if (id === 'none') return { background: 'var(--bg)' };
    if (id === 'potd') return a.photo ? { background: `${DARK} center / cover no-repeat url("${a.photo.thumb}")` } : { icon: 'photo' };
    if (id === 'custom') return isDataImage(a.custom) ? { background: `center / cover no-repeat url("${a.custom}")` } : { icon: 'upload' };
    if (id === 'texture') return isDataImage(a.texture) ? { background: `url("${a.texture}") 0 0 / auto repeat` } : { icon: 'upload' };
    return { background: (W()[id] || {}).css || '' };
  }

  return { style, thumb };
})();
if (typeof window !== 'undefined') window.TabixWallpaper = TabixWallpaper;
