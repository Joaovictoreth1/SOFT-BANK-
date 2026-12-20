const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const stage = document.querySelector('.terminal-stage');
let effects;

function updateMotion() {
  effects?.abort();
  if (!motion.matches) return;
  effects = new AbortController();
  const {signal} = effects;
  const page = document.documentElement;
  page.dataset.motion = '';
  const reveals = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.dataset.revealed = '';
      reveals.unobserve(target);
    }
  }, {threshold: .18});
  document.querySelectorAll('[data-reveal]').forEach(section => reveals.observe(section));
  signal.addEventListener('abort', () => {
    reveals.disconnect();
    delete page.dataset.motion;
  }, {once: true});

  const cursor = document.createElement('span');
  cursor.className = 'cursor-ring';
  cursor.setAttribute('aria-hidden', 'true');
  document.body.append(cursor);
  stage.addEventListener('pointermove', event => {
    if (!finePointer.matches || event.pointerType !== 'mouse') return;
    cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    cursor.hidden = false;
  }, {passive: true, signal});
  cursor.hidden = true;
  stage.addEventListener('pointerleave', () => { cursor.hidden = true; }, {signal});
  signal.addEventListener('abort', () => cursor.remove(), {once: true});

  const trigger = new AbortController();
  let requested = false;
  function activate() {
    if (requested || signal.aborted) return;
    requested = true;
    trigger.abort();
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      const start = async () => {
        if (signal.aborted) return;
        try {
          const {mountTerminal} = await import('./terminal.js');
          await mountTerminal(stage, signal);
        } catch {
          // The static terminal remains visible.
        }
      };
      if ('requestIdleCallback' in window) requestIdleCallback(start, {timeout: 1200});
      else setTimeout(start, 0);
    }, {rootMargin: '80px'});
    near.observe(stage);
    signal.addEventListener('abort', () => near.disconnect(), {once: true});
  }
  stage.addEventListener('pointermove', activate, {passive: true, signal: trigger.signal});
  window.addEventListener('scroll', activate, {passive: true, signal: trigger.signal});
  signal.addEventListener('abort', () => trigger.abort(), {once: true});
}

motion.addEventListener('change', updateMotion);
updateMotion();
