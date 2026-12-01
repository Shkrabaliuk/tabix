'use strict';
/* =========================================================
   Tabix — погода (Open-Meteo, CC BY 4.0)

   Інтерфейс (TabixWeather):
     update(settings)  — показати/сховати плашку #weather для settings.city
                         (кеш 20 хв, автооновлення)
     bindCitySearch(input, list, getCity, onPick)
                       — пошук міста з підказками; onPick({ name, region, lat, lon })

   Залежності: storage.js (HAS_CHROME_STORAGE).
   ========================================================= */
const TabixWeather = (() => {
const HAS_CHROME = HAS_CHROME_STORAGE;
const $ = (s) => document.querySelector(s);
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
function weatherUrl(c, link) {
  const lat = c.lat.toFixed(3), lon = c.lon.toFixed(3);
  if (link === 'google') return 'https://www.google.com/search?q=' + encodeURIComponent('погода ' + c.name);
  if (link === 'openmeteo') return `https://open-meteo.com/en/docs?latitude=${lat}&longitude=${lon}&timezone=auto`;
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
async function update(settings) {
  const el = $('#weather');
  clearTimeout(weatherTimer);
  if (!settings.weather || !settings.city) { el.hidden = true; return; }
  const c = settings.city;
  el.hidden = false;
  el.href = weatherUrl(c, settings.weatherLink);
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
  weatherTimer = setTimeout(() => update(settings), WEATHER_TTL);
}


/* Пошук міста в налаштуваннях */
function bindCitySearch(cityInput, cityList, getCity, onPick) {
let cityTimer = null, cityResults = [], cityActive = -1;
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
  const city = { name: c.name, region: c.region || '', lat: c.lat, lon: c.lon };
  cityResults = []; renderCityList();
  cityInput.value = c.name; cityInput.blur();
  onPick(city);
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
  if (getCity()) cityInput.value = getCity().name;
}, 150));
}

return { update, bindCitySearch };
})();
