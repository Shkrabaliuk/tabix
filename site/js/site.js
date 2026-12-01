// перемикач вигляду (чіпи)
  const look = document.getElementById('look');
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-selected', x === c); });
    look.src = c.dataset.img; look.alt = c.dataset.alt;
  }));
  // клавіші додавання на Mac (на телефоні свій блок показує CSS)
  const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const keys = document.getElementById('add-keys'), note = document.getElementById('add-note');
  if (keys && /mac/i.test(plat)) {
    keys.innerHTML = '<kbd>⌥</kbd><span>+</span><kbd>⇧</kbd><span>+</span><kbd>D</kbd>';
    note.textContent = note.dataset.mac;
  }
  // лінія під навбаром під час прокрутки
  const nav = document.querySelector('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
