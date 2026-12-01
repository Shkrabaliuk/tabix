'use strict';

/* =========================================================
   Tabix — нова вкладка
   Created by Shkrabaliuk with ❤ to Ukraine
   ========================================================= */

const HAS_CHROME = HAS_CHROME_STORAGE; // див. storage.js

/* ---------- Значення за замовчуванням ---------- */
const DEFAULT_SETTINGS = {
  wallpaper: 'none', blur: 0, dim: 20,
  columns: 4, labels: true, width: 60, gap: 'normal',
  weather: true, showCity: true, weatherLink: 'yr',
  city: { name: 'Вінниця', region: 'Вінницька область', lat: 49.2328, lon: 28.481 },
  theme: 'auto', search: true, corner: 'br'
};
const DEFAULT_BOOKMARKS = [
  ['Gmail', 'https://mail.google.com'],
  ['Google Диск', 'https://drive.google.com'],
  ['Календар', 'https://calendar.google.com'],
  ['GitHub', 'https://github.com'],
  ['YouTube', 'https://www.youtube.com'],
  ['Законодавство', 'https://zakon.rada.gov.ua'],
  ['Claude', 'https://claude.ai'],
  ['Cloudflare', 'https://dash.cloudflare.com']
].map(([name, url]) => ({ id: uid(), name, url, icon: 'site', bg: 'auto', image: null, auto: null }));

const WALLPAPERS = {
  none:   { name: 'Без фону', css: '' },
  aurora: { name: 'Аврора', css: 'radial-gradient(60% 70% at 15% 20%, #5b8cff 0%, transparent 60%), radial-gradient(55% 60% at 85% 30%, #c06cff 0%, transparent 60%), radial-gradient(70% 70% at 60% 100%, #ff8a65 0%, transparent 60%), #1b1f3a' },
  ocean:  { name: 'Океан', css: 'radial-gradient(80% 80% at 20% 10%, #2a9d8f 0%, transparent 60%), radial-gradient(70% 70% at 90% 90%, #3a6fd8 0%, transparent 60%), #0b2239' },
  sand:   { name: 'Пісок', css: 'linear-gradient(160deg, #e2c9a4, #a9825a)' },
  forest: { name: 'Ліс', css: 'linear-gradient(160deg, #3b5f4b, #12241b)' },
  custom: { name: 'Своє фото', css: '' }
};
const SWATCHES = ['auto', '#ffffff', '#2c2c2e', '#3e63dd', '#8e4ec6', '#30a46c', '#f76b15', '#e5484d'];
const FALLBACK_COLORS = ['#3e63dd', '#8e4ec6', '#30a46c', '#f76b15', '#e5484d', '#12a594', '#0090ff', '#d6409f', '#5b5bd6', '#46464b'];
const CORNER_NAMES = { tl: 'верхній лівий кут', tr: 'верхній правий кут', bl: 'нижній лівий кут', br: 'нижній правий кут' };

/* ---------- Стан ---------- */
let settings = { ...DEFAULT_SETTINGS };
let bookmarks = [];
let customWallpaper = null;
let editing = false;

const $ = (s) => document.querySelector(s);
const grid = $('#grid');

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }
function hashColor(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return FALLBACK_COLORS[Math.abs(h) % FALLBACK_COLORS.length]; }
function letterOf(b) { const n = (b.name || hostOf(b.url) || '?').trim(); return n.charAt(0).toUpperCase(); }
function normalizeUrl(u) {
  u = (u || '').trim();
  if (!u) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try { return new URL(u).href; } catch { return ''; }
}
function syncError() { toast('Не вдалося синхронізувати — забагато даних або часто зберігаєте'); }
const saveBookmarks = () => TabixStore.saveBookmarks(bookmarks).catch(syncError);
let settingsTimer = null;
const saveSettings = () => { clearTimeout(settingsTimer); settingsTimer = setTimeout(() => TabixStore.saveSettings(settings).catch(syncError), 400); };

/* =========================================================
   Іконки: з сайту (з підбором кольору фону) або власне зображення
   ========================================================= */
