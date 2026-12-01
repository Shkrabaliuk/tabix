'use strict';
/* Tabix — спільні дрібниці (сторінка, фоновий скрипт, веб-версія) */

/* Короткий унікальний id */
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

/* Домен без www: 'https://www.olx.ua/x' → 'olx.ua'; '' для некоректної адреси */
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }

/* Адреса з того, що ввів користувач: 'olx.ua' → 'https://olx.ua/'; '' якщо не адреса */
function normalizeUrl(u) {
  u = (u || '').trim();
  if (!u) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try { return new URL(u).href; } catch { return ''; }
}
