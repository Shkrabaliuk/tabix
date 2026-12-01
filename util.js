'use strict';
/* Tabix — спільні дрібниці (сторінка, фоновий скрипт, веб-версія) */

/* Короткий унікальний id */
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

/* Домен без www: 'https://www.olx.ua/x' → 'olx.ua'; '' для некоректної адреси */
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }

/* Адреса з того, що ввів користувач: 'olx.ua' → 'https://olx.ua/'.
   Повертає '' для некоректних адрес і для будь-яких схем, крім http/https
   (javascript:, data:, file: тощо — щоб плитка не могла виконати код). */
function normalizeUrl(u) {
  u = (u || '').trim();
  if (!u) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try {
    const url = new URL(u);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

/* Чи це картинка у вигляді base64 data-URL (те, що Tabix сам створює з файлів) */
function isDataImage(s) {
  return typeof s === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
}