function siteIconUrl(url) { return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostOf(url))}&sz=128`; }
function chromeIconUrl(url, size) {
  if (!HAS_CHROME || !chrome.runtime || !chrome.runtime.getURL) return null;
  return chrome.runtime.getURL('/_favicon/') + '?pageUrl=' + encodeURIComponent(url) + '&size=' + size;
}
function loadImg(src, cors) {
  return new Promise((res, rej) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/* Chrome повертає стандартний «глобус», коли не знає іконки сайту.
   Запам'ятовуємо його «відбиток», щоб показувати замість нього літеру. */
function imgSig(img) {
  try {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    c.getContext('2d').drawImage(img, 0, 0, 16, 16);
    return c.toDataURL();
  } catch { return null; }
}
const defaultIconSigs = new Set();
const defaultIconReady = Promise.all([32, 64].map(async (size) => {
  const src = chromeIconUrl('https://unknown-site.invalid/', size);
  if (!src) return;
  try { const sig = imgSig(await loadImg(src, false)); if (sig) defaultIconSigs.add(sig); } catch { /* немає */ }
}));
const isDefaultIcon = (img) => defaultIconSigs.has(imgSig(img));

/* Домінантний колір іконки → колір фону плитки */
function dominantColor(img) {
  const c = document.createElement('canvas');
  const S = 32; c.width = S; c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  const d = ctx.getImageData(0, 0, S, S).data; // кидає помилку, якщо картинка «чужа»
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
    if (l > .94 || l < .06) continue;
    const wt = s * s;
    r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
  }
  if (w < 4) return '#2c2c2e'; // чорно-біла іконка → графітовий фон
  let [h, s, l] = rgbToHsl(r / w, g / w, b / w);
  s = Math.max(s, .45); l = Math.min(Math.max(l, .34), .5);
  return hslToHex(h, s, l);
}
async function extractColor(url, touch) {
  const tries = [[touch, true], [siteIconUrl(url), true], [chromeIconUrl(url, 32), false]];
  for (const [src, cors] of tries) {
    if (!src) continue;
    try {
      const img = await loadImg(src, cors);
      if (!cors) { await defaultIconReady; if (isDefaultIcon(img)) continue; }
      if (img.naturalWidth < 32 && cors) continue;
      return dominantColor(img);
    } catch { /* наступна спроба */ }
  }
  return null;
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}

/* ---------- Заготовки плиток (presets.js) ---------- */
const PRESETS = window.TABIX_PRESETS || [];
const presetIndex = new Map();
for (const p of PRESETS) for (const d of p.domains) if (!presetIndex.has(d.toLowerCase())) presetIndex.set(d.toLowerCase(), p);
function presetFor(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const seg = u.pathname.split('/').filter(Boolean)[0];
  if (seg && presetIndex.has(host + '/' + seg.toLowerCase())) return presetIndex.get(host + '/' + seg.toLowerCase());
  for (let h = host; h.includes('.'); h = h.slice(h.indexOf('.') + 1)) if (presetIndex.has(h)) return presetIndex.get(h);
  return null;
}
function shade(hex, k) {
  const n = parseInt(hex.replace('#', ''), 16), t = k > 0 ? 255 : 0, a = Math.abs(k);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * a));
  return `rgb(${c.join(',')})`;
}
function isLight(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55;
}
function drawPreset(el, p, bg) {
  const hex = bg && bg !== 'auto' ? bg.replace('#', '') : p.color;
  el.classList.add('preset');
  el.style.background = `linear-gradient(180deg, ${shade(hex, 0.15)}, ${shade(hex, -0.12)})`;
  el.style.color = bg && bg !== 'auto' ? (isLight(hex) ? '#1d1d1f' : '#fff') : p.fg;
  if (p.svg) el.innerHTML = p.svg; // статичний вміст із presets.js
  else {
    const t = document.createElement('span');
    t.className = 'ptext'; t.textContent = p.text;
    t.style.fontSize = Math.min(24, 118 / [...p.text].length) + 'cqw';
    el.append(t);
  }
}

/* Малює значок у елемент .icon.
   onColor(c) — викликається, коли знайдено колір фону за іконкою. */
const colorMisses = new Set();
function renderIcon(el, b, onColor) {
  el.textContent = '';
  el.classList.remove('preset');
  el.style.color = '';
  if (b.icon !== 'custom' && b.icon !== 'site-only') {
    const p = presetFor(b.url);
    if (p) { drawPreset(el, p, b.bg); return; }
  }
  if (b.icon === 'custom' && b.image) {
    el.style.background = '#000';
    const img = document.createElement('img');
    img.className = 'cover'; img.alt = ''; img.src = b.image;
    el.append(img);
    return;
  }
  const host = hostOf(b.url);
  const autoBg = !b.bg || b.bg === 'auto';
  el.style.background = autoBg ? (b.auto || b._auto || hashColor(host || b.name || '?')) : b.bg;

  const showLetter = () => {
    el.textContent = '';
    const s = document.createElement('span');
    s.className = 'letter'; s.textContent = letterOf(b);
    el.append(s);
  };
  if (!host) { showLetter(); return; }

  const plate = document.createElement('span');
  plate.className = 'plate';
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  // Черга джерел: іконка з самого сайту → Google → кеш Chrome → літера
  const sources = [b.touch, siteIconUrl(b.url), chromeIconUrl(b.url, 64)].filter(Boolean);
  let stage = 0;
  const next = () => { stage++; if (stage < sources.length) img.src = sources[stage]; else showLetter(); };
  img.onload = async () => {
    const last = stage === sources.length - 1 && sources[stage].startsWith('chrome-extension:');
    if (!last) { if (img.naturalWidth < 32) next(); return; }
    await defaultIconReady;
    if (isDefaultIcon(img)) showLetter();
  };
  img.onerror = next;
  img.src = sources[0];
  plate.append(img);
  el.append(plate);

  if (autoBg && !b.auto && !b._auto && !colorMisses.has(host)) {
    extractColor(b.url, b.touch).then((c) => {
      if (!c) { colorMisses.add(host); return; }
      if (onColor) onColor(c);
      if (el.isConnected) el.style.background = c;
    });
  }
}

/* =========================================================
   Сітка
   ========================================================= */
let dragId = null;

function render() {
  grid.textContent = '';
  for (const b of bookmarks) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.id = b.id;
    cell.draggable = editing;

    const a = document.createElement('a');
    a.className = 'tile';
    a.href = b.url;
    a.draggable = false;
    a.title = b.name ? `${b.name} — ${hostOf(b.url)}` : b.url;

    const icon = document.createElement('span');
    icon.className = 'icon';
    renderIcon(icon, b, (c) => { b.auto = c; saveBookmarks(); });

    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = b.name || hostOf(b.url);

    a.append(icon, label);
    a.addEventListener('click', (e) => { if (editing) { e.preventDefault(); openEditor(b.id); } });

    const del = document.createElement('button');
    del.type = 'button'; del.className = 'del';
    del.setAttribute('aria-label', `Видалити «${b.name || hostOf(b.url)}»`);
    del.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
    del.addEventListener('click', () => removeBookmark(b.id));

    cell.addEventListener('dragstart', (e) => {
      if (!editing) { e.preventDefault(); return; }
      dragId = b.id; cell.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', b.id);
    });
    cell.addEventListener('dragend', () => {
      dragId = null;
      grid.querySelectorAll('.dragging, .drop-before').forEach((n) => n.classList.remove('dragging', 'drop-before'));
    });
    cell.addEventListener('dragover', (e) => {
      if (!dragId || dragId === b.id) return;
      e.preventDefault();
      grid.querySelectorAll('.drop-before').forEach((n) => n !== cell && n.classList.remove('drop-before'));
      cell.classList.add('drop-before');
    });
    cell.addEventListener('dragleave', () => cell.classList.remove('drop-before'));
    cell.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!dragId || dragId === b.id) return;
      const from = bookmarks.findIndex((x) => x.id === dragId);
      const [moved] = bookmarks.splice(from, 1);
      const to = bookmarks.findIndex((x) => x.id === b.id);
      bookmarks.splice(to, 0, moved);
      saveBookmarks(); render();
    });

    cell.append(a, del);
    grid.append(cell);
  }

  const add = document.createElement('button');
  add.type = 'button'; add.className = 'add';
  add.setAttribute('aria-label', 'Додати закладку');
  add.innerHTML = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  add.addEventListener('click', () => openEditor(null));
  grid.append(add);
}

function setEditing(on) {
  editing = on;
  document.body.classList.toggle('editing', on);
  $('#btn-done').hidden = !on;
  $('#edit-hint').hidden = !on;
  render();
}

/* ---------- Видалення з «Повернути» ---------- */
let toastTimer = null;
let undoFn = null;
function toast(text, undo) {
  $('#toast-text').textContent = text;
  $('#toast-undo').hidden = !undo;
  undoFn = undo || null;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; undoFn = null; }, 5000);
}
$('#toast-undo').addEventListener('click', () => { if (undoFn) undoFn(); $('#toast').hidden = true; undoFn = null; });

function removeBookmark(id) {
  const i = bookmarks.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [b] = bookmarks.splice(i, 1);
  saveBookmarks(); render();
  toast(`«${b.name || hostOf(b.url)}» видалено`, () => { bookmarks.splice(i, 0, b); saveBookmarks(); render(); });
}

/* =========================================================
   Редактор закладки
   ========================================================= */
const editor = $('#editor');
let draft = null;
let draftIsNew = false;

function openEditor(id) {
  const src = id ? bookmarks.find((x) => x.id === id) : null;
  draftIsNew = !src;
  draft = src ? { ...src, origUrl: src.url } : { id: uid(), name: '', url: '', icon: 'site', bg: 'auto', image: null, auto: null, touch: null };
  $('#editor-title').textContent = draftIsNew ? 'Нова закладка' : 'Редагувати закладку';
  $('#e-name').value = draft.name;
  $('#e-url').value = draft.url;
  $('#e-delete').hidden = draftIsNew;
  if (draftIsNew) { $('#e-gsearch').value = ''; renderGallery(); }
  syncEditor();
  editor.showModal();
  (draftIsNew ? $('#e-url') : $('#e-name')).focus();
}
function syncEditor() {
  const preset = presetFor(normalizeUrl(draft.url));
  const mode = draft.icon === 'custom' ? 'custom' : draft.icon === 'site-only' || !preset ? 'site' : 'preset';
  const custom = mode === 'custom';
  $('#e-src').classList.toggle('three', !!preset);
  $('#e-src').querySelector('[data-v="preset"]').hidden = !preset;
  $('#e-src').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === mode));
  $('#e-gallery').hidden = !draftIsNew;
  $('#e-site').hidden = custom;
  $('#e-custom').hidden = !custom;
  $('#e-preview-name').textContent = draft.name || hostOf(draft.url) || 'Назва';
  $('#e-site-note').textContent = mode === 'preset'
    ? `Заготовка Tabix для «${preset.name}». Колір фону можна змінити.`
    : draft.url ? 'Іконка береться з сайту, фон підбирається за її кольором.'
    : 'Вкажіть адресу або виберіть сайт зі списку популярних вище.';
  const sw = $('#e-swatches');
  sw.textContent = '';
  for (const c of SWATCHES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = (c === 'auto' ? 'auto' : '') + ((draft.bg || 'auto') === c ? ' on' : '');
    if (c !== 'auto') btn.style.background = c;
    btn.setAttribute('aria-label', c === 'auto' ? 'Автоматично (за кольором іконки)' : c);
    btn.title = c === 'auto' ? 'Автоматично' : c;
    btn.addEventListener('click', () => { draft.bg = c; syncEditor(); });
    sw.append(btn);
  }
  const preview = { ...draft, url: normalizeUrl(draft.url) };
  if (preview.icon === 'custom' && !preview.image) {
    const el = $('#e-preview');
    el.textContent = ''; el.style.background = 'repeating-linear-gradient(45deg, #d8d8dc 0 12px, #e6e6ea 12px 24px)';
  } else {
    renderIcon($('#e-preview'), preview, (c) => { draft._auto = c; });
  }
}

let urlTimer = null;
$('#e-name').addEventListener('input', (e) => { draft.name = e.target.value; $('#e-preview-name').textContent = draft.name || hostOf(normalizeUrl(draft.url)) || 'Назва'; });
$('#e-url').addEventListener('input', (e) => {
  draft.url = e.target.value; draft.auto = null; draft._auto = null;
  if (hostOf(normalizeUrl(draft.url)) !== hostOf(draft.origUrl || '')) draft.touch = null;
  clearTimeout(urlTimer); urlTimer = setTimeout(syncEditor, 400);
});
$('#e-src').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (!v) return;
  draft.icon = v === 'preset' ? 'site' : v === 'site' ? (presetFor(normalizeUrl(draft.url)) ? 'site-only' : 'site') : 'custom';
  syncEditor();
});

/* Галерея популярних сайтів (для нової плитки) */
function renderGallery() {
  const q = $('#e-gsearch').value.trim().toLowerCase();
  const grid = $('#e-ggrid');
  grid.textContent = '';
  const list = PRESETS.filter((p) => !q || p.name.toLowerCase().includes(q) || p.domains.some((d) => d.includes(q)) || p.cat.toLowerCase().includes(q));
  for (const p of list.slice(0, 80)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gitem'; b.title = p.name;
    const ic = document.createElement('span'); ic.className = 'icon mini';
    drawPreset(ic, p);
    const n = document.createElement('span'); n.className = 'gname'; n.textContent = p.name;
    b.append(ic, n);
    b.addEventListener('click', () => {
      draft.url = 'https://' + p.domains[0]; draft.name = p.name; draft.icon = 'site';
      $('#e-url').value = draft.url; $('#e-name').value = draft.name;
      syncEditor();
    });
    grid.append(b);
  }
  if (!list.length) grid.innerHTML = '<p class="gempty">Нічого не знайдено — введіть адресу нижче</p>';
}
$('#e-gsearch').addEventListener('input', renderGallery);

/* Власне зображення: обрізаємо до 5:3 і стискаємо */
async function fileToCover(file, W, H, type) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url, false);
    const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
    const c = document.createElement('canvas');
    if (!H) { const k = Math.min(1, W / iw); c.width = Math.round(iw * k); c.height = Math.round(ih * k); }
    else { c.width = W; c.height = H; }
    const ctx = c.getContext('2d');
    const scale = Math.max(c.width / iw, c.height / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    return c.toDataURL(type, .88);
  } finally { URL.revokeObjectURL(url); }
}
async function takeIconFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  draft.image = await fileToCover(file, 1000, 600, 'image/webp');
  draft.icon = 'custom';
  syncEditor();
}
$('#e-file').addEventListener('change', (e) => takeIconFile(e.target.files[0]));
const drop = $('#e-drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); takeIconFile(e.dataTransfer.files[0]); });

$('#editor-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const url = normalizeUrl($('#e-url').value);
  if (!url) { $('#e-url').focus(); $('#e-url').setCustomValidity('Вкажіть правильну адресу'); $('#e-url').reportValidity(); return; }
  $('#e-url').setCustomValidity('');
  const out = {
    id: draft.id,
    name: $('#e-name').value.trim() || hostOf(url),
    url,
    icon: draft.icon === 'custom' && draft.image ? 'custom' : draft.icon === 'site-only' ? 'site-only' : 'site',
    bg: draft.bg || 'auto',
    image: draft.icon === 'custom' ? draft.image : (draft.image || null),
    auto: draft.auto || draft._auto || null,
    touch: hostOf(url) === hostOf(draft.origUrl || '') ? (draft.touch || null) : null
  };
  const i = bookmarks.findIndex((x) => x.id === out.id);
  if (i >= 0) bookmarks[i] = out; else bookmarks.push(out);
  saveBookmarks(); render(); editor.close();
});
$('#e-url').addEventListener('input', () => $('#e-url').setCustomValidity(''));
$('#e-cancel').addEventListener('click', () => editor.close());
$('#e-close').addEventListener('click', () => editor.close());
$('#e-delete').addEventListener('click', () => { editor.close(); removeBookmark(draft.id); });
editor.addEventListener('click', (e) => { if (e.target === editor) editor.close(); });

/* =========================================================
   Налаштування
   ========================================================= */
const settingsDlg = $('#settings');

function applySettings() {
  // тема
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // сітка
  grid.style.setProperty('--cols', settings.columns);
  document.documentElement.style.setProperty('--w', settings.width);
  document.body.dataset.gap = settings.gap;
  document.body.classList.toggle('no-labels', !settings.labels);
  document.body.classList.toggle('no-search', !settings.search);
  document.body.classList.toggle('no-weather', !settings.weather || !settings.city);
  document.body.classList.toggle('no-city', !settings.showCity);
  updateWeather();
  $('#controls').dataset.corner = settings.corner;
  // фон
  const w = settings.wallpaper;
  const has = w !== 'none' && (w !== 'custom' || !!customWallpaper);
  document.body.classList.toggle('has-wall', has);
  const img = $('#wall-img');
  if (has) {
    if (w === 'custom') { img.style.background = `center / cover no-repeat url("${customWallpaper}")`; }
    else img.style.background = WALLPAPERS[w].css;
    img.style.filter = settings.blur ? `blur(${settings.blur}px)` : 'none';
    $('#wall-dim').style.opacity = settings.dim / 100;
  }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

function buildSeg(el, options, key) {
  el.textContent = '';
  for (const [v, label] of options) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.v = v;
    b.classList.toggle('on', String(settings[key]) === String(v));
    b.addEventListener('click', () => {
      settings[key] = typeof DEFAULT_SETTINGS[key] === 'number' ? Number(v) : v;
      saveSettings(); applySettings(); syncSettingsUi();
    });
    el.append(b);
  }
}

function syncSettingsUi() {
  // фони
  const walls = $('#walls');
  walls.textContent = '';
  for (const [k, w] of Object.entries(WALLPAPERS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wall-opt' + (k === 'custom' ? ' upload' : '') + (settings.wallpaper === k ? ' on' : '');
    const t = document.createElement('span');
    t.className = 'thumb';
    if (k === 'none') t.style.background = 'var(--bg)';
    else if (k === 'custom') {
      if (customWallpaper) t.style.background = `center / cover no-repeat url("${customWallpaper}")`;
      else t.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>';
    } else t.style.background = w.css;
    const n = document.createElement('span');
    n.textContent = k === 'custom' && customWallpaper ? 'Своє фото · змінити' : w.name;
    b.append(t, n);
    b.addEventListener('click', () => {
      if (k === 'custom' && (!customWallpaper || settings.wallpaper === 'custom')) { $('#wall-file').click(); return; }
      settings.wallpaper = k; saveSettings(); applySettings(); syncSettingsUi();
    });
    walls.append(b);
  }
  $('#s-blur').value = settings.blur;
  $('#s-dim').value = settings.dim;
  buildSeg($('#s-cols'), [[3, '3'], [4, '4'], [5, '5'], [6, '6']], 'columns');
  buildSeg($('#s-theme'), [['auto', 'Авто'], ['light', 'Світла'], ['dark', 'Темна']], 'theme');
  $('#s-weather').checked = settings.weather;
  $('#s-city-name').checked = settings.showCity;
  if (document.activeElement !== $('#s-city')) $('#s-city').value = settings.city ? settings.city.name : '';
  buildSeg($('#s-wlink'), [['yr', 'Yr'], ['openmeteo', 'Open-Meteo'], ['google', 'Google']], 'weatherLink');
  $('#s-width').value = settings.width;
  $('#s-width-val').textContent = settings.width + '%';
  buildSeg($('#s-gap'), [['compact', 'Щільно'], ['normal', 'Звичайно'], ['wide', 'Просторо']], 'gap');
  $('#s-labels').checked = settings.labels;
  $('#s-search').checked = settings.search;
  // кути
  const cs = $('#s-corner');
  cs.textContent = '';
  for (const v of ['tl', 'tr', 'bl', 'br']) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.v = v;
    b.setAttribute('aria-label', CORNER_NAMES[v]); b.title = CORNER_NAMES[v];
    b.classList.toggle('on', settings.corner === v);
    b.addEventListener('click', () => { settings.corner = v; saveSettings(); applySettings(); syncSettingsUi(); });
    cs.append(b);
  }
  $('#corner-name').textContent = 'Іконка меню — ' + CORNER_NAMES[settings.corner];
}

$('#s-blur').addEventListener('input', (e) => { settings.blur = Number(e.target.value); applySettings(); });
$('#s-dim').addEventListener('input', (e) => { settings.dim = Number(e.target.value); applySettings(); });
$('#s-width').addEventListener('input', (e) => { settings.width = Number(e.target.value); $('#s-width-val').textContent = settings.width + '%'; applySettings(); saveSettings(); });
$('#s-blur').addEventListener('change', saveSettings);
$('#s-dim').addEventListener('change', saveSettings);
$('#s-labels').addEventListener('change', (e) => { settings.labels = e.target.checked; saveSettings(); applySettings(); });
$('#s-search').addEventListener('change', (e) => { settings.search = e.target.checked; saveSettings(); applySettings(); });

$('#wall-file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || !f.type.startsWith('image/')) return;
  customWallpaper = await fileToCover(f, 2560, 0, 'image/jpeg');
  settings.wallpaper = 'custom';
  await TabixStore.saveWallpaper(customWallpaper);
  saveSettings(); applySettings(); syncSettingsUi();
});

/* ---------- Експорт / імпорт ---------- */
$('#b-export').addEventListener('click', () => {
  const data = { app: 'start-page', version: 1, exported: new Date().toISOString(), settings, bookmarks, wallpaper: customWallpaper };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `start-page-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#b-import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data.bookmarks)) throw new Error('bad');
    bookmarks = data.bookmarks
      .filter((b) => b && typeof b.url === 'string')
      .map((b) => ({
        id: String(b.id || uid()), name: String(b.name || ''), url: normalizeUrl(b.url),
        icon: ['custom', 'site-only'].includes(b.icon) ? b.icon : 'site', bg: typeof b.bg === 'string' ? b.bg : 'auto',
        image: typeof b.image === 'string' && b.image.startsWith('data:image/') ? b.image : null,
        auto: typeof b.auto === 'string' ? b.auto : null,
        touch: typeof b.touch === 'string' && /^https?:/.test(b.touch) ? b.touch : null
      }))
      .filter((b) => b.url);
    settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    customWallpaper = typeof data.wallpaper === 'string' && data.wallpaper.startsWith('data:image/') ? data.wallpaper : null;
    await TabixStore.saveBookmarks(bookmarks);
    await TabixStore.saveSettings(settings);
    if (customWallpaper) await TabixStore.saveWallpaper(customWallpaper);
    applySettings(); syncSettingsUi(); render();
    toast(`Імпортовано закладок: ${bookmarks.length}`);
  } catch {
    toast('Не вдалося прочитати файл резервної копії');
  }
});

