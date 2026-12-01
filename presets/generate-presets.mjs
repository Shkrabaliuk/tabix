// Генерує presets.js (каталог заготовок плиток) з presets/catalog.json.
// Знаки лежать окремими файлами presets/svg/<id>.svg: браузер вантажить лише ті,
// що видно на екрані, а сам presets.js лишається легким (~35 КБ замість ~190 КБ).
// Запуск: node presets/generate-presets.mjs   (потрібен npm-пакет simple-icons)
import * as si from 'simple-icons';
import fs from 'fs';
const root = new URL('..', import.meta.url).pathname;
const by = Object.fromEntries(Object.values(si).filter((x) => x && x.slug).map((i) => [i.slug, i]));
const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const GLYPHS = {
  transcribe: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12v0M6 9v6M9 5v14M12 8v8M15 10v4"/><path d="M18 9h3M18 12h3M18 15h3"/></svg>`,
  book: `<svg viewBox="0 0 24 24" ${S}><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7h7M8 10.5h5"/></svg>`,
  scales: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3v18M7 21h10M5 7h14M12 5.5V7"/><path d="M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/></svg>`,
  erdr: `<svg viewBox="0 0 64 72" fill="none"><path d="M32 3 6 12v20c0 17 11 30 26 37 15-7 26-20 26-37V12L32 3z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/><text x="32" y="44" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="13.5" fill="currentColor">ЄРДР</text></svg>`,
  police: `<svg viewBox="0 0 24 24" ${S}><path d="M12 2.5 4.5 5.5v6c0 5 3.2 8.6 7.5 10 4.3-1.4 7.5-5 7.5-10v-6z"/><path d="M12 7.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="currentColor" stroke-width="1"/></svg>`,
  siren: `<svg viewBox="0 0 24 24" ${S}><path d="M7 18v-6a5 5 0 0 1 10 0v6"/><path d="M5 21h14v-3H5z"/><path d="M12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4M2 12h2M20 12h2"/></svg>`,
  power: `<svg viewBox="0 0 24 24" ${S}><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/><path d="M12.8 6.5 10.5 10.5h3L11.2 14"/></svg>`,
  weather: `<svg viewBox="0 0 24 24" ${S}><path d="M8 3v1.5M3.5 8H5M4.8 4.8l1 1M12.2 4.8l-1 1"/><path d="M5.6 10.6A3.5 3.5 0 1 1 11.6 7"/><path d="M9 20h9a4 4 0 0 0 .4-8 6 6 0 0 0-11.3 1.7A3.2 3.2 0 0 0 9 20z"/></svg>`,
};
const lum = (h) => {
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const cat = JSON.parse(fs.readFileSync(root + 'presets/catalog.json', 'utf8'));
// Назви іншими мовами (поки англійська): presets/names-en.json { id: назва }
const NAMES_EN = JSON.parse(fs.readFileSync(root + 'presets/names-en.json', 'utf8'));
const out = [];
const svgDir = root + 'presets/svg/';
fs.rmSync(svgDir, { recursive: true, force: true });
fs.mkdirSync(svgDir, { recursive: true });
const toFile = (id, svg) => {
  fs.writeFileSync(svgDir + id + '.svg', svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  return 'presets/svg/' + id + '.svg';
};
for (const p of cat) {
  const [kind, val] = [p.src.slice(0, p.src.indexOf(':')), p.src.slice(p.src.indexOf(':') + 1)];
  const o = { id: p.id, name: p.name, cat: p.cat, domains: p.domains };
  if (NAMES_EN[p.id]) o.names = { en: NAMES_EN[p.id] };
  if (kind === 'si') {
    const ic = by[val];
    if (!ic) { console.warn('нема в Simple Icons:', val); continue; }
    o.color = (p.color || ic.hex).toUpperCase();
    o.glyph = toFile(p.id, `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${ic.path}"/></svg>`);
  } else if (kind === 'glyph') {
    o.color = p.color; o.glyph = toFile(p.id, GLYPHS[val]);
  } else {
    o.color = p.color; o.text = val;
  }
  if (lum(o.color) < 0.012) o.color = '2C2C2E';
  o.fg = lum(o.color) > 0.55 ? '#1d1d1f' : '#fff';
  out.push(o);
}
fs.writeFileSync(root + 'presets.js',
  '/* Tabix — каталог заготовок плиток. Згенеровано presets/generate-presets.mjs.\n' +
  '   Знаки брендів: Simple Icons (CC0, simpleicons.org); торгові марки належать їхнім власникам. */\n' +
  'window.TABIX_PRESETS = ' + JSON.stringify(out) + ';\n');
console.log('presets.js:', out.length, 'заготовок,', Math.round(fs.statSync(root + 'presets.js').size / 1024), 'КБ');
