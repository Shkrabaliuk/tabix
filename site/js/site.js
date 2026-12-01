// перемикач вигляду (чіпи)
  const look = document.getElementById('look');
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-selected', x === c); });
    look.src = c.dataset.img; look.alt = c.dataset.alt;
  }));
  // клавіші додавання: показуємо ті, що на пристрої відвідувача
  const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const isMac = /mac/i.test(plat), isTouch = matchMedia('(pointer: coarse)').matches;
  const keys = document.getElementById('add-keys'), note = document.getElementById('add-note');
  if (keys && isTouch) {
    keys.innerHTML = '<kbd>Поділитися</kbd><span>→</span><kbd>Tabix</kbd>';
    note.textContent = 'На Android — після встановлення вебверсії на головний екран. На iPhone — скопіюйте посилання й натисніть «Вставити» в новій плитці.';
  } else if (keys && isMac) {
    keys.innerHTML = '<kbd>⌥</kbd><span>+</span><kbd>⇧</kbd><span>+</span><kbd>D</kbd>';
    note.textContent = 'Або кнопка Tabix на панелі браузера, або правий клік → «Додати в Tabix». На Windows і Linux — Alt + Shift + D.';
  }
  // лінія під навбаром під час прокрутки
  const nav = document.querySelector('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