settingsDlg.addEventListener('click', (e) => { if (e.target === settingsDlg) settingsDlg.close(); });

/* =========================================================
   Погода (Open-Meteo)
   ========================================================= */
const WMO = {
  0: ['clear', 'Ясно'], 1: ['partly', 'Переважно ясно'], 2: ['partly', 'Мінлива хмарність'], 3: ['cloudy', 'Хмарно'],
  45: ['fog', 'Туман'], 48: ['fog', 'Туман з інеєм'],
  51: ['drizzle', 'Слабка мряка'], 53: ['drizzle', 'Мряка'], 55: ['drizzle', 'Сильна мряка'],
  56: ['sleet', 'Крижана мряка'], 57: ['sleet', 'Крижана мряка'],
  61: ['rain', 'Слабкий дощ'], 63: ['rain', 'Дощ'], 65: ['rain', 'Сильний дощ'],
  66: ['sleet', 'Крижаний дощ'], 67: ['sleet', 'Сильний крижаний дощ'],
  71: ['snow', 'Слабкий сніг'], 73: ['snow', 'Сніг'], 75: ['snow', 'Сильний сніг'], 77: ['snow', 'Снігова крупа'],
  80: ['rain', 'Злива'], 81: ['rain', 'Сильна злива'], 82: ['rain', 'Дуже сильна злива'],
  85: ['snow', 'Снігопад'], 86: ['snow', 'Сильний снігопад'],
  95: ['thunder', 'Гроза'], 96: ['thunder', 'Гроза з градом'], 99: ['thunder', 'Гроза з сильним градом']
};
const SUN = '<circle cx="12" cy="12" r="5" fill="#ffb224"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" stroke="#ffb224" stroke-width="1.8" stroke-linecap="round"/>';
const SMALL_SUN = '<circle cx="11" cy="11" r="4.5" fill="#ffb224"/><path d="M11 3.5v1.6M3.5 11h1.6M5.7 5.7l1.1 1.1M16.3 5.7l-1.1 1.1" stroke="#ffb224" stroke-width="1.7" stroke-linecap="round"/>';
const MOON = '<path d="M19 15.5A8 8 0 0 1 10.5 5a8 8 0 1 0 8.5 10.5z" fill="#ffd66b"/>';
const SMALL_MOON = '<path d="M15 12.5A6 6 0 0 1 8.6 4.2a6 6 0 1 0 6.4 8.3z" fill="#ffd66b"/>';
const CLOUD = (y = 0, fill = 'var(--cloud, #fff)') => `<path d="M10 ${26 + y}h13a5 5 0 0 0 0-10 7 7 0 0 0-13.3 2.2A4 4 0 0 0 10 ${26 + y}z" fill="${fill}" stroke="#a1a1aa" stroke-width="1.5" stroke-linejoin="round"/>`;
const DROPS = '<path d="M12 28l-1 2.5M17 28l-1 2.5M22 28l-1 2.5" stroke="#3b9eff" stroke-width="1.8" stroke-linecap="round"/>';
const FLAKES = '<g fill="#7cc4ff"><circle cx="12" cy="29" r="1.3"/><circle cx="17" cy="30.5" r="1.3"/><circle cx="22" cy="29" r="1.3"/></g>';
function weatherSvg(kind, isDay) {
  const body = {
    clear: isDay ? SUN : MOON,
    partly: (isDay ? SMALL_SUN : SMALL_MOON) + CLOUD(0),
    cloudy: '<g transform="translate(-4 -5) scale(.8)">' + CLOUD(0, '#e4e4e7') + '</g>' + CLOUD(0),
    fog: '<path d="M7 14h18M5 19h22M8 24h16" stroke="#a1a1aa" stroke-width="2" stroke-linecap="round"/>',
    drizzle: CLOUD(-3) + '<path d="M13 27v1.5M18 27v1.5M23 27v1.5" stroke="#3b9eff" stroke-width="1.8" stroke-linecap="round"/>',
    rain: CLOUD(-3) + DROPS,
    sleet: CLOUD(-3) + '<path d="M12 28l-1 2.5" stroke="#3b9eff" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="29.5" r="1.3" fill="#7cc4ff"/><path d="M22 28l-1 2.5" stroke="#3b9eff" stroke-width="1.8" stroke-linecap="round"/>',
    snow: CLOUD(-3) + FLAKES,
    thunder: CLOUD(-3) + '<path d="M17 24l-3 5h3l-2 4" stroke="#ffb224" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
  }[kind] || CLOUD(0);
  return `<svg viewBox="0 0 32 32" fill="none">${body}</svg>`;
}
function weatherUrl(c) {
  const lat = c.lat.toFixed(3), lon = c.lon.toFixed(3);
  if (settings.weatherLink === 'google') return 'https://www.google.com/search?q=' + encodeURIComponent('погода ' + c.name);
  if (settings.weatherLink === 'openmeteo') return `https://open-meteo.com/en/docs?latitude=${lat}&longitude=${lon}&timezone=auto`;
  return `https://www.yr.no/en/forecast/daily-table/${lat},${lon}`;
}
const WEATHER_TTL = 20 * 60 * 1000;
let weatherTimer = null;
async function fetchWeather(c) {
  const key = c.lat.toFixed(3) + ',' + c.lon.toFixed(3);
  const cached = HAS_CHROME ? (await chrome.storage.local.get('weatherCache')).weatherCache : JSON.parse(localStorage.getItem('sp:weatherCache') || 'null');
  if (cached && cached.key === key && Date.now() - cached.t < WEATHER_TTL) return cached.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&timezone=auto`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('weather ' + r.status);
  const data = (await r.json()).current;
  const entry = { key, t: Date.now(), data };
  if (HAS_CHROME) chrome.storage.local.set({ weatherCache: entry }); else localStorage.setItem('sp:weatherCache', JSON.stringify(entry));
  return data;
}
async function updateWeather() {
  const el = $('#weather');
  clearTimeout(weatherTimer);
  if (!settings.weather || !settings.city) { el.hidden = true; return; }
  const c = settings.city;
  el.hidden = false;
  el.href = weatherUrl(c);
  $('#w-city').textContent = c.name;
  try {
    const w = await fetchWeather(c);
    const [kind, label] = WMO[w.weather_code] || ['cloudy', 'Хмарно'];
    const t = Math.round(w.temperature_2m), f = Math.round(w.apparent_temperature);
    const fmt = (n) => (n < 0 ? '−' + Math.abs(n) : String(n)) + '°';
    $('#w-icon').innerHTML = weatherSvg(kind, w.is_day === 1);
    $('#w-temp').textContent = fmt(t);
    el.title = `${c.name} · ${label} · відчувається як ${fmt(f)}`;
    el.setAttribute('aria-label', `Погода: ${c.name}, ${fmt(t)}, ${label}`);
  } catch {
    $('#w-temp').textContent = '—';
    el.title = `${c.name} · немає даних про погоду`;
  }
  weatherTimer = setTimeout(updateWeather, WEATHER_TTL);
}

/* Пошук міста в налаштуваннях */
let cityTimer = null, cityResults = [], cityActive = -1;
const cityInput = $('#s-city'), cityList = $('#s-city-list');
function renderCityList() {
  cityList.textContent = '';
  cityResults.forEach((c, i) => {
    const li = document.createElement('li');
    li.className = i === cityActive ? 'active' : '';
    li.textContent = c.name;
    const sm = document.createElement('small');
    sm.textContent = [c.region, c.country].filter(Boolean).join(', ');
    li.append(sm);
    li.addEventListener('mousedown', (e) => { e.preventDefault(); pickCity(c); });
    cityList.append(li);
  });
  cityList.hidden = cityResults.length === 0;
}
function pickCity(c) {
  settings.city = { name: c.name, region: c.region || '', lat: c.lat, lon: c.lon };
  cityResults = []; renderCityList();
  cityInput.value = c.name; cityInput.blur();
  saveSettings(); applySettings();
}
cityInput.addEventListener('input', () => {
  clearTimeout(cityTimer);
  const q = cityInput.value.trim();
  if (q.length < 2) { cityResults = []; renderCityList(); return; }
  cityTimer = setTimeout(async () => {
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=uk&format=json`);
      const d = await r.json();
      cityResults = (d.results || []).map((x) => ({ name: x.name, region: x.admin1, country: x.country, lat: x.latitude, lon: x.longitude }));
      cityActive = cityResults.length ? 0 : -1;
      renderCityList();
    } catch { cityResults = []; renderCityList(); }
  }, 300);
});
cityInput.addEventListener('keydown', (e) => {
  if (!cityResults.length) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); cityActive = (cityActive + 1) % cityResults.length; renderCityList(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); cityActive = (cityActive - 1 + cityResults.length) % cityResults.length; renderCityList(); }
  if (e.key === 'Enter') { e.preventDefault(); pickCity(cityResults[Math.max(0, cityActive)]); }
  if (e.key === 'Escape') { e.stopPropagation(); cityResults = []; renderCityList(); }
});
cityInput.addEventListener('blur', () => setTimeout(() => {
  cityResults = []; renderCityList();
  if (settings.city) cityInput.value = settings.city.name;
}, 150));
$('#s-weather').addEventListener('change', (e) => { settings.weather = e.target.checked; saveSettings(); applySettings(); });
$('#s-city-name').addEventListener('change', (e) => { settings.showCity = e.target.checked; saveSettings(); applySettings(); });

