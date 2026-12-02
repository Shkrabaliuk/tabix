'use strict';
/* =========================================================
   Tabix — «Фото дня» для шпалер (docs/adr/0011-foto-dnia.md).

   Інтерфейс:
     TabixPhoto.get()  → Promise<{ url, thumb, title, artist, license, page, day } | null>
     TabixPhoto.cached() → те саме з кешу, без мережі (або null)

   Всередині сховано:
     - джерело: «Зображення дня» Wikimedia Commons (вільні ліцензії, без ключа, CORS *);
     - відбір: лише горизонтальні фото (ширина ≥ 1,25 × висоти, від 1600 px) у JPEG/PNG/WebP;
       якщо сьогоднішнє не підходить — беремо попередні дні (до тижня назад);
     - розмір: прев'ю Commons шириною 1920 px замість оригіналу на десятки мегабайт;
     - кеш: один запит на добу (storage.local 'potd').
   Залежності: platform.js (TabixPlatform.storage), а мережа — через переданий fetch.
   ========================================================= */
const TabixPhoto = (() => {
  const API = 'https://api.wikimedia.org/feed/v1/wikipedia/en/featured/';
  const DAYS_BACK = 7;
  const WIDTH = 1920;
  const KEY = 'potd';

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}`;

  // Чи годиться зображення на шпалери; повертає готовий запис або null
  function pick(image, day) {
    if (!image || !image.image || !image.thumbnail) return null;
    const { width, height, source } = image.image;
    if (!(width >= 1600 && width >= height * 1.25)) return null;
    if (!/\.(jpe?g|png|webp)(\?|$)/i.test(source)) return null;
    // прев'ю потрібної ширини: .../960px-Name.jpg → .../1920px-Name.jpg
    const thumb = image.thumbnail.source;
    const url = width > WIDTH && /\/\d+px-/.test(thumb) ? thumb.replace(/\/\d+px-/, `/${WIDTH}px-`) : source;
    const safe = (u) => (/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(u) ? u : null);
    if (!safe(url) || !safe(thumb)) return null;
    const page = /^https:\/\/commons\.wikimedia\.org\//.test(image.file_page || '') ? image.file_page : 'https://commons.wikimedia.org/';
    return {
      url, thumb, page, day,
      title: String(image.title || '').replace(/^File:/, '').replace(/\.[a-z]+$/i, '').slice(0, 120),
      artist: String((image.artist && image.artist.text) || '').slice(0, 80),
      license: String((image.license && image.license.type) || '').slice(0, 40)
    };
  }

  async function cached() {
    return (await TabixPlatform.storage.local.get(KEY))[KEY] || null;
  }

  async function get(fetchFn = (u) => fetch(u), now = new Date()) {
    const today = dayKey(now);
    const c = await cached();
    if (c && c.checked === today) return c.photo;
    let photo = null;
    for (let i = 0; i < DAYS_BACK && !photo; i++) {
      const day = dayKey(new Date(now.getTime() - i * 86400000));
      try {
        const r = await fetchFn(API + day);
        if (r.ok) photo = pick((await r.json()).image, day);
      } catch { break; } // немає мережі — не мучимо далі, лишаємо що було
    }
    if (!photo) return c ? c.photo : null;
    await TabixPlatform.storage.local.set({ [KEY]: { checked: today, photo } });
    return photo;
  }

  return { get, cached: async () => { const c = await cached(); return c ? c.photo : null; }, _pick: pick };
})();
if (typeof window !== 'undefined') window.TabixPhoto = TabixPhoto;
