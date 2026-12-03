// перемикач вигляду схеми (чіпи під першим екраном)
  const mock = document.getElementById('mock');
  document.querySelectorAll('.chip[data-look]').forEach((c) => c.addEventListener('click', () => {
    document.querySelectorAll('.chip[data-look]').forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); });
    if (mock) mock.dataset.look = c.dataset.look;
  }));
  // у Microsoft Edge головна кнопка встановлює з Edge Add-ons
  const get = document.getElementById('get');
  if (get && /\bEdg\//.test(navigator.userAgent)) {
    get.href = get.dataset.edge;
    get.querySelector('span').textContent = get.dataset.edgeText;
  }
  // клавіші додавання сайту: на Mac — Option + Shift + D
  const keys = document.getElementById('add-keys');
  const isMac = /mac|iphone|ipad/i.test(`${navigator.userAgentData?.platform || ''} ${navigator.platform || ''}`);
  if (keys && isMac) {
    keys.innerHTML = keys.dataset.mac.split('|').map((k) => `<kbd>${k}</kbd>`).join('<span>+</span>');
    const note = document.getElementById('add-note');
    if (note) note.textContent = note.dataset.mac;
  }
  // лінія під навбаром під час прокрутки
  const nav = document.querySelector('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });

// Форма «Написати нам»: лист авторові через Web3Forms (ключ у site-src/config.json)
(() => {
  const form = document.getElementById('contact');
  if (!form) return;
  const uk = form.dataset.lang === 'uk';
  const T = uk
    ? { sending: 'Надсилаємо…', ok: 'Дякуємо! Повідомлення надіслано, відповімо на пошту.', fail: 'Не вдалося надіслати. Перевірте з\'єднання й спробуйте ще раз.', fill: 'Вкажіть пошту й напишіть повідомлення.', off: 'Форма тимчасово не працює.' }
    : { sending: 'Sending…', ok: 'Thank you! Your message is sent, we’ll reply by email.', fail: 'Couldn’t send. Check your connection and try again.', fill: 'Enter your email and write a message.', off: 'The form is temporarily unavailable.' };
  const status = form.querySelector('.form-status');
  const btn = form.querySelector('button');
  const say = (text, kind) => { status.textContent = text; status.dataset.kind = kind || ''; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { say(T.fill, 'error'); form.querySelector(':invalid').focus(); return; }
    if (!form.dataset.key) { say(T.off, 'error'); return; }
    const d = new FormData(form);
    if (d.get('botcheck')) return; // заповнила програма-спамер
    btn.disabled = true; say(T.sending);
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: form.dataset.key, subject: 'Tabix: нове повідомлення з сайту', from_name: 'Tabix',
          name: d.get('name') || '—', email: d.get('email'), replyto: d.get('email'), message: d.get('message') })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.success) throw new Error(j.message || r.status);
      form.reset(); say(T.ok, 'ok');
    } catch { say(T.fail, 'error'); }
    finally { btn.disabled = false; }
  });
})();