/* =========================================================
   Пошук — у пошуковику Chrome за замовчуванням
   ========================================================= */
function looksLikeUrl(t) {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || /^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?(\/\S*)?$/i.test(t);
}
$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#q').value.trim();
  if (!text) return;
  if (!/\s/.test(text) && looksLikeUrl(text)) { location.href = normalizeUrl(text); return; }
  if (HAS_CHROME && chrome.search && chrome.search.query) chrome.search.query({ text, disposition: 'CURRENT_TAB' });
  else location.href = 'https://www.google.com/search?q=' + encodeURIComponent(text);
});

/* ---------- Кнопки й клавіші ---------- */
$('#btn-done').addEventListener('click', () => setEditing(false));

/* Меню застосунку в куті: відкривається наведенням або кліком */
const appMenu = $('#appmenu'), appBtn = $('#app-btn');
let menuCloseTimer = null;
function setMenu(open) {
  clearTimeout(menuCloseTimer);
  appMenu.classList.toggle('open', open);
  appBtn.setAttribute('aria-expanded', open);
}
appMenu.addEventListener('mouseenter', () => setMenu(true));
appMenu.addEventListener('mouseleave', () => { menuCloseTimer = setTimeout(() => setMenu(false), 180); });
appBtn.addEventListener('click', () => setMenu(!appMenu.classList.contains('open')));
appMenu.addEventListener('focusout', (e) => { if (!appMenu.contains(e.relatedTarget)) setMenu(false); });
document.addEventListener('click', (e) => { if (!appMenu.contains(e.target)) setMenu(false); });
const menuAction = (fn) => () => { setMenu(false); fn(); };
$('#m-edit').addEventListener('click', menuAction(() => setEditing(true)));
$('#m-settings').addEventListener('click', menuAction(() => { syncSettingsUi(); settingsDlg.showModal(); }));

