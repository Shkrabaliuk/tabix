// перемикач вигляду (чіпи)
  const look = document.getElementById('look');
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-selected', x === c); });
    look.src = c.dataset.img; look.alt = c.dataset.alt;
  }));
  // лінія під навбаром під час прокрутки
  const nav = document.querySelector('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
