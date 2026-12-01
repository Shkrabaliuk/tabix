'use strict';
/* =========================================================
   Сховище Tabix (спільне для сторінки й фонового скрипта)

   chrome.storage.sync  — закладки (без картинок) і налаштування:
                          синхронізуються між пристроями через акаунт Google.
   chrome.storage.local — власні картинки плиток і фото фону:
                          великі, тому лишаються на цьому пристрої.
   ========================================================= */

const HAS_CHROME_STORAGE = typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.sync);
const SYNC_CHUNK = 7000; // ліміт Chrome — 8 КБ на одне значення

const TabixStore = {
  async loadBookmarks() {
    if (!HAS_CHROME_STORAGE) {
      const v = localStorage.getItem('sp:bookmarks');
      return v ? JSON.parse(v) : null;
    }
    const d = await chrome.storage.sync.get(null);
    if (typeof d.bmCount !== 'number') return null;
    let json = '';
    for (let i = 0; i < d.bmCount; i++) json += d['bm' + i] || '';
    let list;
    try { list = JSON.parse(json); } catch { return null; }
    if (!Array.isArray(list)) return null;
    const imgs = await chrome.storage.local.get(list.map((b) => 'img:' + b.id));
    for (const b of list) b.image = imgs['img:' + b.id] || null;
    return list;
  },

  async saveBookmarks(list, rev = Date.now()) {
    if (!HAS_CHROME_STORAGE) { localStorage.setItem('sp:bookmarks', JSON.stringify(list)); return; }
    const meta = list.map((b) => ({
      id: b.id, name: b.name, url: b.url,
      icon: b.icon === 'custom' && b.image ? 'custom' : b.icon === 'site-only' ? 'site-only' : 'site',
      bg: b.bg || 'auto', auto: b.auto || null, touch: b.touch || null
    }));
    const json = JSON.stringify(meta);
    const out = {};
    let n = 0;
    for (let i = 0; i < json.length; i += SYNC_CHUNK) out['bm' + n++] = json.slice(i, i + SYNC_CHUNK);
    out.bmCount = n;
    out.rev = rev;
    const old = await chrome.storage.sync.get('bmCount');
    await chrome.storage.sync.set(out);
    const stale = [];
    for (let i = n; i < (old.bmCount || 0); i++) stale.push('bm' + i);
    if (stale.length) await chrome.storage.sync.remove(stale);

    // картинки — локально
    const local = await chrome.storage.local.get(null);
    const keep = new Set(list.filter((b) => b.image).map((b) => 'img:' + b.id));
    const setImgs = {};
    for (const b of list) if (b.image && local['img:' + b.id] !== b.image) setImgs['img:' + b.id] = b.image;
    if (Object.keys(setImgs).length) await chrome.storage.local.set(setImgs);
    const rm = Object.keys(local).filter((k) => k.startsWith('img:') && !keep.has(k));
    if (rm.length) await chrome.storage.local.remove(rm);
  },

  async loadSettings() {
    if (!HAS_CHROME_STORAGE) { const v = localStorage.getItem('sp:settings'); return v ? JSON.parse(v) : null; }
    return (await chrome.storage.sync.get('settings')).settings || null;
  },
  async saveSettings(s, rev = Date.now()) {
    if (!HAS_CHROME_STORAGE) { localStorage.setItem('sp:settings', JSON.stringify(s)); return; }
    await chrome.storage.sync.set({ settings: s, rev });
  },

  /* Позначка часу останньої зміни (для хмарної синхронізації) */
  async getRev() {
    if (!HAS_CHROME_STORAGE) return 0;
    return (await chrome.storage.sync.get('rev')).rev || 0;
  },

  async loadWallpaper() {
    if (!HAS_CHROME_STORAGE) { const v = localStorage.getItem('sp:wallpaper'); return v ? JSON.parse(v) : null; }
    return (await chrome.storage.local.get('wallpaper')).wallpaper || null;
  },
  async saveWallpaper(dataUrl) {
    if (!HAS_CHROME_STORAGE) { localStorage.setItem('sp:wallpaper', JSON.stringify(dataUrl)); return; }
    await chrome.storage.local.set({ wallpaper: dataUrl });
  },

  /* Переносить дані з версії 1.0 (усе лежало в storage.local) */
  async migrateFromV1() {
    if (!HAS_CHROME_STORAGE) return;
    const loc = await chrome.storage.local.get(['bookmarks', 'settings']);
    if (!Array.isArray(loc.bookmarks)) return;
    const already = await chrome.storage.sync.get('bmCount');
    if (typeof already.bmCount !== 'number') {
      await this.saveBookmarks(loc.bookmarks);
      if (loc.settings) await this.saveSettings(loc.settings);
    }
    await chrome.storage.local.remove(['bookmarks', 'settings']);
  },

  newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
};