document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (e.key === 'Escape' && appMenu.classList.contains('open')) { setMenu(false); appBtn.focus(); }
  if (e.key === 'Escape' && editing && !editor.open && !settingsDlg.open) setEditing(false);
  if (e.key === '/' && !typing && !editor.open && !settingsDlg.open && settings.search) { e.preventDefault(); $('#q').focus(); }
});

/* ---------- Акаунт ---------- */
function timeAgo(t) {
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'щойно';
  if (s < 3600) return Math.round(s / 60) + ' хв тому';
  return new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}
let lastStatus = null;
function renderAccount(st) {
  lastStatus = st;
  const box = $('#account');
  if (!box) return;
  box.textContent = '';
  const row = document.createElement('div');
  row.className = 'row tall';
  if (!TabixCloud.available) {
    row.innerHTML = '<span class="two"><span>Хмарна синхронізація недоступна</span><small>Відкрийте Tabix як розширення Chrome</small></span>';
    box.append(row); return;
  }
  if (!st.user) {
    row.innerHTML = '<span class="two"><span>Синхронізуйте закладки, картинки й фон між пристроями</span><small>Вхід через Google · дані зберігаються в хмарі Tabix і доступні лише вам</small></span>';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'primary small'; b.textContent = 'Увійти через Google';
    b.addEventListener('click', () => TabixCloud.signIn());
    row.append(b);
    if (st.error) { const e = document.createElement('small'); e.className = 'err'; e.textContent = st.error; row.querySelector('.two').append(e); }
    box.append(row); return;
  }
  const who = document.createElement('span');
  who.className = 'who';
  if (st.user.photo) { const im = document.createElement('img'); im.src = st.user.photo; im.alt = ''; im.referrerPolicy = 'no-referrer'; who.append(im); }
  const t = document.createElement('span'); t.className = 'two';
  const n = document.createElement('span'); n.textContent = st.user.name || st.user.email;
  const sm = document.createElement('small');
  sm.textContent = st.state === 'syncing' ? 'Синхронізація…' : st.state === 'error' ? 'Помилка: ' + st.error : 'Синхронізовано · ' + timeAgo(st.at);
  if (st.state === 'error') sm.className = 'err';
  t.append(n, sm); who.append(t);
  const out = document.createElement('button');
  out.type = 'button'; out.className = 'soft gray small'; out.textContent = 'Вийти';
  out.addEventListener('click', () => TabixCloud.signOut());
  row.append(who, out);
  box.append(row);
}
setInterval(() => { if (lastStatus && settingsDlg.open) renderAccount(lastStatus); }, 30000);

/* ---------- Старт ---------- */
async function loadAll() {
  const [bm, st, wall] = await Promise.all([TabixStore.loadBookmarks(), TabixStore.loadSettings(), TabixStore.loadWallpaper()]);
  settings = { ...DEFAULT_SETTINGS, ...(st || {}) };
  customWallpaper = wall;
  if (bm) bookmarks = bm;
  else { bookmarks = DEFAULT_BOOKMARKS; saveBookmarks(); }
}

(async function init() {
  await TabixStore.migrateFromV1();
  await loadAll();
  applySettings();
  render();

  // хмара: вхід через Google + Firestore
  TabixCloud.init();
  TabixCloud.onStatus(renderAccount);

  // зміни з інших пристроїв або з кнопки «Додати в Tabix»
  if (HAS_CHROME) {
    let t = null;
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      clearTimeout(t);
      t = setTimeout(async () => {
        if (editor.open || dragId) return;
        await loadAll();
        applySettings();
        render();
        if (settingsDlg.open) syncSettingsUi();
        TabixCloud.localChanged();
      }, 300);
    });
  }
})();
