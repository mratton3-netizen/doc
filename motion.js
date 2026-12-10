(() => {
  const root = document.documentElement;
  const button = document.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = true;
  try { enabled = localStorage.getItem('anton-motion') !== 'off'; } catch {}
  function sync() {
    const active = enabled && !reduced.matches;
    root.classList.toggle('no-motion', !active);
    button.disabled = reduced.matches;
    button.setAttribute('aria-pressed', String(active));
    button.querySelector('span').textContent = 'Движение: ' + (active ? 'вкл.' : 'выкл.');
  }
  sync();
  reduced.addEventListener('change', sync);
  button.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem('anton-motion', enabled ? 'on' : 'off'); } catch {}
    sync();
  });
  const menu = document.querySelector('.menu-toggle'), nav = document.querySelector('.nav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  menu.onclick = () => setMenu(!nav.classList.contains('open'));
  nav.onclick = () => setMenu(false);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
  });
  document.querySelectorAll('details').forEach(el => {
    const update = () => el.querySelector('summary').setAttribute('aria-expanded', String(el.open));
    update(); el.addEventListener('toggle', update);
  });
  function pause() { root.classList.toggle('paused', document.hidden); }
  pause(); document.addEventListener('visibilitychange', pause);
  document.querySelectorAll('.button').forEach(el => {
    const ring = () => { if (!root.classList.contains('no-motion')) el.classList.add('ring'); };
    el.addEventListener('pointerenter', ring); el.addEventListener('pointerdown', ring);
    el.addEventListener('animationend', () => el.classList.remove('ring'));
  });
  if (!('IntersectionObserver' in window)) return;
  let lastDrop = -5000;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const el = entry.target;
      el.classList.toggle('resting', !entry.isIntersecting);
      if (!entry.isIntersecting || !el.matches('h2') || el.dataset.seen) continue;
      el.dataset.seen = '1'; el.classList.add('arrive');
      if (performance.now() - lastDrop > 4000) { el.classList.add('dew'); lastDrop = performance.now(); }
    }
  });
  document.querySelectorAll('section,.divider,h2,.button').forEach(el => observer.observe(el));
})();
