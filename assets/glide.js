/* glide: in-page links (and an arrival from another page with a #hash) slide to their target.
   Drawn by hand, so it slides in every browser and on machines with animations turned off
   (the CSS scroll-behavior does neither). The head script parks an arriving #hash in
   window.__glideTo so the browser does not jump there first. */
(() => {
  const root = document.documentElement;
  const ease = t => 1 - Math.pow(1 - t, 3);
  let run = 0;
  function glide(el, hash) {
    const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const max = root.scrollHeight - innerHeight;
    const to = Math.max(0, Math.min(Math.round(el.getBoundingClientRect().top + scrollY - pad), max));
    const from = scrollY, d = to - from, id = ++run;
    if (hash) history.replaceState(history.state, '', hash);
    if (Math.abs(d) < 2) return;
    const dur = Math.min(1000, 450 + Math.abs(d) * 0.12), t0 = performance.now();
    const stop = () => { run++; };
    addEventListener('wheel', stop, { once: true, passive: true });
    addEventListener('touchstart', stop, { once: true, passive: true });
    const step = now => {
      if (id !== run) return;
      const t = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + d * ease(t));
      if (t < 1) requestAnimationFrame(step);
      else { removeEventListener('wheel', stop); removeEventListener('touchstart', stop); }
    };
    requestAnimationFrame(step);
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.origin !== location.origin || a.pathname !== location.pathname || a.hash.length < 2) return;
    const el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    history.pushState(null, '', a.hash);
    glide(el);
  });
  const parked = window.__glideTo;
  if (parked) {
    const go = () => {
      const el = document.getElementById(decodeURIComponent(parked.slice(1)));
      if (el) setTimeout(() => glide(el, parked), 150); else history.replaceState(history.state, '', parked);
    };
    const ready = document.fonts ? document.fonts.ready : Promise.resolve();
    if (document.readyState === 'complete') ready.then(go);
    else addEventListener('load', () => ready.then(go), { once: true });
  }
})();
